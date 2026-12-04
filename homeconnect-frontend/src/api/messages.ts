import { apiClient } from './client';
import type { ChatMessage, ConversationItem, Thread } from '@/types/messaging';

export async function fetchConversations(): Promise<ConversationItem[]> {
  return (await apiClient.get('/messages/conversations')).data.data.conversations as ConversationItem[];
}

export async function fetchUnreadMessages(): Promise<number> {
  return (await apiClient.get('/messages/unread-count')).data.data.unread as number;
}

/** Customer side. Returns the conversation id. */
export async function startWithBusiness(businessId: string, requestId?: string): Promise<string> {
  const response = await apiClient.post('/messages/conversations/with-business', { businessId, requestId });
  return response.data.data.conversationId as string;
}

/** Business side: only possible for a request the business received. */
export async function startAboutRequest(requestId: string): Promise<string> {
  const response = await apiClient.post('/messages/conversations/about-request', { requestId });
  return response.data.data.conversationId as string;
}

export async function fetchThread(conversationId: string, before?: number): Promise<Thread> {
  const response = await apiClient.get(`/messages/conversations/${conversationId}/messages`, {
    params: before ? { before } : {},
  });
  return response.data.data as Thread;
}

export async function sendMessage(conversationId: string, body: string, requestId?: string): Promise<ChatMessage> {
  const response = await apiClient.post(`/messages/conversations/${conversationId}/messages`, { body, requestId });
  return response.data.data.message as ChatMessage;
}

export async function markConversationRead(conversationId: string): Promise<void> {
  await apiClient.post(`/messages/conversations/${conversationId}/read`);
}