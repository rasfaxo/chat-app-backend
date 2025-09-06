import { registerSchema, loginSchema, refreshTokenSchema } from "../validators";
import { AuthService } from "../services/auth/authService";
import { ApiError } from "../middleware/errorHandler";
import { AuthUtils } from "../utils/auth";
import type { Request, Response } from "express";

interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}
interface LoginRequest {
  email: string;
  password: string;
}
interface RefreshRequest {
  refreshToken: string;
}
interface LogoutRequest {
  refreshToken: string;
}

// Auth controller handlers
export const AuthController = {
  /** Register a new user */
  /**
   * @openapi
   * /api/v1/auth/register:
   *   post:
   *     tags: [Auth]
   *     summary: Register a new user
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/RegisterRequest'
   *     responses:
   *       201:
   *         description: Created
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/AuthResponse'
   *       400:
   *         description: Validation error
   */
  register: async (req: Request, res: Response) => {
    const body = req.body as RegisterRequest;
    const parsed = registerSchema.parse(body);
    const { user, tokens } = await AuthService.register(
      parsed.name,
      parsed.email,
      parsed.password
    );
    res.status(201).json({ user, tokens });
  },

  /** Login with email and password */
  /**
   * @openapi
   * /api/v1/auth/login:
   *   post:
   *     tags: [Auth]
   *     summary: Login with email and password
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/LoginRequest'
   *     responses:
   *       200:
   *         description: Auth success
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/AuthResponse'
   *       401:
   *         description: Invalid credentials
   */
  login: async (req: Request, res: Response) => {
    const body = req.body as LoginRequest;
    const parsed = loginSchema.parse(body);
    const data = await AuthService.login(parsed.email, parsed.password, req.ip);
    res.json(data);
  },

  /** Refresh access token */
  /**
   * @openapi
   * /api/v1/auth/refresh:
   *   post:
   *     tags: [Auth]
   *     summary: Refresh access token using refresh token
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/RefreshRequest'
   *     responses:
   *       200:
   *         description: New tokens
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/TokenResponse'
   *       401:
   *         description: Invalid refresh token
   */
  refresh: async (req: Request, res: Response) => {
    const body = req.body as RefreshRequest;
    const parsed = refreshTokenSchema.parse(body);
    try {
      const payload = AuthUtils.verifyRefreshToken(parsed.refreshToken);
      const tokens = await AuthService.refresh(
        payload.userId,
        parsed.refreshToken
      );
      res.json({ tokens });
    } catch (e: any) {
      throw new ApiError(e.message, 401);
    }
  },

  /** Logout and revoke refresh token */
  /**
   * @openapi
   * /api/v1/auth/logout:
   *   post:
   *     tags: [Auth]
   *     summary: Logout and revoke refresh token
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/LogoutRequest'
   *     responses:
   *       200:
   *         description: Logout success
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   */
  logout: async (req: Request, res: Response) => {
    const body = req.body as LogoutRequest;
    const parsed = refreshTokenSchema.parse(body);
    await AuthService.logout(parsed.refreshToken);
    res.json({ success: true });
  },
};

/**
 * @openapi
 * /api/v1/auth/sessions:
 *   get:
 *     tags: [Auth]
 *     summary: List active and historical refresh sessions
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Sessions list
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SessionsResponse'
 */
/**
 * @openapi
 * /api/v1/auth/sessions/revoke:
 *   post:
 *     tags: [Auth]
 *     summary: Revoke a specific refresh session
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               sessionId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Revoked
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 */
/**
 * @openapi
 * /api/v1/auth/sessions/revoke-all:
 *   post:
 *     tags: [Auth]
 *     summary: Revoke all active refresh sessions
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Revoked
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 */
