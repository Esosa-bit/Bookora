import { Router } from 'express';
import * as controller from '../controllers/support.controller';
import { authenticate, authorize } from '../middleware/auth';
import { contactLimiter, createContentLimiter } from '../middleware/rateLimiters';
import { validateBody } from '../middleware/validate';
import { contactSchema, createTicketSchema, ticketMessageSchema } from '../validators/support.validators';

export const supportRouter = Router();

// Open to visitors:
supportRouter.post('/contact', contactLimiter, validateBody(contactSchema), controller.contact);

// Customers and businesses:
supportRouter.use(authenticate, authorize('customer', 'business'));
supportRouter.get('/tickets', controller.myTickets);
supportRouter.post('/tickets', createContentLimiter, validateBody(createTicketSchema), controller.createTicket);
supportRouter.get('/tickets/:id', controller.ticketDetail);
supportRouter.post('/tickets/:id/messages', createContentLimiter, validateBody(ticketMessageSchema), controller.ticketReply);