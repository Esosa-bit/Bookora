import { Router } from 'express';
import * as controller from '../controllers/business.controller';
import { authenticate, authorize } from '../middleware/auth';
import { memoryUpload } from '../middleware/upload';
import { validateBody } from '../middleware/validate';
import { coverageSchema, updateBusinessSchema } from '../validators/business.validators';
import * as manage from '../controllers/businessManage.controller';
import { availabilitySchema, unavailableDateSchema } from '../validators/availability.validators';
import { businessServiceSchema } from '../validators/businessService.validators';
import * as jobs from '../controllers/businessJobs.controller';
import { createContentLimiter, uploadLimiter } from '../middleware/rateLimiters';
import { bookingStatusSchema } from '../validators/booking.validators';
import { quotationSchema } from '../validators/quotation.validators';
import { cancelSchema, declineSchema } from '../validators/request.validators';
import * as bizPayments from '../controllers/businessPayments.controller';
import { authLimiter } from '../middleware/rateLimiters';
import { resolveAccountSchema } from '../validators/payment.validators';
import { z } from 'zod';
import * as reviewsCtl from '../controllers/reviews.controller';
import { reportReviewSchema, respondSchema } from '../validators/review.validators';
import * as supportCtl from '../controllers/support.controller';

export const businessRouter = Router();

businessRouter.use(authenticate, authorize('business'));

businessRouter.get('/me', controller.getOwn);
businessRouter.put('/me', validateBody(updateBusinessSchema), controller.updateOwn);
businessRouter.put('/me/coverage', validateBody(coverageSchema), controller.updateCoverage);
businessRouter.post('/me/logo', uploadLimiter, memoryUpload.single('file'), controller.uploadLogo);
businessRouter.get('/subscription', supportCtl.businessSubscription);

businessRouter.get('/me/verification', controller.getVerification);
businessRouter.post('/me/verification/documents', uploadLimiter, memoryUpload.single('file'), controller.uploadVerificationDocument);
businessRouter.delete('/me/verification/documents/:id', controller.deleteVerificationDocument);
businessRouter.post('/me/verification/submit', controller.submitVerification);
businessRouter.get('/me/services', manage.listServices);
businessRouter.post('/me/services', validateBody(businessServiceSchema), manage.createService);
businessRouter.put('/me/services/:id', validateBody(businessServiceSchema), manage.updateService);
businessRouter.delete('/me/services/:id', manage.deleteService);

businessRouter.get('/me/availability', manage.getAvailability);
businessRouter.put('/me/availability', validateBody(availabilitySchema), manage.updateAvailability);
businessRouter.post('/me/unavailable-dates', validateBody(unavailableDateSchema), manage.addUnavailableDate);
businessRouter.delete('/me/unavailable-dates/:id', manage.deleteUnavailableDate);
businessRouter.get('/requests', jobs.listRequests);
businessRouter.get('/requests/:id', jobs.getRequest);
businessRouter.post('/requests/:id/decline', validateBody(declineSchema), jobs.declineRequest);
businessRouter.post('/requests/:id/quotation', createContentLimiter, validateBody(quotationSchema), jobs.submitQuotation);

businessRouter.get('/quotations', jobs.listQuotations);
businessRouter.post('/quotations/:id/withdraw', jobs.withdrawQuotation);

businessRouter.get('/bookings', jobs.listBookings);
businessRouter.get('/bookings/:id', jobs.getBooking);
businessRouter.post('/bookings/:id/status', validateBody(bookingStatusSchema), jobs.updateBookingStatus);
businessRouter.post('/bookings/:id/cancel', validateBody(cancelSchema), jobs.cancelBooking);

businessRouter.get('/earnings', bizPayments.earnings);
businessRouter.get('/payout', bizPayments.payoutStatus);
businessRouter.get('/payout/banks', bizPayments.banks);
businessRouter.post('/payout/resolve', authLimiter, validateBody(resolveAccountSchema), bizPayments.resolveAccount);
businessRouter.put(
  '/payout',
  authLimiter,
  validateBody(resolveAccountSchema.extend({ password: z.string().min(1).max(128) })),
  bizPayments.savePayout,
);

businessRouter.get('/reviews', reviewsCtl.businessReviews);
businessRouter.post('/reviews/:id/response', createContentLimiter, validateBody(respondSchema), reviewsCtl.respond);
businessRouter.post('/reviews/:id/report', createContentLimiter, validateBody(reportReviewSchema), reviewsCtl.report);
