import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { prisma } from '../setup/prisma.js';
import { celebrate, Joi, Segments } from 'celebrate';

export const resultsRouter = Router();

// Get results for anonymous users
resultsRouter.get('/anonymous/:anonymousUserId', celebrate({
  [Segments.PARAMS]: Joi.object({ 
    anonymousUserId: Joi.string().uuid().required()
  }),
  [Segments.QUERY]: Joi.object({
    limit: Joi.number().integer().min(1).max(50).default(10),
    offset: Joi.number().integer().min(0).default(0)
  })
}), async (req, res, next) => {
  try {
    const { anonymousUserId } = req.params;
    const { limit, offset } = req.query;

    const results = await prisma.complianceResult.findMany({
      where: { userId: anonymousUserId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      select: {
        id: true,
        sourceUrl: true,
        productName: true,
        confidenceScore: true,
        status: true,
        createdAt: true,
        violations: true
      }
    });

    const total = await prisma.complianceResult.count({
      where: { userId: anonymousUserId }
    });

    res.json({
      results: results.map(r => ({
        ...r,
        violations: r.violations ? JSON.parse(r.violations) : []
      })),
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total
      }
    });
  } catch (e) { 
    next(e); 
  }
});

resultsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const results = await prisma.complianceResult.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ results });
  } catch (e) { next(e); }
});

resultsRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const result = await prisma.complianceResult.findFirst({ where: { id: req.params.id, userId: req.user.id }, include: { fields: true } });
    if (!result) return res.status(404).json({ error: 'Not found' });
    res.json({ result });
  } catch (e) { next(e); }
});

resultsRouter.post('/', requireAuth, celebrate({
  [Segments.BODY]: Joi.object({
    sourceType: Joi.string().valid('image', 'url').required(),
    sourceUrl: Joi.string().uri().allow(null, ''),
    productName: Joi.string().allow(null, ''),
    extractedData: Joi.any(),
    violations: Joi.any(),
    confidenceScore: Joi.number().min(0).max(1),
    status: Joi.string().required()
  })
}), async (req, res, next) => {
  try {
    const body = { ...req.body };
    if (body.extractedData && typeof body.extractedData !== 'string') body.extractedData = JSON.stringify(body.extractedData);
    if (body.violations && typeof body.violations !== 'string') body.violations = JSON.stringify(body.violations);
    const result = await prisma.complianceResult.create({ data: { ...body, userId: req.user.id } });
    res.status(201).json({ result });
  } catch (e) { next(e); }
});

resultsRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    await prisma.complianceResult.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (e) { next(e); }
});

