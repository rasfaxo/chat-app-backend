import type { Request, Response } from "express";
import { MessageService } from "../services/message/messageService";
import { sendMessageSchema } from "../validators";
import type { AuthenticatedRequest } from "../middleware/auth";
import { Request as ExpressRequest } from "express";

interface SendMessageRequest {
  conversationId: string;
  content: string;
  messageType: string;
}

export const MessageController = {
  /** Get messages (paginated, newest first) */
  /**
   * @openapi
   * /api/v1/messages/{conversationId}:
   *   get:
   *     tags: [Messages]
   *     summary: Get messages in a conversation
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: conversationId
   *         required: true
   *         schema:
   *           type: string
   *       - in: query
   *         name: page
   *         schema:
   *           type: integer
   *           default: 1
   *       - in: query
   *         name: limit
   *         schema:
   *           type: integer
   *           default: 50
   *     responses:
   *       200:
   *         description: Messages with pagination
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 messages:
   *                   type: array
   *                   items:
   *                     $ref: '#/components/schemas/Message'
   *                 pagination:
   *                   $ref: '#/components/schemas/Pagination'
   */
  list: async (req: Request, res: Response) => {
    const { conversationId } = (req as any).validatedParams as {
      conversationId: string;
    };
    const { page, limit } = (req as any).validatedQuery as {
      page: number;
      limit: number;
    };
    const request = req as ExpressRequest;
    const userId = (request as AuthenticatedRequest).user!.userId;
    const data = await MessageService.getMessages(
      conversationId,
      userId,
      page,
      limit
    );
    res.json({ messages: data, pagination: { page, limit } });
  },

  /** Send a message */
  /**
   * @openapi
   * /api/v1/messages/:
   *   post:
   *     tags: [Messages]
   *     summary: Send a message
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/SendMessageRequest'
   *     responses:
   *       200:
   *         description: Message created
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Message'
   */
  send: async (req: Request, res: Response) => {
    const body = req.body as SendMessageRequest;
    const request = req as ExpressRequest;
    const parsed = sendMessageSchema.parse(body);
    const userId = (request as AuthenticatedRequest).user!.userId;
    const msg = await MessageService.createMessage(
      parsed.conversationId,
      userId,
      parsed.content,
      parsed.messageType
    );
    res.json(msg);
  },

  /** Soft delete message */
  /**
   * @openapi
   * /api/v1/messages/{id}:
   *   delete:
   *     tags: [Messages]
   *     summary: Soft delete a message
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Deleted
   */
  remove: async (req: Request, res: Response) => {
    const { id } = (req as any).validatedParams as { id: string };
    const request = req as ExpressRequest;
    const userId = (request as AuthenticatedRequest).user!.userId;
    await MessageService.softDelete(id, userId);
    res.json({ success: true });
  },
};
