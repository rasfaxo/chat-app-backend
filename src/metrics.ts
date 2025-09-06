import client from "prom-client";

export const register = new client.Registry();
client.collectDefaultMetrics({ register });

export const httpRequestDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "Duration of HTTP requests in seconds",
  buckets: [0.05, 0.1, 0.3, 0.5, 1, 2, 5],
  labelNames: ["method", "route", "status"],
});

export const httpRequestsTotal = new client.Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status"],
});

export const activeWsConnections = new client.Gauge({
  name: "active_websocket_connections",
  help: "Active websocket connections",
});

export const messageSentTotal = new client.Counter({
  name: "message_sent_total",
  help: "Total messages sent",
});

// Auth / security metrics
export const authLoginFailuresTotal = new client.Counter({
  name: "auth_login_failures_total",
  help: "Total failed login attempts (after validation)",
  labelNames: ["reason"],
});

export const authBruteForceLockedTotal = new client.Counter({
  name: "auth_bruteforce_locked_total",
  help: "Total logins blocked due to brute force protection",
});

export const refreshTokenReuseTotal = new client.Counter({
  name: "refresh_token_reuse_total",
  help: "Detected refresh token reuse incidents",
});

export const wsEventsTotal = new client.Counter({
  name: "ws_events_total",
  help: "Total websocket events processed",
  labelNames: ["event", "status"],
});

export const authSuccessTotal = new client.Counter({
  name: "auth_login_success_total",
  help: "Successful logins",
});

export const refreshRotationsTotal = new client.Counter({
  name: "refresh_token_rotations_total",
  help: "Total successful refresh rotations",
});

// Queue / background job metrics
export const jobProcessedTotal = new client.Counter({
  name: "job_processed_total",
  help: "Total background jobs processed",
  labelNames: ["queue", "name", "status"],
});

export const jobDurationSeconds = new client.Histogram({
  name: "job_duration_seconds",
  help: "Duration of background jobs in seconds",
  buckets: [0.05, 0.1, 0.3, 0.5, 1, 2, 5, 10],
  labelNames: ["queue", "name", "status"],
});

register.registerMetric(jobProcessedTotal);
register.registerMetric(jobDurationSeconds);

register.registerMetric(httpRequestDuration);
register.registerMetric(httpRequestsTotal);
register.registerMetric(activeWsConnections);
register.registerMetric(messageSentTotal);
register.registerMetric(authLoginFailuresTotal);
register.registerMetric(authBruteForceLockedTotal);
register.registerMetric(refreshTokenReuseTotal);
register.registerMetric(wsEventsTotal);
register.registerMetric(authSuccessTotal);
register.registerMetric(refreshRotationsTotal);
