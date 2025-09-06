import database from "../database";
import { ApiError } from "../../middleware/errorHandler";
import { MessageType, ParticipantRole } from "@prisma/client";

export class ConversationService {
  static async createConversation(
    creatorId: string,
    participantIds: string[],
    isGroup: boolean,
    name?: string
  ) {
    // For 1:1 ensure only two unique participants and reuse existing
    if (!isGroup && participantIds.length === 1) {
      const otherId = participantIds[0];
      const existing = await database.prisma.conversation.findFirst({
        where: {
          isGroup: false,
          participants: { every: { userId: { in: [creatorId, otherId] } } },
        },
      });
      if (existing) return existing;
    }
    const uniqueIds = Array.from(new Set([creatorId, ...participantIds]));
    const conversation = await database.prisma.conversation.create({
      data: {
        name: isGroup ? name : undefined,
        isGroup,
        participants: {
          create: uniqueIds.map((uid, index) => ({
            userId: uid,
            role: index === 0 ? "ADMIN" : "MEMBER",
          })),
        },
      },
      include: { participants: { include: { user: true } } },
    });
    return conversation;
  }

  static async listUserConversations(
    userId: string,
    page: number,
    limit: number
  ) {
    const conversations = await database.prisma.conversation.findMany({
      where: { participants: { some: { userId } } },
      include: {
        participants: { include: { user: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    });
    // Unread count: messages not soft-deleted and without read receipt by user
    const ids = conversations.map((c) => c.id);
    const unread = await database.prisma.message.groupBy({
      by: ["conversationId"],
      where: {
        conversationId: { in: ids },
        deletedAt: null,
        readReceipts: { none: { userId } },
        NOT: { senderId: userId },
      },
      _count: { _all: true },
    });
    const unreadMap = Object.fromEntries(
      unread.map((u) => [u.conversationId, u._count._all])
    );
    return conversations.map((c) => ({
      ...c,
      unreadCount: unreadMap[c.id] || 0,
      lastMessage: c.messages[0] || null,
    }));
  }

  static async getConversation(id: string, userId: string) {
    const conversation = await database.prisma.conversation.findUnique({
      where: { id },
      include: {
        participants: { include: { user: true } },
      },
    });
    if (!conversation) throw new ApiError("Conversation not found", 404);
    if (!conversation.participants.some((p) => p.userId === userId))
      throw new ApiError("Forbidden", 403);
    return conversation;
  }

  static async addParticipant(
    conversationId: string,
    requesterId: string,
    userId: string
  ) {
    const conv = await database.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: true },
    });
    if (!conv) throw new ApiError("Conversation not found", 404);
    const requester = conv.participants.find((p) => p.userId === requesterId);
    if (!requester) throw new ApiError("Forbidden", 403);
    if (!conv.isGroup)
      throw new ApiError("Cannot add participants to 1:1 chat", 400);
    if (requester.role !== ParticipantRole.ADMIN)
      throw new ApiError("Only admin can add participants", 403);
    if (conv.participants.some((p) => p.userId === userId)) return conv;
    await database.prisma.participant.create({
      data: { conversationId, userId, role: "MEMBER" },
    });
    return this.getConversation(conversationId, requesterId);
  }

  static async removeParticipant(
    conversationId: string,
    requesterId: string,
    userId: string
  ) {
    const conv = await database.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: true },
    });
    if (!conv) throw new ApiError("Conversation not found", 404);
    if (!conv.isGroup) throw new ApiError("Cannot remove from 1:1 chat", 400);
    const requester = conv.participants.find((p) => p.userId === requesterId);
    if (!requester) throw new ApiError("Forbidden", 403);
    if (requesterId !== userId && requester.role !== ParticipantRole.ADMIN)
      throw new ApiError("Only admin can remove others", 403);
    await database.prisma.participant.deleteMany({
      where: { conversationId, userId },
    });
    return true;
  }
}
