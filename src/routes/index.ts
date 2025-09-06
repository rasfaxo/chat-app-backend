import { Router } from "express";
import { AuthController } from "../controllers/AuthController";
import { AuthService } from "../services/auth/authService";
import database from "../services/database";
import { UserController } from "../controllers/UserController";
import { ConversationController } from "../controllers/ConversationController";
import { MessageController } from "../controllers/MessageController";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  userSearchQuerySchema,
  conversationListQuerySchema,
  messageListQuerySchema,
  cuidParamSchema,
  conversationIdParamSchema,
} from "../validators/common";
import { revokeSessionSchema } from "../validators";

const router = Router();

// Auth
router.post("/auth/register", AuthController.register);
router.post("/auth/login", AuthController.login);
router.post("/auth/refresh", AuthController.refresh);
router.post("/auth/logout", AuthController.logout);

// Session management (protected)
router.get("/auth/sessions", authenticate, async (req, res, next) => {
  try {
    const userId = (req as any).user.userId;
    const sessions = await AuthService.listSessions(userId);
    res.json({ sessions });
  } catch (e) {
    next(e);
  }
});
router.post(
  "/auth/sessions/revoke",
  authenticate,
  validate({ body: revokeSessionSchema }),
  async (req, res, next) => {
    try {
      const userId = (req as any).user.userId;
      const { sessionId } = (req as any).validatedBody;
      await database.prisma.refreshToken.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason: "manual_revoke" },
      });
      res.json({ success: true });
    } catch (e) {
      next(e);
    }
  }
);
router.post(
  "/auth/sessions/revoke-all",
  authenticate,
  async (req, res, next) => {
    try {
      const userId = (req as any).user.userId;
      await AuthService.revokeAll(userId);
      res.json({ success: true });
    } catch (e) {
      next(e);
    }
  }
);

// Users (protected)
router.get(
  "/users",
  authenticate,
  validate({ query: userSearchQuerySchema }),
  UserController.search
);

// Conversations (protected)
router.post("/conversations", authenticate, ConversationController.create);
router.get(
  "/conversations",
  authenticate,
  validate({ query: conversationListQuerySchema }),
  ConversationController.list
);
router.get(
  "/conversations/:id",
  authenticate,
  validate({ params: cuidParamSchema }),
  ConversationController.get
);
router.post(
  "/conversations/:id/participants",
  authenticate,
  validate({ params: cuidParamSchema }),
  ConversationController.add
);
router.delete(
  "/conversations/:id/participants",
  authenticate,
  validate({ params: cuidParamSchema }),
  ConversationController.remove
);

// Messages (protected)
router.get(
  "/messages/:conversationId",
  authenticate,
  validate({
    params: conversationIdParamSchema,
    query: messageListQuerySchema,
  }),
  MessageController.list
);
router.post("/messages", authenticate, MessageController.send);
router.delete(
  "/messages/:id",
  authenticate,
  validate({ params: cuidParamSchema }),
  MessageController.remove
);

export default router;
