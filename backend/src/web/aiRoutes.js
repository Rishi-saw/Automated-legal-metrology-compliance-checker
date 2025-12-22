import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { prisma } from '../setup/prisma.js';
import { summarizeCompliance } from '../services/aiService.js';

export const aiRouter = Router();

aiRouter.post('/summarize', requireAuth, async (req, res, next) => {
  try {
    const { resultId } = req.body || {};
    if (!resultId) return res.status(400).json({ error: 'resultId is required' });
    const result = await prisma.complianceResult.findFirst({ where: { id: resultId, userId: req.user.id }, include: { fields: true } });
    if (!result) return res.status(404).json({ error: 'Result not found' });
    const insight = await summarizeCompliance(result);
    res.json({ insight });
  } catch (e) { next(e); }
});

