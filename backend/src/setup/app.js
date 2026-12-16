import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { errors } from 'celebrate';
import rateLimit from 'express-rate-limit';
import { router as apiRouter } from '../web/routes.js';
import { errorHandler } from './errorHandler.js';

export async function createServer() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan('tiny'));

  const limiter = rateLimit({ windowMs: 60 * 1000, max: 120 });
  app.use(limiter);

  app.get('/', (req, res) => {
    res.json({ 
      message: 'Compliance Checker Backend API', 
      version: '0.1.0',
      endpoints: {
        health: '/health',
        api: '/api'
      }
    });
  });
  app.get('/health', (req, res) => res.json({ ok: true }));
  app.use('/api', apiRouter);

  app.use(errors());
  app.use(errorHandler);
  return app;
}

