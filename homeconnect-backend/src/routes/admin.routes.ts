import { Router } from 'express';
import * as controller from '../controllers/admin.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { reviewSchema } from '../validators/verification.validators';
import * as adminPayments from '../controllers/adminPayments.controller';
import { commissionSchema, refundSchema } from '../validators/adminPayment.validators';
import * as trust from '../controllers/adminTrust.controller';
import { disputeMessageSchema, initiateRefundSchema, resolveDisputeSchema } from '../validators/dispute.validators';
import { moderateReviewSchema, resolveReportSchema } from '../validators/review.validators';
import * as platform from '../controllers/adminPlatform.controller';
import {
  announcementSchema, assignPlanSchema, categorySchema, faqSchema, featuredSchema, neighbourhoodSchema,
  planSchema, serviceSchema, setActiveSchema, settingsSchema,
} from '../validators/admin.validators';
import { ticketMessageSchema } from '../validators/support.validators';
import { z } from 'zod';

export const adminRouter = Router();

adminRouter.use(authenticate, authorize('admin'));

adminRouter.get('/verification-requests', controller.listVerificationRequests);
adminRouter.get('/verification-requests/:id', controller.getVerificationRequest);
adminRouter.post('/verification-requests/:id/review', validateBody(reviewSchema), controller.reviewVerificationRequest);
adminRouter.get('/verification-documents/:id/url', controller.getDocumentUrl);

adminRouter.get('/payments', adminPayments.listPayments);
adminRouter.get('/commission', adminPayments.getCommission);
adminRouter.put('/commission', validateBody(commissionSchema), adminPayments.setCommission);
adminRouter.post('/payments/:id/refunds', validateBody(refundSchema), adminPayments.recordRefund);

adminRouter.get('/reviews', trust.listReviews);
adminRouter.get('/reviews/:id/reports', trust.reviewReports);
adminRouter.post('/reviews/:id/hide', validateBody(moderateReviewSchema), trust.hideReview);
adminRouter.post('/reviews/:id/restore', trust.restoreReview);
adminRouter.post('/review-reports/:id/resolve', validateBody(resolveReportSchema), trust.resolveReport);

adminRouter.get('/disputes', trust.listDisputes);
adminRouter.get('/disputes/:id', trust.disputeDetail);
adminRouter.post('/disputes/:id/assign', trust.assignDispute);
adminRouter.post('/disputes/:id/messages', validateBody(disputeMessageSchema), trust.disputeMessage);
adminRouter.post('/disputes/:id/resolve', validateBody(resolveDisputeSchema), trust.resolveDispute);
adminRouter.get('/disputes/:id/evidence/:evidenceId/url', trust.disputeEvidenceUrl);

adminRouter.get('/payments/:id/refunds', trust.listRefunds);
adminRouter.post('/payments/:id/refunds/initiate', validateBody(initiateRefundSchema), trust.initiateRefund);

adminRouter.get('/activity', trust.listActivity);

adminRouter.get('/overview', platform.overview);
adminRouter.get('/reports', platform.reports);

adminRouter.get('/customers', platform.listCustomers);
adminRouter.get('/businesses', platform.listBusinesses);
adminRouter.post('/users/:id/suspend', validateBody(z.object({ reason: z.string().trim().max(300).optional() })), platform.suspendUser);
adminRouter.post('/users/:id/reactivate', platform.reactivateUser);
adminRouter.post('/businesses/:id/verification-suspend', platform.suspendVerification);
adminRouter.post('/businesses/:id/verification-reset', platform.resetVerification);
adminRouter.post('/businesses/:id/plan', validateBody(assignPlanSchema), platform.assignPlan);

adminRouter.get('/bookings', platform.listBookings);
adminRouter.get('/quotations', platform.listQuotations);

adminRouter.get('/catalog', platform.getCatalog);
adminRouter.post('/categories', validateBody(categorySchema), platform.createCategory);
adminRouter.put('/categories/:id', validateBody(categorySchema), platform.updateCategory);
adminRouter.post('/services', validateBody(serviceSchema), platform.createService);
adminRouter.put('/services/:id', validateBody(serviceSchema.omit({ categoryId: true })), platform.updateService);

adminRouter.get('/locations/states', platform.listStates);
adminRouter.get('/locations/states/:id/lgas', platform.listLgas);
adminRouter.put('/locations/states/:id/active', validateBody(setActiveSchema), platform.setStateActive);
adminRouter.put('/locations/lgas/:id/active', validateBody(setActiveSchema), platform.setLgaActive);
adminRouter.post('/locations/neighbourhoods', validateBody(neighbourhoodSchema), platform.addNeighbourhood);
adminRouter.delete('/locations/neighbourhoods/:id', platform.removeNeighbourhood);

adminRouter.get('/faqs', platform.listFaqs);
adminRouter.post('/faqs', validateBody(faqSchema), platform.createFaq);
adminRouter.put('/faqs/:id', validateBody(faqSchema), platform.updateFaq);
adminRouter.delete('/faqs/:id', platform.deleteFaq);

adminRouter.get('/settings', platform.getSettings);
adminRouter.put('/settings', validateBody(settingsSchema), platform.updateSettings);

adminRouter.get('/announcements', platform.listAnnouncements);
adminRouter.post('/announcements', validateBody(announcementSchema), platform.announce);

adminRouter.get('/plans', platform.listPlans);
adminRouter.put('/plans/:id', validateBody(planSchema), platform.updatePlan);
adminRouter.get('/featured', platform.listFeatured);
adminRouter.post('/featured', validateBody(featuredSchema), platform.createFeatured);
adminRouter.delete('/featured/:id', platform.deleteFeatured);

adminRouter.get('/support', platform.listTickets);
adminRouter.get('/support/:id', platform.ticketDetail);
adminRouter.post('/support/:id/messages', validateBody(ticketMessageSchema), platform.ticketReply);
adminRouter.put('/support/:id/status', platform.ticketStatus);
adminRouter.get('/locations/lgas/:id/neighbourhoods', platform.listNeighbourhoods);