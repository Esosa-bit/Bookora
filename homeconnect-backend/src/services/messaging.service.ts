import { withTransaction } from '../database/pool';
import * as businesses from '../database/repositories/business.repository';
import * as conversations from '../database/repositories/conversation.repository';
import type { Side } from '../database/repositories/conversation.repository';
import * as events from '../database/repositories/event.repository';
import * as requests from '../database/repositories/request.repository';
import * as users from '../database/repositories/user.repository';
import { emitToUser } from '../sockets/io';
import { AppError } from '../utils/AppError';
import type { SendMessageInput } from '../validators/message.validators';
import { notifyUser, safely } from './notification.service';

const PAGE_SIZE = 30;

/** Loads the conversation and proves the user is one of its two participants. Anyone else gets "not found". */
async function requireParticipant(userId: string, side: Side, conversationId: string) {
  const conversation = await conversations.findInfo(conversationId);
  const isParty = conversation && (side === 'customer' ? conversation.customerId === userId : conversation.businessUserId === userId);
  if (!conversation || !isParty) throw AppError.notFound('Conversation not found');
  return conversation;
}

async function requireBusiness(userId: string) {
  const business = await businesses.findByUserId(userId);
  if (!business) throw AppError.notFound('Business profile not found');
  return business;
}

// ---------- Starting a conversation ----------

/** A customer may message any active business. A request (if given) must really link the two. */
export async function startWithBusiness(customerId: string, businessId: string, requestId: string | undefined) {
  const business = await businesses.findActiveById(businessId);
  if (!business) throw AppError.notFound('Business not found');
  if (requestId && !(await conversations.requestLinksParties(requestId, customerId, businessId))) {
    throw AppError.badRequest('That request was not sent to this business');
  }
  return { conversationId: await conversations.findOrCreate(customerId, businessId) };
}

/** A business may only message a customer who sent it a request. No cold messages. */
export async function startAboutRequest(businessUserId: string, requestId: string) {
  const business = await requireBusiness(businessUserId);
  if (!(await requests.findRecipient(requestId, business.id))) throw AppError.notFound('Request not found');
  const summary = await events.getRequestSummary(requestId);
  if (!summary) throw AppError.notFound('Request not found');
  return { conversationId: await conversations.findOrCreate(summary.customerId, business.id) };
}

// ---------- Reading ----------

export const listConversations = (userId: string, side: Side) => conversations.listForUser(userId, side);

export const unreadCount = async (userId: string, side: Side) => ({ unread: await conversations.unreadTotal(userId, side) });

export async function getThread(userId: string, side: Side, conversationId: string, before: number | null) {
  const conversation = await requireParticipant(userId, side, conversationId);
  const [page, unread] = await Promise.all([
    conversations.listMessages(conversationId, before, PAGE_SIZE + 1),
    conversations.unreadForConversation(conversationId, side),
  ]);
  const hasMore = page.length > PAGE_SIZE;
  return {
    conversation: {
      id: conversation.id,
      otherName: side === 'customer' ? conversation.businessName : conversation.customerName,
      otherLogoUrl: side === 'customer' ? conversation.businessLogoUrl : null,
      otherBusinessId: side === 'customer' ? conversation.businessId : null,
    },
    messages: page.slice(0, PAGE_SIZE).reverse(), // oldest first for display
    hasMore,
    unreadCount: unread,
  };
}

export async function markRead(userId: string, side: Side, conversationId: string): Promise<void> {
  await requireParticipant(userId, side, conversationId);
  await conversations.markRead(conversationId, side);
}

// ---------- Sending ----------

export async function sendMessage(userId: string, side: Side, conversationId: string, input: SendMessageInput) {
  const conversation = await requireParticipant(userId, side, conversationId);

  const sender = await users.findUserById(userId);
  if (!sender || sender.status !== 'active') throw AppError.forbidden('Your account cannot send messages');

  if (input.requestId && !(await conversations.requestLinksParties(input.requestId, conversation.customerId, conversation.businessId))) {
    throw AppError.badRequest('That request does not belong to this conversation');
  }

  const recipientSide: Side = side === 'customer' ? 'business' : 'customer';
  const recipientUserId = side === 'customer' ? conversation.businessUserId : conversation.customerId;

  // If the recipient has nothing unread yet, this is the message that deserves a notification.
  const unreadBefore = await conversations.unreadForConversation(conversationId, recipientSide);

  const message = await withTransaction(async (tx) => {
    const saved = await conversations.insertMessage(conversationId, userId, input.requestId ?? null, input.body, tx);
    await conversations.touchSent(conversationId, side, tx);
    return saved;
  });

  // Live delivery: to the recipient, and to the sender's other open tabs.
  emitToUser(recipientUserId, 'message:new', message);
  emitToUser(userId, 'message:new', message);

  if (unreadBefore === 0) {
    const senderName = side === 'customer' ? conversation.customerName : conversation.businessName;
    void safely('new_message', async () => {
      await notifyUser({
        userId: recipientUserId,
        type: 'new_message',
        title: `New message from ${senderName}`,
        body: input.body.length > 120 ? `${input.body.slice(0, 117)}…` : input.body,
        link: `/${recipientSide}/messages/${conversationId}`,
      });
    });
  }
  return message;
}