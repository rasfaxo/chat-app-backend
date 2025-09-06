import { z } from "zod";
import { MessageType } from "@prisma/client";

// Auth Schemas
export const registerSchema = z.object({
  name: z.string().min(2).max(50),
  email: z.string().email(),
  password: z.string().min(8).max(100),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

// Sessions
export const revokeSessionSchema = z.object({
  sessionId: z.string().cuid(),
});

// Conversation
export const createConversationSchema = z.object({
  participantsIds: z.array(z.string().cuid()).min(1),
  isGroup: z.boolean().default(false),
  name: z.string().max(100).optional(),
});

export const addParticipantSchema = z.object({
  userId: z.string().cuid(),
});

// Message
export const sendMessageSchema = z.object({
  conversationId: z.string().cuid(),
  content: z.string().min(1).max(1000),
  messageType: z.enum(["TEXT", "IMAGE", "FILE"]).default("TEXT"),
});

// Generic pagination
export const paginationQuerySchema = z.object({
  page: z
    .preprocess(
      (v) => (v === undefined ? 1 : Number(v)),
      z.number().int().min(1)
    )
    .default(1),
  limit: z
    .preprocess(
      (v) => (v === undefined ? 20 : Number(v)),
      z.number().int().min(1).max(100)
    )
    .default(20),
});

export const cuidParamSchema = z.object({ id: z.string().cuid() });
export const conversationIdParamSchema = z.object({
  conversationId: z.string().cuid(),
});
export const messageListQuerySchema = paginationQuerySchema.extend({});
export const conversationListQuerySchema = paginationQuerySchema.extend({});
export const userSearchQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(100).optional().default(""),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
