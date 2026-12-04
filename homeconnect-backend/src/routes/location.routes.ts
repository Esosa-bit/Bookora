import { Router } from 'express';
import * as controller from '../controllers/location.controller';

export const locationRouter = Router();

locationRouter.get('/states', ...controller.states);
locationRouter.get('/states/:stateId/lgas', ...controller.lgas);
locationRouter.get('/lgas/:lgaId/neighbourhoods', ...controller.neighbourhoods);