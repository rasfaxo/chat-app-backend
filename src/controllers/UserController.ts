import { UserService } from "../services/user/userService";
import type { Request, Response } from "express";

/** Search users by name or email */
/**
 * @openapi
 * /api/v1/users/:
 *   get:
 *     tags: [Users]
 *     summary: Search users by query
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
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
 *           default: 20
 *     responses:
 *       200:
 *         description: User search results
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 users:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/User'
 *                 pagination:
 *                   $ref: '#/components/schemas/Pagination'
 */
export const UserController = {
  search: async (req: Request, res: Response) => {
    const { q, page, limit } = (req as any).validatedQuery as {
      q: string;
      page: number;
      limit: number;
    };
    const { items, total } = await UserService.searchUsers(q, page, limit);
    res.json({ users: items, pagination: { page, limit, total } });
  },
};
