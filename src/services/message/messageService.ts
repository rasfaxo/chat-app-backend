import database from "../database";
import { ApiError } from "../../middleware/errorHandler";
import { messageSentTotal } from "../../metrics";
import { sanitizeString } from "../../utils/sanitize";

export class MessageService {
  static async getMessages(
    conversationId: string,
    userId: string,
    page: number,
    limit: number
  ) {
    const participant = await database.prisma.participant.findFirst({
      where: { conversationId, userId },
    });
    if (!participant) throw new ApiError("Forbidden", 403);
    const messages = await database.prisma.message.findMany({
      where: { conversationId },
      include: { sender: true, readReceipts: { where: { userId } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    });
    return messages.map((m) => ({ ...m, isRead: m.readReceipts.length > 0 }));
  }

  static async createMessage(
    conversationId: string,
    senderId: string,
    content: string,
    messageType: string
  ) {
    const participant = await database.prisma.participant.findFirst({
      where: { conversationId, userId: senderId },
    });
    if (!participant) throw new ApiError("Forbidden", 403);
    const safeContent = sanitizeString(content);
    const message = await database.prisma.message.create({
      data: {
        conversationId,
        senderId,
        content: safeContent,
        messageType: messageType as any,
      },
      include: { sender: true },
    });
    await database.prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    messageSentTotal.inc();
    return message;
  }

  static async softDelete(messageId: string, userId: string) {
    const message = await database.prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!message) throw new ApiError("Message not found", 404);
    if (message.senderId !== userId) throw new ApiError("Forbidden", 403);
    await database.prisma.message.update({
      where: { id: messageId },
      data: { deletedAt: new Date(), content: "" },
    });
    return true;
  }

  static async markRead(messageId: string, userId: string) {
    const msg = await database.prisma.message.findUnique({
      where: { id: messageId },
      include: { readReceipts: true },
    });
    if (!msg) throw new ApiError("Message not found", 404);
    const isParticipant = await database.prisma.participant.findFirst({
      where: { conversationId: msg.conversationId, userId },
    });
    if (!isParticipant) throw new ApiError("Forbidden", 403);
    if (!msg.readReceipts.some((r) => r.userId === userId)) {
      await database.prisma.readReceipt.create({ data: { messageId, userId } });
    }
    return true;
  }
}
