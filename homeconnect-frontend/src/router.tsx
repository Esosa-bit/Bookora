import { createBrowserRouter } from 'react-router-dom';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { BookingDetailPage } from '@/pages/BookingDetailPage';
import { BookingsListPage } from '@/pages/BookingsListPage';
import { MessagesPage } from '@/pages/MessagesPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { AdminPaymentsPage } from '@/pages/admin/PaymentsPage';
import { AdminVerificationRequestsPage } from '@/pages/admin/VerificationRequestsPage';
import { AdminOverviewPage } from '@/pages/admin/OverviewPage';
import { AdminUsersPage } from '@/pages/admin/UsersPage';
import { AdminRecordsPage } from '@/pages/admin/RecordsPage';
import { AdminDisputesPage } from '@/pages/admin/DisputesPage';
import { AdminReviewsPage } from '@/pages/admin/ReviewsPage';
import { AdminActivityPage } from '@/pages/admin/ActivityPage';
import { AdminSupportPage } from '@/pages/admin/SupportPage';
import { AdminCatalogPage } from '@/pages/admin/CatalogPage';
import { AdminLocationsPage } from '@/pages/admin/LocationsPage';
import { AdminFaqsPage } from '@/pages/admin/FaqsPage';
import { AdminAnnouncementsPage } from '@/pages/admin/AnnouncementsPage';
import { AdminGrowthPage } from '@/pages/admin/GrowthPage';
import { AdminSettingsPage } from '@/pages/admin/SettingsPage';
import { BusinessDashboardPage } from '@/pages/business/BusinessDashboardPage';
import { AvailabilityPage } from '@/pages/business/AvailabilityPage';
import { BusinessProfilePage } from '@/pages/business/BusinessProfilePage';
import { EarningsPage } from '@/pages/business/EarningsPage';
import { JobRequestDetailPage } from '@/pages/business/JobRequestDetailPage';
import { JobRequestsPage } from '@/pages/business/JobRequestsPage';
import { ManageServicesPage } from '@/pages/business/ManageServicesPage';
import { MyQuotationsPage } from '@/pages/business/MyQuotationsPage';
import { PayoutPage } from '@/pages/business/PayoutPage';
import { BusinessVerificationPage } from '@/pages/business/VerificationPage';
import { AddressesPage } from '@/pages/customer/AddressesPage';
import { MyPaymentsPage } from '@/pages/customer/MyPaymentsPage';
import { MyRequestsPage } from '@/pages/customer/MyRequestsPage';
import { PaymentCallbackPage } from '@/pages/customer/PaymentCallbackPage';
import { CustomerProfilePage } from '@/pages/customer/ProfilePage';
import { ReceiptPage } from '@/pages/customer/ReceiptPage';
import { RequestDetailPage } from '@/pages/customer/RequestDetailPage';
import { RequestFormPage } from '@/pages/customer/RequestFormPage';
import { RolePlaceholderPage } from '@/pages/dashboard/RolePlaceholderPage';
import { ExploreServicesPage } from '@/pages/public/ExploreServicesPage';
import { FindProfessionalsPage } from '@/pages/public/FindProfessionalsPage';
import { ForgotPasswordPage } from '@/pages/public/ForgotPasswordPage';
import { HomePage } from '@/pages/public/HomePage';
import { LoginPage } from '@/pages/public/LoginPage';
import { NotFoundPage } from '@/pages/public/NotFoundPage';
import { PublicBusinessPage } from '@/pages/public/PublicBusinessPage';
import { RegisterPage } from '@/pages/public/RegisterPage';
import { ResetPasswordPage } from '@/pages/public/ResetPasswordPage';
import { VerifyEmailPage } from '@/pages/public/VerifyEmailPage';

const customerLinks = [
  { to: '/customer', label: 'Overview', end: true },
  { to: '/customer/requests/new', label: 'Request a service' },
  { to: '/customer/requests', label: 'My requests', end: true },
  { to: '/customer/bookings', label: 'My bookings' },
  { to: '/customer/messages', label: 'Messages' },
  { to: '/customer/payments', label: 'Payments' },
  { to: '/customer/notifications', label: 'Notifications' },
  { to: '/customer/addresses', label: 'My addresses' },
  { to: '/customer/profile', label: 'Profile' },
  { to: '/find', label: 'Find professionals' },
];

const businessLinks = [
  { to: '/business', label: 'Overview', end: true },
  { to: '/business/requests', label: 'Job requests' },
  { to: '/business/quotations', label: 'Quotations' },
  { to: '/business/bookings', label: 'Bookings' },
  { to: '/business/messages', label: 'Messages' },
  { to: '/business/notifications', label: 'Notifications' },
  { to: '/business/earnings', label: 'Earnings' },
  { to: '/business/payout', label: 'Payout account' },
  { to: '/business/profile', label: 'Business profile' },
  { to: '/business/services', label: 'Services and prices' },
  { to: '/business/availability', label: 'Availability' },
  { to: '/business/verification', label: 'Verification' },
];

