import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { LoginSchema, SignupSchema } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';

export const authRouter = Router();

const BCRYPT_COST = 10;

authRouter.post('/signup', async (req, res, next) => {
  try {
    const input = SignupSchema.parse(req.body);
    const email = input.email.toLowerCase();

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email,
        passwordHash,
        role: 'FAN',
      },
      select: { id: true, name: true, email: true, role: true },
    });

    const token = signAuthToken(user.id, user.role);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const input = LoginSchema.parse(req.body);
    const email = input.email.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, role: true, passwordHash: true },
    });

    const invalidMessage = 'Invalid email or password';
    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', invalidMessage);
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', invalidMessage);
    }

    const token = signAuthToken(user.id, user.role);
    res.status(200).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.status(200).json({ user: req.user });
});
