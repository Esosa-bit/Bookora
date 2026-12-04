export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface ConversationItem {
  id: string;
  otherName: string;
  otherLogoUrl: string | null;
  otherBusinessId: string | null;
  lastBody: string | null;
  lastMessageAt: string | null;
  lastSenderId: string | null;
  unreadCount: number;
}

export interface ChatMessage {
  id: string;
  seq: number;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  requestId: string | null;
  requestTitle: string | null;
}

export interface Thread {
  conversation: { id: string; otherName: string; otherLogoUrl: string | null; otherBusinessId: string | null };
  messages: ChatMessage[];
  hasMore: boolean;
  unreadCount: number;
}