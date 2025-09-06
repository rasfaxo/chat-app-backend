import type { Request, Response } from "express";
import { ConversationService } from "../services/conversation/conversationService";
import { ApiError } from "../middleware/errorHandler";
import { createConversationSchema, addParticipantSchema } from "../validators";
import type { AuthenticatedRequest } from "../middleware/auth";
import { Request as ExpressRequest } from "express";

interface CreateConversationRequest {
  participantsIds: string[];
  isGroup: boolean;
  name?: string;
}
interface AddParticipantRequest {
  userId: string;
}

export const ConversationController = {
  /** Create a conversation (1:1 or group) */
  /**
   * @openapi
   * /api/v1/conversations/:
   *   post:
   *     tags: [Conversations]
   *     summary: Create a 1:1 or group conversation
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CreateConversationRequest'
   *     responses:
   *       200:
   *         description: Conversation created
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Conversation'
   */
  create: async (req: Request, res: Response) => {
    const body = req.body as CreateConversationRequest;
    const request = req as ExpressRequest;
    const parsed = createConversationSchema.parse(body);
    const userId = (request as AuthenticatedRequest).user!.userId;
    const convo = await ConversationService.createConversation(
      userId,
      parsed.participantsIds,
      parsed.isGroup,
      parsed.name
    );
    res.json(convo);
  },

  /** List conversations with pagination */
  /**
   * @openapi
   * /api/v1/conversations/:
   *   get:
   *     tags: [Conversations]
   *     summary: List user conversations
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: query
   *         name: page
   *         schema:
   *           type: integer
   *           default: 1
   *       - in: query
   *         name: limit
   *         schema:
   *           type: integer
   *           default: 20
   *     responses:
   *       200:
   *         description: List of conversations
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 items:
   *                   type: array
   *                   items:
   *                     $ref: '#/components/schemas/Conversation'
   *                 pagination:
   *                   $ref: '#/components/schemas/Pagination'
   */
  list: async (req: Request, res: Response) => {
    const { page, limit } = (req as any).validatedQuery as {
      page: number;
      limit: number;
    };
    const request = req as ExpressRequest;
    const userId = (request as AuthenticatedRequest).user!.userId;
    const data = await ConversationService.listUserConversations(
      userId,
      page,
      limit
    );
    res.json(data);
  },

  /** Get conversation details */
  /**
   * @openapi
   * /api/v1/conversations/{id}:
   *   get:
   *     tags: [Conversations]
   *     summary: Get conversation details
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
   *         description: Conversation details
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Conversation'
   */
  get: async (req: Request, res: Response) => {
    const { id } = (req as any).validatedParams as { id: string };
    const request = req as ExpressRequest;
    const userId = (request as AuthenticatedRequest).user!.userId;
    const convo = await ConversationService.getConversation(id, userId);
    res.json(convo);
  },

  /** Add participant (group only, admin) */
  /**
   * @openapi
   * /api/v1/conversations/{id}/participants:
   *   post:
   *     tags: [Conversations]
   *     summary: Add a participant to group conversation
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/AddParticipantRequest'
   *     responses:
   *       200:
   *         description: Participant added
   */
  add: async (req: Request, res: Response) => {
    const { id } = (req as any).validatedParams as { id: string };
    const body = req.body as AddParticipantRequest;
    const request = req as ExpressRequest;
    const parsed = addParticipantSchema.parse(body);
    const userId = (request as AuthenticatedRequest).user!.userId;
    const result = await ConversationService.addParticipant(
      id,
      userId,
      parsed.userId
    );
    res.json(result);
  },

  /** Leave or remove participant */
  /**
   * @openapi
   * /api/v1/conversations/{id}/participants:
   *   delete:
   *     tags: [Conversations]
   *     summary: Leave or remove a participant
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *       - in: query
   *         name: userId
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Success
   */
  remove: async (req: Request, res: Response) => {
    const { id } = (req as any).validatedParams as { id: string };
    const userId = (req.query.userId as string) || undefined; // optional query not yet schema'd
    const request = req as ExpressRequest;
    const requesterId = (request as AuthenticatedRequest).user!.userId;
    const target = userId || requesterId;
    await ConversationService.removeParticipant(id, requesterId, target);
    res.json({ success: true });
  },
};
