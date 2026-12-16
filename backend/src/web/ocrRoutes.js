import { Router } from 'express';
import multer from 'multer';
import fs from 'fs/promises';
import { extractTextFromImage, parseProductInfoFromText } from '../services/ocrService.js';
import { uploadToS3 } from '../services/storageService.js';
import { prisma } from '../setup/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { quotaGuard } from '../middleware/quota.js';

const upload = multer({
  dest: '/tmp/',
  limits: { fileSize: 10 * 1024 * 1024 }
});
export const ocrRouter = Router();

// Hackathon version - No authentication required
ocrRouter.post('/analyze', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'file is required' });
    
    const { text, confidence } = await extractTextFromImage(req.file.path);
    const info = await parseProductInfoFromText(text);
    const s3 = process.env.AWS_S3_BUCKET ? await uploadToS3(req.file.path) : null;

    // Extract compliance data from the rule engine report
    const complianceReport = info.complianceReport;
    const violations = complianceReport ? complianceReport.violations || [] : [];
    const isCompliant = complianceReport ? complianceReport.isCompliant : false;
    
    // For hackathon demo - skip database storage or use anonymous user
    const result = {
      id: 'demo_' + Date.now(),
      productName: info.productName,
      confidenceScore: confidence || 0.6,
      extractedData: JSON.stringify({
        rawText: text,
        ...info,
        complianceReport: complianceReport
      }),
      violations: JSON.stringify(violations.map(v => v.message || v)),
      status: 'completed',
      sourceType: 'image',
      sourceUrl: s3?.url
    };
    
    // Database operations disabled for hackathon demo
    console.log('OCR processing completed - database storage disabled for demo mode');
    console.log(`Product: ${info.productName}, Confidence: ${confidence}%, Compliance: ${complianceReport.complianceScore}%`);

    // All database operations disabled for hackathon demo - just log the results
    console.log('Compliance Report Summary:', {
      score: complianceReport.complianceScore,
      isCompliant: complianceReport.isCompliant,
      violations: violations.length,
      recommendations: complianceReport.recommendations?.length || 0
    });

    await fs.unlink(req.file.path).catch(() => {});
    res.status(201).json({ 
      result,
      complianceReport: complianceReport ? {
        score: complianceReport.complianceScore,
        isCompliant: complianceReport.isCompliant,
        violations: violations.length,
        recommendations: complianceReport.recommendations
      } : null
    });
  } catch (e) { next(e); }
});

// Simple demo endpoint - just OCR, no database
ocrRouter.post('/demo', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'file is required' });
    
    const { text, confidence } = await extractTextFromImage(req.file.path);
    const info = await parseProductInfoFromText(text);
    
    // Clean up uploaded file
    await fs.unlink(req.file.path).catch(() => {});
    
    // Return just the OCR results without database operations
    res.status(200).json({
      success: true,
      ocr: {
        text,
        confidence
      },
      productInfo: {
        productName: info.productName,
        mrp: info.mrp,
        netQuantity: info.netQuantity,
        manufacturer: info.manufacturer,
        countryOfOrigin: info.countryOfOrigin,
        expiryDate: info.expiryDate
      },
      compliance: info.complianceReport ? {
        score: info.complianceReport.complianceScore,
        isCompliant: info.complianceReport.isCompliant,
        violations: info.complianceReport.violations?.length || 0,
        recommendations: info.complianceReport.recommendations
      } : null
    });
  } catch (e) {
    console.error('OCR Demo Error:', e);
    res.status(500).json({ error: 'OCR processing failed', details: e.message });
  }
});

