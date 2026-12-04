import { apiClient } from './client';
import type { BookingPayments, CustomerPayment, PaymentKind, Receipt } from '@/types/payments';

export async function fetchBookingPayments(bookingId: string): Promise<BookingPayments> {
  return (await apiClient.get(`/customer/bookings/${bookingId}/payments`)).data.data as BookingPayments;
}

/** The backend starts the payment and returns Paystack's checkout address. We only redirect to it. */
export async function startPayment(
  bookingId: string,
  input: { kind: PaymentKind; amountKobo?: number },
): Promise<{ authorizationUrl: string; reference: string }> {
  return (await apiClient.post(`/customer/bookings/${bookingId}/payments`, input)).data.data as {
    authorizationUrl: string;
    reference: string;
  };
}

/** Asks OUR backend to check with Paystack. The browser never decides that a payment succeeded. */
export async function verifyPayment(reference: string): Promise<CustomerPayment> {
  return (await apiClient.post('/customer/payments/verify', { reference })).data.data.payment as CustomerPayment;
}

export async function fetchMyPayments(): Promise<CustomerPayment[]> {
  return (await apiClient.get('/customer/payments')).data.data.payments as CustomerPayment[];
}

export async function fetchReceipt(paymentId: string): Promise<Receipt> {
  return (await apiClient.get(`/customer/payments/${paymentId}/receipt`)).data.data.receipt as Receipt;
}