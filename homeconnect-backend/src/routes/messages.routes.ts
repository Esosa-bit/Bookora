import { Router } from 'express';
import * as controller from '../controllers/messages.controller';
import { authenticate, authorize } from '../middleware/auth';
import { messageLimiter } from '../middleware/rateLimiters';
import { validateBody } from '../middleware/validate';
import { aboutRequestSchema, sendMessageSchema, startWithBusinessSchema } from '../validators/message.validators';

export const messagesRouter = Router();

// Only customers and businesses chat. Admins are not part of customer conversations.
messagesRouter.use(authenticate, authorize('customer', 'business'));

messagesRouter.get('/conversations', controller.listConversations);
messagesRouter.get('/unread-count', controller.unreadCount);
messagesRouter.post('/conversations/with-business', validateBody(startWithBusinessSchema), controller.startWithBusiness);
messagesRouter.post('/conversations/about-request', validateBody(aboutRequestSchema), controller.startAboutRequest);
messagesRouter.get('/conversations/:id/messages', controller.thread);
messagesRouter.post('/conversations/:id/messages', messageLimiter, validateBody(sendMessageSchema), controller.send);
messagesRouter.post('/conversations/:id/read', controller.markRead);