import "reflect-metadata";
import express from "express";
import compression from "compression";
import helmet from "helmet";
import cors from "cors";
import http from "http";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler";
import { ENV } from "./config/env";
import { logger } from "./utils/logger";
import DatabaseService from "./services/database";
import {
  register as metricsRegistry,
  httpRequestDuration,
  httpRequestsTotal,
} from "./metrics";
import { authenticate } from "./middleware/auth";
import swaggerUi from "swagger-ui-express";
import swaggerJsdoc from "swagger-jsdoc";
import path from "path";
import { rateLimit } from "./middleware/rateLimit";
import { requestLogger } from "./middleware/requestLogger";
import apiRouter from "./routes";
import { json } from "body-parser";
import { Queue } from "bullmq";
import { Server } from "socket.io";
import { ChatGateway } from "./socket/chatGateway";
import { getRedis, redisHealth } from "./config/redis";

const app = express();
app.use(json());
app.use(compression());
app.use(
  helmet({
    frameguard: { action: "deny" },
    referrerPolicy: { policy: "no-referrer" },
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        "default-src": ["'self'"],
        "script-src": ["'self'", "'unsafe-inline'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:"],
        "connect-src": ["'self'", "ws:", "wss:"],
        "object-src": ["'none'"],
        "base-uri": ["'self'"],
      },
    },
  })
);
app.use(cors({ origin: "*", credentials: true }));
app.use(requestLogger);

// Rate limiting for auth endpoints
const authLimiter = rateLimit({
  keyPrefix: "rl:auth",
  windowMs: 60_000,
  max: 20,
});
app.use(
  [
    "/api/v1/auth/register",
    "/api/v1/auth/login",
    "/api/v1/auth/refresh",
    "/api/v1/auth/logout",
  ],
  authLimiter
);

// General burst limiter (per IP)
const generalLimiter = rateLimit({
  keyPrefix: "rl:gen",
  windowMs: 60_000,
  max: 300,
});
app.use(generalLimiter);

// Stricter message send limiter
const messageLimiter = rateLimit({
  keyPrefix: "rl:msg",
  windowMs: 10_000,
  max: 30,
});
app.use(["/api/v1/messages", "/api/v1/messages/*"], messageLimiter);

// Basic request metrics middleware
app.use((req, res, next) => {
  const end = httpRequestDuration.startTimer();
  res.on("finish", () => {
    end();
    httpRequestsTotal.inc({
      method: req.method,
      route: req.path,
      status: res.statusCode,
    });
  });
  next();
});

app.get("/health", async (_req, res) => {
  const [dbHealthy, redisOk] = await Promise.all([
    DatabaseService.healthCheck(),
    redisHealth(),
  ]);
  res.json({
    status: dbHealthy && redisOk ? "ok" : "degraded",
    db: dbHealthy,
    redis: redisOk,
  });
});

app.get("/metrics", async (_req, res) => {
  res.set("Content-Type", metricsRegistry.contentType);
  res.end(await metricsRegistry.metrics());
});

// Swagger/OpenAPI setup (manual via swagger-jsdoc)
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.3",
    info: { title: "Chat API", version: "1.0.0" },
    servers: [{ url: "/api/v1" }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: require(path.join(__dirname, "swaggerSchemas")),
    },
  },
  apis: [path.join(__dirname, "controllers", "*.ts")],
});
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/api/v1", apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

const server = http.createServer(app);

// Socket.IO setup
const io = new Server(server, { cors: { origin: "*", credentials: true } });
const gateway = new ChatGateway(io);
gateway.initialize();

let isShuttingDown = false;

async function gracefulShutdown(signal: string) {
  if (isShuttingDown) return; // prevent double calls
  isShuttingDown = true;
  logger.info("Graceful shutdown initiated", { signal });
  const timeout = setTimeout(() => {
    logger.error("Forced shutdown due to timeout");
    process.exit(1);
  }, 15_000).unref();
  try {
    // Stop accepting new connections
    io.sockets.sockets.forEach((s) => s.disconnect(true));
    await new Promise<void>((resolve) => server.close(() => resolve()));
    // Prisma disconnect
    await DatabaseService.disconnect();
    // Redis disconnect (if created)
    try {
      const r: any = getRedis();
      await r.quit();
    } catch {}
    logger.info("Shutdown complete");
    clearTimeout(timeout);
    process.exit(0);
  } catch (e: any) {
    logger.error("Error during shutdown", { error: e.message });
    process.exit(1);
  }
}

["SIGINT", "SIGTERM"].forEach((sig) =>
  process.on(sig, () => gracefulShutdown(sig))
);
process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception", { err: err.message, stack: err.stack });
  gracefulShutdown("uncaughtException");
});
process.on("unhandledRejection", (reason: any) => {
  logger.error("Unhandled rejection", { reason });
  gracefulShutdown("unhandledRejection");
});

async function bootstrap() {
  await DatabaseService.connect();
  server.listen(Number(ENV.PORT), () => {
    logger.info(`Server running on port ${ENV.PORT}`);
  });
}

bootstrap().catch((e) => {
  logger.error("Failed to start", { error: e });
  process.exit(1);
});

export default app;
