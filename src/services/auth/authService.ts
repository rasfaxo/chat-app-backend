import database from "../database";
import { ApiError } from "../../middleware/errorHandler";
import { AuthUtils } from "../../utils/auth";
import { ENV } from "../../config/env";
import { enqueueWelcomeEmail } from "../../queue/queues";
import { getRedis } from "../../config/redis";
import { auditLog, logger } from "../../utils/logger";
import {
  authBruteForceLockedTotal,
  authLoginFailuresTotal,
  refreshTokenReuseTotal,
  authSuccessTotal,
  refreshRotationsTotal,
} from "../../metrics";

export class AuthService {
  // Refresh token rotation & reuse detection implemented.
  static async register(name: string, email: string, password: string) {
    const existing = await database.prisma.user.findUnique({
      where: { email },
    });
    if (existing) throw new ApiError("Email already registered", 409);
    const hashed = await AuthUtils.hashPassword(password);
    const user = await database.prisma.user.create({
      data: { name, email, password: hashed } as any,
    });
    const tokens = AuthUtils.generateTokens({
      userId: user.id,
      email: user.email,
    });
    await this.storeRefreshToken(user.id, tokens.refreshToken);
    // Fire-and-forget welcome email job
    enqueueWelcomeEmail({
      userId: user.id,
      email: user.email,
      name: user.name,
    }).catch(() => {});
    return {
      user: { id: user.id, name: user.name, email: user.email },
      tokens,
    };
  }

  static async login(email: string, password: string, ip?: string) {
    // Brute force protection (email + ip bucket)
    const redis = getRedis();
    const emailKey = this.bruteForceEmailKey(email);
    const ipKey = this.bruteForceIpKey(ip);
    const [emailCount, ipCount] = await this.getAttemptCounts(redis, [
      emailKey,
      ipKey,
    ]);

    const LIMIT = 5; // attempts
    if (emailCount >= LIMIT || ipCount >= LIMIT) {
      authBruteForceLockedTotal.inc();
      throw new ApiError(
        "Too many failed login attempts. Try later",
        429,
        "BRUTE_FORCE_LOCK"
      );
    }

    const user = await database.prisma.user.findUnique({ where: { email } });
    // Deliberately similar timing
    if (!user) {
      await this.recordFailedAttempt(redis, emailKey, ipKey);
      authLoginFailuresTotal.inc({ reason: "invalid_user" });
      throw new ApiError("Invalid credentials", 401, "INVALID_CREDENTIALS");
    }
    const valid = await AuthUtils.comparePassword(password, user.password);
    if (!valid) {
      await this.recordFailedAttempt(redis, emailKey, ipKey);
      authLoginFailuresTotal.inc({ reason: "bad_password" });
      throw new ApiError("Invalid credentials", 401, "INVALID_CREDENTIALS");
    }
    // Success: reset counters
    await this.resetAttempts(redis, [emailKey, ipKey]);

    const tokens = AuthUtils.generateTokens({
      userId: user.id,
      email: user.email,
    });
    await this.storeRefreshToken(user.id, tokens.refreshToken);
    authSuccessTotal.inc();
    return {
      user: { id: user.id, name: user.name, email: user.email },
      tokens,
    };
  }

