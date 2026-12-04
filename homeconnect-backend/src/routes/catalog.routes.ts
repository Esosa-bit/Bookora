import { Router } from 'express';
import * as controller from '../controllers/catalog.controller';

export const catalogRouter = Router();

catalogRouter.get('/', controller.catalog);