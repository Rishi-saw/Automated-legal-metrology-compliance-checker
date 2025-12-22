import { Router } from 'express';
import { prisma } from '../setup/prisma.js';
import bcrypt from 'bcryptjs';
import { celebrate, Joi, Segments } from 'celebrate';
import { signToken, requireAuth } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.post('/register', celebrate({
  [Segments.BODY]: Joi.object({ email: Joi.string().email().required(), password: Joi.string().min(8).required(), name: Joi.string().allow('', null) })
}), async (req, res, next) => {
  try {
    const { email, password, name } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { email, passwordHash, name } });
    const token = signToken(user);
    res.status(201).json({ token, user: { id: user.id, email: user.email, name: user.name, tier: user.subscriptionTier } });
  } catch (e) { next(e); }
});

authRouter.post('/login', celebrate({
  [Segments.BODY]: Joi.object({ email: Joi.string().email().required(), password: Joi.string().required() })
}), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    const token = signToken(user);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, tier: user.subscriptionTier } });
  } catch (e) { next(e); }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, email: true, name: true, subscriptionTier: true, createdAt: true } });
    res.json({ user });
  } catch (e) { next(e); }
});

