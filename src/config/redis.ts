import Redis from "ioredis";
import { ENV } from "./env";
import { logger } from "../utils/logger";

let client: Redis | null = null;

export function getRedis(): Redis {
  if (!client) {
    client = new Redis({
      host: ENV.REDIS_HOST,
      port: parseInt(ENV.REDIS_PORT, 10),
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
    });
    client.on("error", (e) =>
      logger.error("Redis error", { error: e.message })
    );
    client.on("connect", () => logger.info("Redis connected"));
  }
  return client;
}

export async function redisHealth(): Promise<boolean> {
  try {
    const r = getRedis();
    await r.ping();
    return true;
  } catch {
    return false;
  }
}
