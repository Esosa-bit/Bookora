import { Router } from 'express';
import * as controller from '../controllers/support.controller';

export const publicRouter = Router();

publicRouter.get('/faqs', controller.publicFaqs);
publicRouter.get('/settings', controller.publicSettings);