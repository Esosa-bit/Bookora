import { apiClient } from './client';
import type {
  ActivityEntry, AdminBooking, AdminCategory, AdminLga, AdminQuotation, AdminState, AdminUser, Announcement, Faq,
  Featured, Overview, Paged, Plan, PlatformSettings, ReportData, Ticket, TicketMessage,
} from '@/types/admin';
import type { ListMeta } from '@/types/trust';

interface ListParams {
  q?: string;
  status?: string;
  verification?: string;
  page: number;
}

const clean = (params: Record<string, unknown>) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value !== undefined));

async function paged<T>(path: string, key: string, params: Record<string, unknown>): Promise<Paged<T>> {
  const response = await apiClient.get(`/admin${path}`, { params: clean(params) });
  return { items: response.data.data[key] as T[], meta: response.data.meta as ListMeta };
}

const get = async <T>(path: string, params?: Record<string, unknown>): Promise<T> =>
  (await apiClient.get(`/admin${path}`, { params: params ? clean(params) : undefined })).data.data as T;
const post = (path: string, body?: unknown) => apiClient.post(`/admin${path}`, body);
const put = (path: string, body?: unknown) => apiClient.put(`/admin${path}`, body);
const del = (path: string) => apiClient.delete(`/admin${path}`);

// ----- overview and reports -----
export const fetchOverview = () => get<Overview>('/overview');
export const fetchReports = (days: number) => get<ReportData>('/reports', { days });

// ----- people -----
export const fetchUsers = (kind: 'customers' | 'businesses', p: ListParams) => paged<AdminUser>(`/${kind}`, 'users', { ...p });
export const suspendUser = (id: string, reason: string) => post(`/users/${id}/suspend`, { reason: reason || undefined });
export const reactivateUser = (id: string) => post(`/users/${id}/reactivate`);
export const suspendVerification = (businessId: string) => post(`/businesses/${businessId}/verification-suspend`);
export const resetVerification = (businessId: string) => post(`/businesses/${businessId}/verification-reset`);
export const assignPlan = (businessId: string, planId: number) => post(`/businesses/${businessId}/plan`, { planId });

// ----- records -----
export const fetchBookings = (p: ListParams) => paged<AdminBooking>('/bookings', 'bookings', { ...p });
export const fetchQuotations = (p: ListParams) => paged<AdminQuotation>('/quotations', 'quotations', { ...p });

// ----- catalogue -----
export const fetchCatalogAdmin = async () => (await get<{ categories: AdminCategory[] }>('/catalog')).categories;
export type CategoryInput = { name: string; slug: string; description: string; icon: string; sortOrder: number; isActive: boolean };
export const createCategory = (input: CategoryInput) => post('/categories', input);
export const updateCategory = (id: number, input: CategoryInput) => put(`/categories/${id}`, input);
export const createService = (input: { categoryId: number; name: string; description: string; isActive: boolean }) => post('/services', input);
export const updateService = (id: number, input: { name: string; description: string; isActive: boolean }) => put(`/services/${id}`, input);

// ----- locations -----
export const fetchStatesAdmin = async () => (await get<{ states: AdminState[] }>('/locations/states')).states;
export const fetchLgasAdmin = async (stateId: number) => (await get<{ lgas: AdminLga[] }>(`/locations/states/${stateId}/lgas`)).lgas;
export const fetchNeighbourhoodsAdmin = async (lgaId: number) =>
  (await get<{ neighbourhoods: { id: number; name: string }[] }>(`/locations/lgas/${lgaId}/neighbourhoods`)).neighbourhoods;
export const setStateActive = (id: number, isActive: boolean) => put(`/locations/states/${id}/active`, { isActive });
export const setLgaActive = (id: number, isActive: boolean) => put(`/locations/lgas/${id}/active`, { isActive });
export const addNeighbourhood = (lgaId: number, name: string) => post('/locations/neighbourhoods', { lgaId, name });
export const removeNeighbourhood = (id: number) => del(`/locations/neighbourhoods/${id}`);

// ----- content -----
export const fetchFaqsAdmin = async () => (await get<{ faqs: Faq[] }>('/faqs')).faqs;
export type FaqInput = Omit<Faq, 'id'>;
export const createFaq = (input: FaqInput) => post('/faqs', input);
export const updateFaq = (id: number, input: FaqInput) => put(`/faqs/${id}`, input);
export const deleteFaq = (id: number) => del(`/faqs/${id}`);
export const fetchSettings = async () => (await get<{ settings: PlatformSettings }>('/settings')).settings;
export const saveSettings = (input: PlatformSettings) => put('/settings', input);
export const fetchAnnouncements = async () => (await get<{ announcements: Announcement[] }>('/announcements')).announcements;
export const sendAnnouncement = (input: { title: string; body: string; audience: string }) => post('/announcements', input);

// ----- plans and featured listings -----
export const fetchPlansAdmin = async () => (await get<{ plans: Plan[] }>('/plans')).plans;
export const savePlan = (id: number, input: { name: string; priceKobo: number; featuredSlots: number; description: string; isActive: boolean }) =>
  put(`/plans/${id}`, input);
export const fetchFeatured = async () => (await get<{ featured: Featured[] }>('/featured')).featured;
export const createFeatured = (input: { businessId: string; startsOn: string; endsOn: string; note?: string }) => post('/featured', input);
export const deleteFeatured = (id: string) => del(`/featured/${id}`);

// ----- support and activity -----
export const fetchTickets = (p: ListParams) => paged<Ticket>('/support', 'tickets', { ...p });
export const fetchTicketAdmin = (id: string) => get<{ ticket: Ticket; messages: TicketMessage[] }>(`/support/${id}`);
export const replyToTicket = (id: string, body: string) => post(`/support/${id}/messages`, { body });
export const setTicketStatus = (id: string, status: string) => put(`/support/${id}/status`, { status });
export const fetchActivity = (p: { action?: string; entityType?: string; page: number }) => paged<ActivityEntry>('/activity', 'entries', p);