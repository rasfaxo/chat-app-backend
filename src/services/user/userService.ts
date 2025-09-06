import database from "../database";
import { Prisma } from "@prisma/client";

export class UserService {
  static async searchUsers(query: string, page: number, limit: number) {
    const where: Prisma.UserWhereInput | undefined = query
      ? {
          OR: [
            { name: { contains: query, mode: Prisma.QueryMode.insensitive } },
            { email: { contains: query, mode: Prisma.QueryMode.insensitive } },
          ],
        }
      : undefined;
    const [items, total] = await Promise.all([
      database.prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          isOnline: true,
          lastSeen: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { name: "asc" },
      }),
      database.prisma.user.count({ where }),
    ]);
    return { items, total };
  }
}
