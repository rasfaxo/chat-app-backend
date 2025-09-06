import { User, Conversation, Message, Participant } from "@prisma/client";

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface JWTPayload {
  userId: string;
  email: string;
}

export interface ConversationWithDetails extends Conversation {
  participants: (Participant & { user: User })[];
  messages: Message[];
  lastMessage?: Message & { sender: User };
  unreadCount?: number;
}

export interface MessageWithSender extends Message {
  sender: User;
  isRead?: boolean;
}

// Note: Read receipts now available via Message.readReceipts relation (Prisma)

export interface SocketUser {
  userId: string;
  socketId: string;
}

export interface TypingData {
  userId: string;
  conversationId: string;
  userName: string;
}
