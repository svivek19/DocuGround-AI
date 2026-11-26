import { randomUUID } from "crypto";

export type LogLevel = "info" | "warn" | "error";

export interface LogContext {
  requestId?: string;
  userId?: string;
  workspaceId?: string;
  documentId?: string;
  jobId?: string;
  route?: string;
  method?: string;
  provider?: string;
  model?: string;
  [key: string]: unknown;
}

const SENSITIVE_KEY_PATTERN =
  /^(api[-_]?key|authorization|auth[-_]?token|access[-_]?token|refresh[-_]?token|token|secret|password|service[-_]?role[-_]?key|cookie|set[-_]?cookie|prompt|system[-_]?prompt|document[-_]?content|raw[-_]?text|file[-_]?content|chunk[-_]?text|embedding)$/i;

/**
 * Scrubs API keys, Bearer tokens, and query-string credentials from strings.
 */
export function redactString(input: string): string {
  return input
    .replace(/([?&](?:key|api_key|token|access_token)=)[^&\s"']+/gi, "$1[REDACTED]")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1[REDACTED]")
    .replace(/\b(AIza[0-9A-Za-z_-]{20,})\b/g, "[REDACTED_GEMINI_KEY]")
    .replace(/\b(sk_(?:live|test)_[0-9A-Za-z]{10,})\b/g, "[REDACTED_SECRET_KEY]");
}

/**
 * Recursively redacts sensitive fields and credential strings from log payloads.
 */
export function redactPayload(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (depth > 6) {
    return "[TRUNCATED]";
  }

  if (typeof value === "string") {
    return redactString(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message || ""),
    };
  }

  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => redactPayload(item, depth + 1));
  }

  if (typeof value === "object") {
    const sanitized: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        sanitized[key] = "[REDACTED]";
      } else {
        sanitized[key] = redactPayload(entry, depth + 1);
      }
    }
    return sanitized;
  }

  return String(value);
}

/**
 * Generates or propagates a correlation request ID from incoming HTTP headers.
 */
export function getOrCreateRequestId(headers?: Headers): string {
  const incoming = headers?.get("x-request-id")?.trim();
  if (incoming && incoming.length <= 128) {
    return incoming;
  }
  return randomUUID();
}

function emitLog(level: LogLevel, event: string, context: LogContext = {}): void {
  const sanitizedContext = redactPayload(context) as Record<string, unknown>;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: "docuground-api",
    event,
    ...sanitizedContext,
  };

  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export interface StructuredLogger {
  info: (event: string, meta?: LogContext) => void;
  warn: (event: string, meta?: LogContext) => void;
  error: (event: string, meta?: LogContext) => void;
  child: (boundContext: LogContext) => StructuredLogger;
}

export function createLogger(baseContext: LogContext = {}): StructuredLogger {
  return {
    info(event: string, meta: LogContext = {}) {
      emitLog("info", event, { ...baseContext, ...meta });
    },
    warn(event: string, meta: LogContext = {}) {
      emitLog("warn", event, { ...baseContext, ...meta });
    },
    error(event: string, meta: LogContext = {}) {
      emitLog("error", event, { ...baseContext, ...meta });
    },
    child(boundContext: LogContext) {
      return createLogger({ ...baseContext, ...boundContext });
    },
  };
}

export const logger = createLogger();

