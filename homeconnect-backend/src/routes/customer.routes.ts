import { Router } from 'express';
import * as controller from '../controllers/customer.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { addressSchema, updateCustomerProfileSchema } from '../validators/customer.validators';
import * as jobs from '../controllers/customerJobs.controller';
import { mediaUpload } from '../middleware/upload';
import { createContentLimiter, uploadLimiter } from '../middleware/rateLimiters';
import { cancelSchema, createRequestSchema } from '../validators/request.validators';
import * as payments from '../controllers/customerPayments.controller';
import { paymentLimiter } from '../middleware/rateLimiters';
import { initializePaymentSchema } from '../validators/payment.validators';
import * as reviewsCtl from '../controllers/reviews.controller';
import { submitReviewSchema } from '../validators/review.validators';

export const customerRouter = Router();

customerRouter.use(authenticate, authorize('customer'));

customerRouter.get('/profile', controller.getProfile);
customerRouter.put('/profile', validateBody(updateCustomerProfileSchema), controller.updateProfile);

customerRouter.get('/addresses', controller.listAddresses);
customerRouter.post('/addresses', validateBody(addressSchema), controller.createAddress);
customerRouter.put('/addresses/:id', validateBody(addressSchema), controller.updateAddress);
customerRouter.delete('/addresses/:id', controller.deleteAddress);
customerRouter.get('/requests', jobs.listRequests);
customerRouter.post('/requests', createContentLimiter, validateBody(createRequestSchema), jobs.createRequest);
customerRouter.get('/requests/:id', jobs.getRequest);
customerRouter.post('/requests/:id/media', uploadLimiter, mediaUpload.single('file'), jobs.uploadMedia);
customerRouter.delete('/requests/:id/media/:mediaId', jobs.deleteMedia);
customerRouter.post('/requests/:id/cancel', jobs.cancelRequest);

customerRouter.post('/quotations/:id/accept', jobs.acceptQuotation);
customerRouter.post('/quotations/:id/reject', jobs.rejectQuotation);

customerRouter.get('/bookings', jobs.listBookings);
customerRouter.get('/bookings/:id', jobs.getBooking);
customerRouter.post('/bookings/:id/confirm', jobs.confirmBooking);
customerRouter.post('/bookings/:id/cancel', validateBody(cancelSchema), jobs.cancelBooking);

customerRouter.get('/bookings/:id/payments', payments.bookingPayments);
customerRouter.post('/bookings/:id/payments', paymentLimiter, validateBody(initializePaymentSchema), payments.initialize);
customerRouter.post('/payments/verify', paymentLimiter, payments.verify);
customerRouter.get('/payments', payments.history);
customerRouter.get('/payments/:id/receipt', payments.receipt);

customerRouter.get('/reviews', reviewsCtl.myReviews);
customerRouter.get('/bookings/:id/review', reviewsCtl.reviewForBooking);
customerRouter.post('/bookings/:id/review', createContentLimiter, validateBody(submitReviewSchema), reviewsCtl.submit);