import "reflect-metadata";
import { Worker, Job } from "bullmq";
import { systemQueue } from "./queues";
import { logger } from "../utils/logger";
import { jobProcessedTotal, jobDurationSeconds } from "../metrics";

const connection = {
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379", 10),
};

async function processWelcome(job: Job) {
  // Simulate sending email
  // In real implementation integrate with provider (SES/Mailgun/etc.)
  await new Promise((r) => setTimeout(r, 50));
  logger.info("Sent welcome email", { userId: job.data.userId });
}

const worker = new Worker(
  systemQueue.name,
  async (job: Job) => {
    const end = jobDurationSeconds.startTimer({
      queue: systemQueue.name,
      name: job.name,
      status: "started",
    });
    try {
      switch (job.name) {
        case "welcome_email":
          await processWelcome(job);
          break;
        default:
          logger.warn("Unknown job", { name: job.name });
      }
      end({ queue: systemQueue.name, name: job.name, status: "success" });
      jobProcessedTotal.inc({
        queue: systemQueue.name,
        name: job.name,
        status: "success",
      });
    } catch (e: any) {
      end({ queue: systemQueue.name, name: job.name, status: "error" });
      jobProcessedTotal.inc({
        queue: systemQueue.name,
        name: job.name,
        status: "error",
      });
      logger.error("Job failed", { name: job.name, err: e.message });
      throw e;
    }
  },
  { connection, concurrency: 5 }
);

worker.on("failed", (job, err) => {
  logger.error("Job failed event", {
    id: job?.id,
    name: job?.name,
    err: err.message,
  });
});

logger.info("Worker started", { queue: systemQueue.name });
