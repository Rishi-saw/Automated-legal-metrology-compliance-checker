import { Router } from 'express';
import { celebrate, Joi, Segments } from 'celebrate';
import { requireAuth } from '../middleware/auth.js';
import { quotaGuard } from '../middleware/quota.js';
import { prisma } from '../setup/prisma.js';
import { complianceEngine, validateProduct, getComplianceLevel } from '../services/complianceRuleEngine.js';
import { getAllRules, getRulesByCategory, getCriticalRules } from '../config/complianceRules.js';

export const ruleManagementRouter = Router();

// Get all compliance rules
ruleManagementRouter.get('/rules', requireAuth, async (req, res, next) => {
  try {
    const { category, priority, active = 'true' } = req.query;
    
    const where = {};
    if (category) where.category = category;
    if (priority) where.priority = parseInt(priority);
    if (active !== 'all') where.isActive = active === 'true';

    const rules = await prisma.complianceRule.findMany({
      where,
      orderBy: [
        { priority: 'asc' },
        { category: 'asc' },
        { name: 'asc' }
      ],
      include: {
        violations: {
          take: 5,
          orderBy: { createdAt: 'desc' }
        },
        evaluations: {
          take: 5,
          orderBy: { evaluatedAt: 'desc' }
        }
      }
    });

    const ruleStats = await Promise.all(rules.map(async (rule) => ({
      ...rule,
      totalEvaluations: await prisma.ruleEvaluation.count({ where: { ruleId: rule.id } }),
      totalViolations: await prisma.ruleViolation.count({ where: { ruleId: rule.id } }),
      violationRate: await calculateViolationRate(rule.id)
    })));

    res.json({ rules: ruleStats });
  } catch (e) { next(e); }
});

// Get specific rule details
ruleManagementRouter.get('/rules/:ruleId', requireAuth, async (req, res, next) => {
  try {
    const { ruleId } = req.params;
    
    const rule = await prisma.complianceRule.findUnique({
      where: { id: ruleId },
      include: {
        violations: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: {
            complianceResult: {
              select: { id: true, productName: true, sourceType: true, createdAt: true }
            }
          }
        },
        evaluations: {
          orderBy: { evaluatedAt: 'desc' },
          take: 50,
          include: {
            complianceResult: {
              select: { id: true, productName: true, sourceType: true, createdAt: true }
            }
          }
        }
      }
    });

    if (!rule) {
      return res.status(404).json({ error: 'Rule not found' });
    }

    const stats = {
      totalEvaluations: rule.evaluations.length,
      totalViolations: rule.violations.length,
      violationRate: await calculateViolationRate(rule.id),
      recentActivity: await getRecentRuleActivity(rule.id)
    };

    res.json({ rule, stats });
  } catch (e) { next(e); }
});

// Get compliance categories
ruleManagementRouter.get('/categories', requireAuth, async (req, res, next) => {
  try {
    const categories = await prisma.complianceCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' }
    });

    const categoriesWithStats = await Promise.all(categories.map(async (category) => ({
      ...category,
      rulesCount: await prisma.complianceRule.count({ 
        where: { category: category.code, isActive: true } 
      }),
      criticalRulesCount: await prisma.complianceRule.count({ 
        where: { category: category.code, priority: 1, isActive: true } 
      }),
      recentViolations: await prisma.ruleViolation.count({
        where: {
          rule: { category: category.code },
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Last 7 days
        }
      })
    })));

    res.json({ categories: categoriesWithStats });
  } catch (e) { next(e); }
});

// Validate product data against rules
ruleManagementRouter.post('/validate', requireAuth, celebrate({
  [Segments.BODY]: Joi.object({
    productData: Joi.object().required(),
    ruleIds: Joi.array().items(Joi.string()).optional()
  })
}), async (req, res, next) => {
  try {
    const { productData, ruleIds } = req.body;
    
    let validationReport;
    if (ruleIds && ruleIds.length > 0) {
      // Validate against specific rules only
      validationReport = await validateSpecificRules(productData, ruleIds);
    } else {
      // Full validation against all rules
      validationReport = await validateProduct(productData);
    }

    res.json({ 
      validationReport,
      complianceLevel: getComplianceLevel(validationReport.complianceScore),
      summary: {
        isCompliant: validationReport.isCompliant,
        score: validationReport.complianceScore,
        criticalIssues: validationReport.criticalErrors,
        totalViolations: validationReport.failedRules,
        warnings: validationReport.warningRules
      }
    });
  } catch (e) { next(e); }
});

