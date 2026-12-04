import { Router } from 'express';
import * as controller from '../controllers/business.controller';
import * as reviewsCtl from '../controllers/reviews.controller';

export const publicBusinessRouter = Router();

publicBusinessRouter.get('/:id', controller.getPublic);
publicBusinessRouter.get('/:id/reviews', reviewsCtl.publicReviews);