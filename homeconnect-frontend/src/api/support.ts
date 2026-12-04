import { apiClient } from './client';
import type { Faq, Featured, Plan, PlatformSettings, Ticket, TicketMessage } from '@/types/admin';
import type { SearchResult } from '@/types/catalog';

export async function fetchMyTickets(): Promise<Ticket[]> {
  return (await apiClient.get('/support/tickets')).data.data.tickets as Ticket[];
}

export async function createTicket(input: { subject: string; category: string; body: string }): Promise<{ id: string }> {
  return (await apiClient.post('/support/tickets', input)).data.data as { id: string };
}

export async function fetchMyTicket(id: string): Promise<{ ticket: Ticket; messages: TicketMessage[] }> {
  return (await apiClient.get(`/support/tickets/${id}`)).data.data;
}

export async function replyToMyTicket(id: string, body: string): Promise<{ ticket: Ticket; messages: TicketMessage[] }> {
  return (await apiClient.post(`/support/tickets/${id}/messages`, { body })).data.data;
}

export async function sendContactMessage(input: { name: string; email: string; subject: string; body: string }): Promise<void> {
  await apiClient.post('/support/contact', input);
}

export async function fetchPublicFaqs(): Promise<Faq[]> {
  return (await apiClient.get('/public/faqs')).data.data.faqs as Faq[];
}

export async function fetchPublicSettings(): Promise<PlatformSettings> {
  return (await apiClient.get('/public/settings')).data.data.settings as PlatformSettings;
}

export async function fetchSubscription(): Promise<{ plan: Plan | null; plans: Plan[]; featured: Featured[] }> {
  return (await apiClient.get('/business/subscription')).data.data;
}

export async function fetchSponsored(params: Record<string, string>): Promise<SearchResult[]> {
  return (await apiClient.get('/search/sponsored', { params })).data.data.results as SearchResult[];
}