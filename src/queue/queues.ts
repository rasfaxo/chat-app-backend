import { Queue } from "bullmq";
import { getRedis } from "../config/redis";

// BullMQ requires explicit connection objects
const connection = () => ({
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379", 10),
});

export const systemQueue = new Queue("system", {
  connection: connection(),
  defaultJobOptions: {
    removeOnComplete: 1000,
    removeOnFail: 5000,
    attempts: 3,
    backoff: { type: "exponential", delay: 1000 },
  },
});

export interface WelcomeEmailJobData {
  userId: string;
  email: string;
  name: string;
}

export async function enqueueWelcomeEmail(data: WelcomeEmailJobData) {
  await systemQueue.add("welcome_email", data, { priority: 5 });
}
