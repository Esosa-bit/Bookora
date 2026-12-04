import { Router } from 'express';
import * as controller from '../controllers/disputes.controller';
import { authenticate, authorize } from '../middleware/auth';
import { createContentLimiter, uploadLimiter } from '../middleware/rateLimiters';
import { memoryUpload } from '../middleware/upload';
import { validateBody } from '../middleware/validate';
import { disputeMessageSchema, openDisputeSchema } from '../validators/dispute.validators';

export const disputesRouter = Router();

// Customers and businesses only. Admins use /api/v1/admin/disputes.
disputesRouter.use(authenticate, authorize('customer', 'business'));

disputesRouter.get('/', controller.list);
disputesRouter.post('/', createContentLimiter, validateBody(openDisputeSchema), controller.open);
disputesRouter.get('/:id', controller.detail);
disputesRouter.post('/:id/messages', createContentLimiter, validateBody(disputeMessageSchema), controller.message);
disputesRouter.post('/:id/evidence', uploadLimiter, memoryUpload.single('file'), controller.evidence);
disputesRouter.get('/:id/evidence/:evidenceId/url', controller.evidenceUrl);