// Get compliance analytics and insights
ruleManagementRouter.get('/analytics', requireAuth, async (req, res, next) => {
  try {
    const { timeRange = '30' } = req.query; // days
    const fromDate = new Date(Date.now() - parseInt(timeRange) * 24 * 60 * 60 * 1000);

    const analytics = {
      overview: {
        totalRules: await prisma.complianceRule.count({ where: { isActive: true } }),
        totalEvaluations: await prisma.ruleEvaluation.count({ 
          where: { evaluatedAt: { gte: fromDate } } 
        }),
        totalViolations: await prisma.ruleViolation.count({ 
          where: { createdAt: { gte: fromDate } } 
        }),
        averageComplianceScore: await getAverageComplianceScore(fromDate)
      },
      
      rulePerformance: await getMostViolatedRules(fromDate, 10),
      categoryBreakdown: await getCategoryViolationBreakdown(fromDate),
      complianceTrends: await getComplianceTrends(fromDate),
      topRecommendations: await getTopRecommendations(fromDate)
    };

    res.json({ analytics });
  } catch (e) { next(e); }
});

// Get compliance reports
ruleManagementRouter.get('/reports', requireAuth, async (req, res, next) => {
  try {
    const { 
      limit = '20', 
      offset = '0', 
      scoreRange,
      isCompliant,
      dateFrom,
      dateTo 
    } = req.query;

    const where = {};
    
    if (scoreRange) {
      const [min, max] = scoreRange.split('-').map(Number);
      where.overallScore = { gte: min, lte: max };
    }
    
    if (isCompliant !== undefined) {
      where.isCompliant = isCompliant === 'true';
    }
    
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }

    const reports = await prisma.complianceReport.findMany({
      where,
      include: {
        complianceResult: {
          select: {
            id: true,
            productName: true,
            sourceType: true,
            sourceUrl: true,
            user: { select: { email: true, name: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit),
      skip: parseInt(offset)
    });

    const totalCount = await prisma.complianceReport.count({ where });

    res.json({ 
      reports: reports.map(report => ({
        ...report,
        recommendations: JSON.parse(report.recommendations || '[]'),
        nextSteps: JSON.parse(report.nextSteps || '[]'),
        applicableRegulations: JSON.parse(report.applicableRegulations || '[]')
      })),
      totalCount,
      hasMore: parseInt(offset) + parseInt(limit) < totalCount
    });
  } catch (e) { next(e); }
});

// Export compliance data
ruleManagementRouter.get('/export', requireAuth, async (req, res, next) => {
  try {
    const { format = 'json', type = 'violations' } = req.query;
    
    let data;
    let filename;
    
    switch (type) {
      case 'rules':
        data = await exportRulesData();
        filename = `compliance-rules-${new Date().toISOString().split('T')[0]}`;
        break;
      case 'violations':
        data = await exportViolationsData();
        filename = `compliance-violations-${new Date().toISOString().split('T')[0]}`;
        break;
      case 'reports':
        data = await exportReportsData();
        filename = `compliance-reports-${new Date().toISOString().split('T')[0]}`;
        break;
      default:
        return res.status(400).json({ error: 'Invalid export type' });
    }

    if (format === 'csv') {
      const csv = convertToCSV(data);
      res.header('Content-Type', 'text/csv');
      res.attachment(`${filename}.csv`);
      res.send(csv);
    } else {
      res.header('Content-Type', 'application/json');
      res.attachment(`${filename}.json`);
      res.json(data);
    }
  } catch (e) { next(e); }
});

// Helper functions
async function calculateViolationRate(ruleId) {
  const totalEvaluations = await prisma.ruleEvaluation.count({ where: { ruleId } });
  const totalViolations = await prisma.ruleViolation.count({ where: { ruleId } });
  return totalEvaluations > 0 ? Math.round((totalViolations / totalEvaluations) * 100) : 0;
}

async function getRecentRuleActivity(ruleId) {
  const recentEvaluations = await prisma.ruleEvaluation.findMany({
    where: { ruleId },
    orderBy: { evaluatedAt: 'desc' },
    take: 10,
    include: {
      complianceResult: {
        select: { productName: true, sourceType: true }
      }
    }
  });

  return recentEvaluations.map(evaluation => ({
    date: evaluation.evaluatedAt,
    isCompliant: evaluation.isCompliant,
    productName: evaluation.complianceResult.productName,
    sourceType: evaluation.complianceResult.sourceType
  }));
}

async function validateSpecificRules(productData, ruleIds) {
  // This would need implementation to validate against specific rules only
  // For now, return full validation
  return await validateProduct(productData);
}

async function getAverageComplianceScore(fromDate) {
  const result = await prisma.complianceReport.aggregate({
    where: { createdAt: { gte: fromDate } },
    _avg: { overallScore: true }
  });
  return Math.round(result._avg.overallScore || 0);
}

async function getMostViolatedRules(fromDate, limit) {
  const violations = await prisma.ruleViolation.groupBy({
    by: ['ruleId'],
    where: { createdAt: { gte: fromDate } },
    _count: { ruleId: true },
    orderBy: { _count: { ruleId: 'desc' } },
    take: limit
  });

  // Get rule details for each
  const rulesWithCounts = await Promise.all(violations.map(async (v) => {
    const rule = await prisma.complianceRule.findUnique({ where: { id: v.ruleId } });
    return {
      rule: rule,
      violationCount: v._count.ruleId
    };
  }));

  return rulesWithCounts;
}

async function getCategoryViolationBreakdown(fromDate) {
  const categories = await prisma.complianceCategory.findMany();
  
  return await Promise.all(categories.map(async (category) => ({
    category: category.name,
    code: category.code,
    violationCount: await prisma.ruleViolation.count({
      where: {
        rule: { category: category.code },
        createdAt: { gte: fromDate }
      }
    })
  })));
}

async function getComplianceTrends(fromDate) {
  // This would implement trend analysis over time
  // For now, return basic stats
  const reports = await prisma.complianceReport.findMany({
    where: { createdAt: { gte: fromDate } },
    select: { overallScore: true, createdAt: true, isCompliant: true }
  });

  return {
    totalReports: reports.length,
    averageScore: reports.reduce((sum, r) => sum + r.overallScore, 0) / reports.length || 0,
    complianceRate: reports.filter(r => r.isCompliant).length / reports.length * 100 || 0
  };
}

async function getTopRecommendations(fromDate) {
  const reports = await prisma.complianceReport.findMany({
    where: { createdAt: { gte: fromDate } },
    select: { recommendations: true }
  });

  // Extract and count recommendations
  const allRecommendations = [];
  reports.forEach(report => {
    try {
      const recs = JSON.parse(report.recommendations || '[]');
      allRecommendations.push(...recs);
    } catch {}
  });

  // Count occurrences
  const recommendationCounts = {};
  allRecommendations.forEach(rec => {
    const key = rec.title || rec.description || 'Unknown';
    recommendationCounts[key] = (recommendationCounts[key] || 0) + 1;
  });

  return Object.entries(recommendationCounts)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 5)
    .map(([rec, count]) => ({ recommendation: rec, frequency: count }));
}

async function exportRulesData() {
  return await prisma.complianceRule.findMany({
    include: {
      _count: {
        select: { violations: true, evaluations: true }
      }
    }
  });
}

async function exportViolationsData() {
  return await prisma.ruleViolation.findMany({
    include: {
      rule: { select: { ruleCode: true, name: true, category: true } },
      complianceResult: { 
        select: { productName: true, sourceType: true, sourceUrl: true, createdAt: true } 
      }
    }
  });
}

async function exportReportsData() {
  return await prisma.complianceReport.findMany({
    include: {
      complianceResult: {
        select: { 
          productName: true, 
          sourceType: true, 
          sourceUrl: true, 
          createdAt: true 
        }
      }
    }
  });
}

function convertToCSV(data) {
  if (!data || data.length === 0) return '';
  
  const headers = Object.keys(data[0]);
  const csvContent = [
    headers.join(','),
    ...data.map(row => 
      headers.map(header => {
        const value = row[header];
        if (typeof value === 'object') return JSON.stringify(value);
        if (typeof value === 'string' && value.includes(',')) return `"${value}"`;
        return value;
      }).join(',')
    )
  ].join('\n');
  
  return csvContent;
}