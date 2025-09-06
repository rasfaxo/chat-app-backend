import winston from "winston";

const { combine, timestamp, json, errors, colorize, printf } = winston.format;

const devFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  return `${timestamp} ${level}: ${stack || message} ${
    Object.keys(meta).length ? JSON.stringify(meta) : ""
  }`;
});

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: combine(errors({ stack: true }), timestamp()),
  transports: [
    new winston.transports.Console({
      format:
        process.env.NODE_ENV === "development"
          ? combine(colorize(), devFormat)
          : combine(json()),
    }),
  ],
});

export const auditLog = (event: string, details: Record<string, any>) => {
  logger.info(event, { event, ...details });
};
