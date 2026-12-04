import { Router } from 'express';
import { adminRouter } from './admin.routes';
import { authRouter } from './auth.routes';
import { businessRouter } from './business.routes';
import { customerRouter } from './customer.routes';
import { healthRouter } from './health.routes';
import { locationRouter } from './location.routes';
import { publicBusinessRouter } from './publicBusiness.routes';
import { catalogRouter } from './catalog.routes';
import { searchRouter } from './search.routes';
import { messagesRouter } from './messages.routes';
import { notificationsRouter } from './notifications.routes';
import { disputesRouter } from './disputes.routes';
import { publicRouter } from './public.routes';
import { supportRouter } from './support.routes';

export const apiRouter = Router();
apiRouter.use('/disputes', disputesRouter);
apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/locations', locationRouter);
apiRouter.use('/customer', customerRouter);
apiRouter.use('/business', businessRouter);
apiRouter.use('/businesses', publicBusinessRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/catalog', catalogRouter);
apiRouter.use('/search', searchRouter);

apiRouter.use('/messages', messagesRouter);
apiRouter.use('/notifications', notificationsRouter);

apiRouter.use('/support', supportRouter);
apiRouter.use('/public', publicRouter);