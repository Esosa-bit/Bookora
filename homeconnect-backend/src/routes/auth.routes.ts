import { Router } from 'express';
import * as controller from '../controllers/auth.controller';
import { authenticate, requireCsrf } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimiters';
import { validateBody } from '../middleware/validate';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../validators/auth.validators';

export const authRouter = Router();

authRouter.post('/register', authLimiter, validateBody(registerSchema), controller.register);
authRouter.post('/login', authLimiter, validateBody(loginSchema), controller.login);

authRouter.get('/csrf', controller.csrf);
authRouter.post('/refresh', requireCsrf, controller.refresh);
authRouter.post('/logout', requireCsrf, controller.logout);

authRouter.get('/me', authenticate, controller.me);

authRouter.post('/verify-email', authLimiter, validateBody(verifyEmailSchema), controller.verifyEmail);
authRouter.post('/resend-verification', authLimiter, authenticate, controller.resendVerification);
authRouter.post('/forgot-password', authLimiter, validateBody(forgotPasswordSchema), controller.forgotPassword);
authRouter.post('/reset-password', authLimiter, validateBody(resetPasswordSchema), controller.resetPassword);