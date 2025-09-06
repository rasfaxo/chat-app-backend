import { Server, Socket } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { getRedis } from "../config/redis";
import { AuthUtils } from "../utils/auth";
import { activeWsConnections, wsEventsTotal } from "../metrics";
import { MessageService } from "../services/message/messageService";
import { ConversationService } from "../services/conversation/conversationService";
import { logger } from "../utils/logger";
import { z } from "zod";

const joinSchema = z.object({ conversationId: z.string() });
const sendSchema = z.object({
  conversationId: z.string(),
  content: z.string().min(1),
  messageType: z.string().default("TEXT"),
});
const typingSchema = z.object({ conversationId: z.string() });
const readSchema = z.object({ messageId: z.string() });

export class ChatGateway {
  constructor(private io: Server) {
    const pub = getRedis();
    const sub = getRedis().duplicate();
    this.io.adapter(createAdapter(pub, sub));
  }

  initialize() {
    this.io.use((socket, next) => {
      try {
        const token =
          socket.handshake.auth?.token || socket.handshake.query?.token;
        if (!token || typeof token !== "string")
          return next(new Error("Unauthorized"));
        const payload = AuthUtils.verifyAccessToken(token);
        (socket as any).user = payload;
        next();
      } catch {
        next(new Error("Unauthorized"));
      }
    });

    this.io.on("connection", (socket: Socket) => {
      activeWsConnections.inc();
      const user = (socket as any).user;
      logger.info("WS connected", { userId: user.userId, sid: socket.id });
      socket.join(`user:${user.userId}`);

      socket.on("join_conversation", async (data) => {
        try {
          const { conversationId } = joinSchema.parse(data);
          await ConversationService.getConversation(
            conversationId,
            user.userId
          );
          socket.join(`conv:${conversationId}`);
          socket.emit("joined_conversation", { conversationId });
          wsEventsTotal.inc({ event: "join_conversation", status: "ok" });
        } catch (e: any) {
          socket.emit("error", { message: e.message });
          wsEventsTotal.inc({ event: "join_conversation", status: "error" });
        }
      });

      socket.on("send_message", async (data) => {
        try {
          const parsed = sendSchema.parse(data);
          const message = await MessageService.createMessage(
            parsed.conversationId,
            user.userId,
            parsed.content,
            parsed.messageType
          );
          this.io
            .to(`conv:${parsed.conversationId}`)
            .emit("new_message", { message });
          wsEventsTotal.inc({ event: "send_message", status: "ok" });
        } catch (e: any) {
          socket.emit("error", { message: e.message });
          wsEventsTotal.inc({ event: "send_message", status: "error" });
        }
      });

      socket.on("typing_start", async (data) => {
        try {
          const { conversationId } = typingSchema.parse(data);
          socket
            .to(`conv:${conversationId}`)
            .emit("typing_start", { conversationId, userId: user.userId });
          wsEventsTotal.inc({ event: "typing_start", status: "ok" });
        } catch {}
      });
      socket.on("typing_stop", async (data) => {
        try {
          const { conversationId } = typingSchema.parse(data);
          socket
            .to(`conv:${conversationId}`)
            .emit("typing_stop", { conversationId, userId: user.userId });
          wsEventsTotal.inc({ event: "typing_stop", status: "ok" });
        } catch {}
      });

      socket.on("message_read", async (data) => {
        try {
          const { messageId } = readSchema.parse(data);
          await MessageService.markRead(messageId, user.userId);
          socket.emit("message_read_ack", { messageId });
          wsEventsTotal.inc({ event: "message_read", status: "ok" });
        } catch (e: any) {
          socket.emit("error", { message: e.message });
          wsEventsTotal.inc({ event: "message_read", status: "error" });
        }
      });

      socket.on("disconnect", () => {
        activeWsConnections.dec();
        logger.info("WS disconnected", { userId: user.userId, sid: socket.id });
      });
    });
  }
}