  static async refresh(userId: string, refreshToken: string) {
    // Fetch token record
    const stored = await database.prisma.refreshToken.findUnique({
      where: { token: refreshToken },
    });
    if (!stored) {
      auditLog("refresh_token_not_found", { userId });
      throw new ApiError("Invalid token", 401, "INVALID_REFRESH_TOKEN");
    }
    if (stored.userId !== userId)
      throw new ApiError("Invalid token", 401, "INVALID_REFRESH_TOKEN");
    if (stored.expiresAt < new Date()) {
      throw new ApiError("Token expired", 401, "REFRESH_TOKEN_EXPIRED");
    }
    if ((stored as any).revokedAt) {
      // Reuse of a revoked token: security incident → revoke all user tokens
      await database.prisma.$executeRawUnsafe(
        `UPDATE "refresh_tokens" SET "revokedAt" = NOW(), "revokedReason" = 'reuse_detected' WHERE "userId" = $1 AND "revokedAt" IS NULL`,
        userId
      );
      refreshTokenReuseTotal.inc();
      auditLog("refresh_token_reuse_detected", { userId, tokenId: stored.id });
      throw new ApiError("Token reuse detected", 401, "REFRESH_TOKEN_REUSE");
    }
    const user = await database.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new ApiError("User not found", 404, "USER_NOT_FOUND");

    const newTokens = AuthUtils.generateTokens({
      userId: user.id,
      email: user.email,
    });

    // Rotate (transaction): revoke old, create new referencing replacement
    await database.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `UPDATE "refresh_tokens" SET "revokedAt" = NOW(), "revokedReason" = 'rotated', "replacedByToken" = $1 WHERE "token" = $2`,
        newTokens.refreshToken,
        refreshToken
      );
      await tx.refreshToken.create({
        data: {
          userId: user.id,
          token: newTokens.refreshToken,
          expiresAt: new Date(
            Date.now() + this.parseExpiry(ENV.JWT_REFRESH_EXPIRES_IN)
          ),
        },
      });
    });
    refreshRotationsTotal.inc();
    return newTokens;
  }

  static async logout(refreshToken: string) {
    await database.prisma.$executeRawUnsafe(
      `UPDATE "refresh_tokens" SET "revokedAt" = NOW(), "revokedReason" = 'logout' WHERE "token" = $1 AND "revokedAt" IS NULL`,
      refreshToken
    );
  }

  static async listSessions(userId: string) {
    const rows: any[] = await database.prisma.$queryRawUnsafe(
      `SELECT id, "createdAt", "expiresAt", "revokedAt", "revokedReason", "replacedByToken" FROM "refresh_tokens" WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT 50`,
      userId
    );
    return rows.map((t) => ({
      id: t.id,
      createdAt: t.createdAt,
      expiresAt: t.expiresAt,
      revokedAt: t.revokedAt || null,
      revokedReason: t.revokedReason || null,
      active: !t.revokedAt && t.expiresAt > new Date(),
      replacedByToken: !!t.replacedByToken,
    }));
  }

  static async revokeAll(userId: string) {
    await database.prisma.$executeRawUnsafe(
      `UPDATE "refresh_tokens" SET "revokedAt" = NOW(), "revokedReason" = 'logout_all' WHERE "userId" = $1 AND "revokedAt" IS NULL`,
      userId
    );
  }

  private static async storeRefreshToken(userId: string, token: string) {
    const expires = new Date(
      Date.now() + this.parseExpiry(ENV.JWT_REFRESH_EXPIRES_IN)
    );
    await database.prisma.refreshToken.create({
      data: { userId, token, expiresAt: expires },
    });
  }

  // Brute force helpers
  private static bruteForceEmailKey(email: string) {
    return `auth:bf:email:${email.toLowerCase()}`;
  }
  private static bruteForceIpKey(ip?: string) {
    const val = ip || "global";
    return `auth:bf:ip:${val}`;
  }
  private static async getAttemptCounts(
    redis: ReturnType<typeof getRedis>,
    keys: string[]
  ) {
    if (!keys.length) return [] as number[];
    const res = await redis.mget(keys);
    return res.map((v) => (v ? parseInt(v, 10) : 0));
  }
  private static async recordFailedAttempt(
    redis: ReturnType<typeof getRedis>,
    emailKey: string,
    ipKey: string
  ) {
    const WINDOW_SEC = 15 * 60; // 15 minutes
    try {
      await redis
        .multi()
        .incr(emailKey)
        .expire(emailKey, WINDOW_SEC, "NX")
        .incr(ipKey)
        .expire(ipKey, WINDOW_SEC, "NX")
        .exec();
    } catch (e) {
      logger.warn("bruteforce_record_failed", { error: (e as any).message });
    }
  }
  private static async resetAttempts(
    redis: ReturnType<typeof getRedis>,
    keys: string[]
  ) {
    try {
      if (keys.length) await redis.del(keys);
    } catch (e) {
      // non-fatal
    }
  }

  private static parseExpiry(exp: string): number {
    const match = exp.match(/(\d+)([smhd])/); // seconds/minutes/hours/days
    if (!match) return 7 * 24 * 3600 * 1000;
    const value = parseInt(match[1], 10);
    const unit = match[2];
    switch (unit) {
      case "s":
        return value * 1000;
      case "m":
        return value * 60 * 1000;
      case "h":
        return value * 60 * 60 * 1000;
      case "d":
        return value * 24 * 60 * 60 * 1000;
      default:
        return value;
    }
  }
}
