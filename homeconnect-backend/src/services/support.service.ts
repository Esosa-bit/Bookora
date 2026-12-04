import { env } from '../config/env';
import { withTransaction } from '../database/pool';
import * as disputes from '../database/repositories/dispute.repository';
import * as support from '../database/repositories/support.repository';
import type { TicketStatus } from '../database/repositories/support.repository';
import * as users from '../database/repositories/user.repository';
import { supportReplyEmail } from '../templates/emailTemplates';
import { AppError } from '../utils/AppError';
import type { ContactInput, CreateTicketInput } from '../validators/support.validators';
import { logActivity } from './activity.service';
import { sendEmail } from './email.service';
import { notifyUser, safely } from './notification.service';

const PAGE_SIZE = 20;

/** Every admin hears about a new ticket. */
const notifyAdmins = (ticketId: string, subject: string) =>
  safely('notifyAdminsOfTicket', async () => {
    for (const adminId of await disputes.listActiveAdminIds()) {
      await notifyUser({ userId: adminId, type: 'support_reply', title: 'New support ticket', body: subject, link: `/admin/support/${ticketId}` });
    }
  });

// ---------- Logged-in users ----------

export async function create(userId: string, input: CreateTicketInput) {
  const user = await users.findUserById(userId);
  if (!user) throw AppError.unauthorized();
  const id = await withTransaction(async (tx) => {
    const ticketId = await support.createTicket({ userId, name: user.full_name, email: user.email, subject: input.subject, category: input.category, source: 'help' }, tx);
    await support.addMessage(ticketId, userId, 'user', input.body, tx);
    return ticketId;
  });
  void notifyAdmins(id, input.subject);
  return { id };
}

export const mine = (userId: string) => support.listForUser(userId);

async function ownTicket(userId: string, id: string) {
  const ticket = await support.findTicket(id);
  if (!ticket || ticket.userId !== userId) throw AppError.notFound('Ticket not found');
  return ticket;
}

export async function detail(userId: string, id: string) {
  const ticket = await ownTicket(userId, id);
  return { ticket, messages: await support.listMessages(id) };
}

export async function reply(userId: string, id: string, body: string) {
  const ticket = await ownTicket(userId, id);
  await support.addMessage(id, userId, 'user', body);
  if (ticket.status === 'closed') await support.setStatus(id, 'open'); // replying reopens it
  void notifyAdmins(id, `Reply: ${ticket.subject}`);
  return detail(userId, id);
}

// ---------- Visitors (the public contact form) ----------

export async function contact(input: ContactInput) {
  const id = await withTransaction(async (tx) => {
    const ticketId = await support.createTicket({ userId: null, name: input.name, email: input.email, subject: input.subject, category: 'other', source: 'contact_form' }, tx);
    await support.addMessage(ticketId, null, 'guest', input.body, tx);
    return ticketId;
  });
  void notifyAdmins(id, input.subject);
  return { received: true };
}

// ---------- Admin ----------

export async function adminList(status: string | undefined, page: number) {
  const rows = await support.listForAdmin(status ? status : null, PAGE_SIZE, (page - 1) * PAGE_SIZE);
  const total = rows[0]?.total ?? 0;
  return {
    tickets: rows.map(({ total: _total, ...row }) => row),
    meta: { page, pageSize: PAGE_SIZE, total, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) },
  };
}

export async function adminDetail(id: string) {
  const ticket = await support.findTicket(id);
  if (!ticket) throw AppError.notFound('Ticket not found');
  return { ticket, messages: await support.listMessages(id) };
}

/** A logged-in user is notified in the app. A visitor who used the contact form is emailed. */
export async function adminReply(adminId: string, id: string, body: string) {
  const ticket = await support.findTicket(id);
  if (!ticket) throw AppError.notFound('Ticket not found');
  await support.addMessage(id, adminId, 'admin', body);
  if (ticket.status === 'open') await support.setStatus(id, 'in_progress');

  if (ticket.userId) {
    void safely('supportReply', async () => {
      await notifyUser({ userId: ticket.userId as string, type: 'support_reply', title: 'Support replied to your ticket', body: ticket.subject, link: '/help' });
    });
  } else {
    void sendEmail({ to: ticket.contactEmail, ...supportReplyEmail(ticket.contactName, ticket.subject, body, env.FRONTEND_URL) });
  }
  return adminDetail(id);
}

export async function setStatus(adminId: string, id: string, status: TicketStatus) {
  if (!(await support.findTicket(id))) throw AppError.notFound('Ticket not found');
  await support.setStatus(id, status);
  await logActivity({ actorId: adminId, actorRole: 'admin', action: 'ticket.status_changed', entityType: 'ticket', entityId: id, details: { status } });
}