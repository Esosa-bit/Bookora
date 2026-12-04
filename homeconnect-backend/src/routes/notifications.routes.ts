import { Router } from 'express';
import * as controller from '../controllers/notifications.controller';
import { authenticate } from '../middleware/auth';

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get('/', controller.list);
notificationsRouter.get('/unread-count', controller.unreadCount);
notificationsRouter.post('/read-all', controller.markAllRead);
notificationsRouter.post('/:id/read', controller.markRead);