const adminLinks = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/payments', label: 'Payments and commission' },
  { to: '/admin/verification', label: 'Verification requests' },
  { to: '/admin/notifications', label: 'Notifications' },
  { to: '/admin/customers', label: 'Customers' },
  { to: '/admin/businesses', label: 'Businesses' },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/quotations', label: 'Quotations' },
  { to: '/admin/disputes', label: 'Disputes' },
  { to: '/admin/reviews', label: 'Reviews' },
  { to: '/admin/support', label: 'Support' },
  { to: '/admin/catalog', label: 'Beauty catalogue' },
  { to: '/admin/locations', label: 'Locations' },
  { to: '/admin/growth', label: 'Growth' },
  { to: '/admin/activity', label: 'Activity' },
  { to: '/admin/announcements', label: 'Announcements' },
  { to: '/admin/faqs', label: 'FAQs' },
  { to: '/admin/settings', label: 'Settings' },
];

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/find', element: <FindProfessionalsPage /> },
      { path: '/services', element: <ExploreServicesPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/verify-email', element: <VerifyEmailPage /> },
      { path: '/professionals/:id', element: <PublicBusinessPage /> },

      {
        element: <ProtectedRoute roles={['customer']} />,
        children: [
          // Paystack sends the customer back here after checkout.
          { path: '/payment/callback', element: <PaymentCallbackPage /> },
          {
            element: <DashboardLayout links={customerLinks} />,
            children: [
              { path: '/customer', element: <RolePlaceholderPage /> },
              { path: '/customer/requests', element: <MyRequestsPage /> },
              { path: '/customer/requests/new', element: <RequestFormPage /> },
              { path: '/customer/requests/:id', element: <RequestDetailPage /> },
              { path: '/customer/bookings', element: <BookingsListPage role="customer" /> },
              { path: '/customer/bookings/:id', element: <BookingDetailPage role="customer" /> },
              { path: '/customer/messages', element: <MessagesPage role="customer" /> },
              { path: '/customer/messages/:conversationId', element: <MessagesPage role="customer" /> },
              { path: '/customer/payments', element: <MyPaymentsPage /> },
              { path: '/customer/payments/:id/receipt', element: <ReceiptPage /> },
              { path: '/customer/notifications', element: <NotificationsPage /> },
              { path: '/customer/addresses', element: <AddressesPage /> },
              { path: '/customer/profile', element: <CustomerProfilePage /> },
            ],
          },
        ],
      },
      {
        element: <ProtectedRoute roles={['business']} />,
        children: [
          {
            element: <DashboardLayout links={businessLinks} />,
            children: [
              { path: '/business', element: <BusinessDashboardPage /> },
              { path: '/business/requests', element: <JobRequestsPage /> },
              { path: '/business/requests/:id', element: <JobRequestDetailPage /> },
              { path: '/business/quotations', element: <MyQuotationsPage /> },
              { path: '/business/bookings', element: <BookingsListPage role="business" /> },
              { path: '/business/bookings/:id', element: <BookingDetailPage role="business" /> },
              { path: '/business/messages', element: <MessagesPage role="business" /> },
              { path: '/business/messages/:conversationId', element: <MessagesPage role="business" /> },
              { path: '/business/notifications', element: <NotificationsPage /> },
              { path: '/business/earnings', element: <EarningsPage /> },
              { path: '/business/payout', element: <PayoutPage /> },
              { path: '/business/profile', element: <BusinessProfilePage /> },
              { path: '/business/services', element: <ManageServicesPage /> },
              { path: '/business/availability', element: <AvailabilityPage /> },
              { path: '/business/verification', element: <BusinessVerificationPage /> },
            ],
          },
        ],
      },
      {
        element: <ProtectedRoute roles={['admin']} />,
        children: [
          {
            element: <DashboardLayout links={adminLinks} />,
            children: [
              { path: '/admin', element: <AdminOverviewPage /> },
              { path: '/admin/customers', element: <AdminUsersPage kind="customers" /> },
              { path: '/admin/businesses', element: <AdminUsersPage kind="businesses" /> },
              { path: '/admin/bookings', element: <AdminRecordsPage kind="bookings" /> },
              { path: '/admin/quotations', element: <AdminRecordsPage kind="quotations" /> },
              { path: '/admin/disputes', element: <AdminDisputesPage /> },
              { path: '/admin/reviews', element: <AdminReviewsPage /> },
              { path: '/admin/support', element: <AdminSupportPage /> },
              { path: '/admin/catalog', element: <AdminCatalogPage /> },
              { path: '/admin/locations', element: <AdminLocationsPage /> },
              { path: '/admin/growth', element: <AdminGrowthPage /> },
              { path: '/admin/activity', element: <AdminActivityPage /> },
              { path: '/admin/announcements', element: <AdminAnnouncementsPage /> },
              { path: '/admin/faqs', element: <AdminFaqsPage /> },
              { path: '/admin/settings', element: <AdminSettingsPage /> },
              { path: '/admin/payments', element: <AdminPaymentsPage /> },
              { path: '/admin/verification', element: <AdminVerificationRequestsPage /> },
              { path: '/admin/notifications', element: <NotificationsPage /> },
            ],
          },
        ],
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);