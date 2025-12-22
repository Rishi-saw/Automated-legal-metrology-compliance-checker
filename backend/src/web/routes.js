import { Router } from 'express';
import { authRouter } from './authRoutes.js';
import { ocrRouter } from './ocrRoutes.js';
import { crawlerRouter } from './crawlerRoutes.js';
import { resultsRouter } from './resultsRoutes.js';
import { aiRouter } from './aiRoutes.js';
import { ruleManagementRouter } from './ruleManagementRoutes.js';

export const router = Router();

router.get('/', (req, res) => {
  res.json({ message: 'API root' });
});

router.use('/auth', authRouter);
router.use('/ocr', ocrRouter);
router.use('/crawler', crawlerRouter);
router.use('/results', resultsRouter);
router.use('/ai', aiRouter);
router.use('/compliance', ruleManagementRouter);

