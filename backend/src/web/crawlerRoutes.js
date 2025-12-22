import { Router } from 'express';
import { celebrate, Joi, Segments } from 'celebrate';
import { requireAuth } from '../middleware/auth.js';
import { quotaGuard } from '../middleware/quota.js';
import { crawlProductData } from '../services/crawlerService.js';
import { prisma } from '../setup/prisma.js';
import { randomUUID } from 'crypto';

export const crawlerRouter = Router();

crawlerRouter.post('/analyze', celebrate({
  [Segments.BODY]: Joi.object({ 
    url: Joi.string().uri().required(),
    anonymousUserId: Joi.string().uuid().optional()
  })
}), async (req, res, next) => {
  try {
    const { url, anonymousUserId } = req.body;
    const data = await crawlProductData(url);
    
    if (data.error) {
      return res.status(400).json({ error: data.error, details: data.details });
    }

    // Extract compliance data from the rule engine report
    const complianceReport = data.complianceReport;
    const violations = complianceReport ? complianceReport.violations || [] : [];
    
    // Determine user ID and handle anonymous users
    let userId;
    let isAnonymous = false;
    
    if (req.user?.id) {
      // Authenticated user
      userId = req.user.id;
    } else {
      // Anonymous user - create a temporary user or use the demo user
      isAnonymous = true;
      
      // Try to find the demo user
      const demoUser = await prisma.user.findFirst({
        where: { email: 'demo@example.com' }
      });
      
      if (demoUser) {
        userId = demoUser.id;
      } else {
        // Create an anonymous user entry if demo user doesn't exist
        const anonymousUser = await prisma.user.create({
          data: {
            email: `anonymous-${randomUUID()}@temp.local`,
            passwordHash: 'temp',
            name: 'Anonymous User',
            subscriptionTier: 'FREE'
          }
        });
        userId = anonymousUser.id;
      }
    }
    
    // Always save results to database
    const result = await prisma.complianceResult.create({
    data: {
      userId: userId,
      sourceType: 'url',
      sourceUrl: url,
      productName: data.productName || '',
      extractedData: JSON.stringify({
        // All extracted product data (excluding circular references)
        url: data.url,
        productName: data.productName,
        mrp: data.mrp,
        currency: data.currency,
        netQuantity: data.netQuantity,
        manufacturer: data.manufacturer,
        countryOfOrigin: data.countryOfOrigin,
        expiryDate: data.expiryDate,
        ingredients: data.ingredients,
        description: data.description,
        brand: data.brand,
        model: data.model,
        nutritionalInfo: data.nutritionalInfo,
        // Include safe compliance report data (without circular refs)
        complianceReport: data.complianceReport ? {
          isCompliant: data.complianceReport.isCompliant,
          complianceScore: data.complianceReport.complianceScore,
          totalRules: data.complianceReport.totalRules,
          passedRules: data.complianceReport.passedRules,
          failedRules: data.complianceReport.failedRules,
          violations: data.complianceReport.violations,
          recommendations: data.complianceReport.recommendations
        } : null
      }),
      violations: JSON.stringify(violations.map(v => v.message || v)),
      confidenceScore: complianceReport?.complianceScore ? complianceReport.complianceScore / 100 : 0.7,
      status: 'completed'
    }
  });


    // Store detailed compliance report if available
    if (complianceReport && result) {
      await prisma.complianceReport.create({
        data: {
          resultId: result.id,
          overallScore: complianceReport.complianceScore || 0,
          isCompliant: complianceReport.isCompliant || false,
          isCriticallyCompliant: complianceReport.isCriticallyCompliant || false,
          totalRules: complianceReport.totalRules || 0,
          passedRules: complianceReport.passedRules || 0,
          failedRules: complianceReport.failedRules || 0,
          warningRules: complianceReport.warningRules || 0,
          criticalErrors: complianceReport.criticalErrors || 0,
          processingTime: complianceReport.processingTime,
          recommendations: JSON.stringify(complianceReport.recommendations || []),
          nextSteps: JSON.stringify(complianceReport.nextSteps || []),
          applicableRegulations: JSON.stringify(complianceReport.applicableRegulations || [])
        }
      });

      // Store individual rule violations
      if (complianceReport.violations) {
        for (const violation of complianceReport.violations) {
          try {
            // Check if rule exists in database first
            const ruleExists = violation.ruleId ? await prisma.complianceRule.findUnique({
              where: { ruleCode: violation.ruleId }
            }) : null;
            
            if (ruleExists) {
              await prisma.ruleViolation.create({
                data: {
                  ruleId: ruleExists.id, // Use the actual DB ID, not the rule code
                  resultId: result.id,
                  fieldValue: violation.fieldValue || null,
                  violationType: violation.level || 'error',
                  message: violation.message || 'Compliance violation',
                  suggestion: violation.suggestion || null,
                  severity: violation.priority || 3
                }
              });
            }
          } catch (violationError) {
            console.warn('Could not store violation:', violationError.message);
            // Continue processing other violations
          }
        }
      }
    }

    res.status(201).json({ 
      result,
      anonymousUserId: isAnonymous ? userId : undefined,
      complianceReport: complianceReport ? {
        score: complianceReport.complianceScore,
        isCompliant: complianceReport.isCompliant,
        violations: violations.length,
        recommendations: complianceReport.recommendations
      } : null
    });
  } catch (e) { next(e); }
});

