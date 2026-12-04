import { Router } from 'express';
import * as controller from '../controllers/search.controller';


export const searchRouter = Router();

searchRouter.get('/businesses', controller.searchBusinesses);
searchRouter.get('/sponsored', controller.sponsored);