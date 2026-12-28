import type { Dhis2ClientConfig, Dhis2ClientHooks } from "./types.js";

export type Dhis2LogLevel = "DEBUG" | "INFO" | "WARNING" | "ERROR" | "SILENT" | "debug" | "info" | "warning" | "warn" | "error" | "silent";

export type Dhis2LogFormat = "json" | "text";

export type Dhis2LogDestination = "stdout" | "stderr";

export interface Dhis2LogEvent {
  readonly ts: string;
  readonly level: "DEBUG" | "INFO" | "WARNING" | "ERROR";
  readonly logger: string;
  readonly message: string;
  readonly method?: string | undefined;
  readonly path?: string | undefined;
  readonly status?: number | undefined;
  readonly durationMs?: number | undefined;
  readonly attempt?: number | undefined;
  readonly nextAttempt?: number | undefined;
  readonly delayMs?: number | undefined;
}

export type Dhis2LogWriter = (line: string, event: Dhis2LogEvent) => void | Promise<void>;

export interface Dhis2LoggingOptions {
  readonly level?: Dhis2LogLevel | undefined;
  readonly format?: Dhis2LogFormat | undefined;
  readonly destination?: Dhis2LogDestination | undefined;
  readonly loggerName?: string | undefined;
  readonly writer?: Dhis2LogWriter | undefined;
  readonly now?: (() => Date) | undefined;
}

const LEVEL_RANK = {
  DEBUG: 10,
  INFO: 20,
  WARNING: 30,
  ERROR: 40,
  SILENT: 100
} as const;

export function createDhis2LoggingHooks(options: Dhis2LoggingOptions = {}): Dhis2ClientHooks {
  const logger = createLogger(options);
  return {
    onRequest: (context) =>
      logger("INFO", `Request ${context.method} ${context.path}`, {
        method: context.method,
        path: context.path,
        attempt: context.attempt
      }),
    onResponse: (context) =>
      logger("DEBUG", `Response ${context.method} ${context.path} -> ${context.status}`, {
        method: context.method,
        path: context.path,
        status: context.status,
        durationMs: context.durationMs,
        attempt: context.attempt
      }),
    onRetry: (context) =>
      logger("WARNING", `Retrying ${context.method} ${context.path} after ${context.status}`, {
        method: context.method,
        path: context.path,
        status: context.status,
        durationMs: context.durationMs,
        attempt: context.attempt,
        nextAttempt: context.nextAttempt,
        delayMs: context.delayMs
      })
  };
}

export function withDhis2Logging(config: Dhis2ClientConfig, options: Dhis2LoggingOptions = {}): Dhis2ClientConfig {
  return {
    ...config,
    hooks: composeDhis2ClientHooks(config.hooks, createDhis2LoggingHooks(options))
  };
}

export function composeDhis2ClientHooks(...hooks: readonly (Dhis2ClientHooks | undefined)[]): Dhis2ClientHooks {
  return {
    onRequest: async (context) => {
      for (const hook of hooks) {
        await hook?.onRequest?.(context);
      }
    },
    onResponse: async (context) => {
      for (const hook of hooks) {
        await hook?.onResponse?.(context);
      }
    },
    onRetry: async (context) => {
      for (const hook of hooks) {
        await hook?.onRetry?.(context);
      }
    }
  };
}

function createLogger(options: Dhis2LoggingOptions): (level: Dhis2LogEvent["level"], message: string, fields: Partial<Dhis2LogEvent>) => Promise<void> {
  const threshold = levelRank(options.level ?? "WARNING");
  const loggerName = options.loggerName ?? "dhis2-typescript-client";
  const format = options.format ?? "json";
  const writer = options.writer ?? defaultWriter(options.destination ?? "stderr");
  const now = options.now ?? (() => new Date());
  return async (level, message, fields) => {
    if (LEVEL_RANK[level] < threshold) {
      return;
    }
    const event = compactEvent({
      ts: now().toISOString(),
      level,
      logger: loggerName,
      message,
      ...fields
    });
    await writer(formatEvent(event, format), event);
  };
}

function levelRank(level: Dhis2LogLevel): number {
  const normalized = level.toUpperCase() === "WARN" ? "WARNING" : level.toUpperCase();
  if (normalized === "DEBUG" || normalized === "INFO" || normalized === "WARNING" || normalized === "ERROR" || normalized === "SILENT") {
    return LEVEL_RANK[normalized];
  }
  return LEVEL_RANK.WARNING;
}

function formatEvent(event: Dhis2LogEvent, format: Dhis2LogFormat): string {
  if (format === "text") {
    const duration = event.durationMs === undefined ? "" : ` in ${event.durationMs.toFixed(1)}ms`;
    return `${event.ts} [${event.level}] ${event.logger}: ${event.message}${duration}`;
  }
  return JSON.stringify(event);
}

function defaultWriter(destination: Dhis2LogDestination): Dhis2LogWriter {
  return (line) => {
    if (destination === "stdout") {
      console.log(line);
      return;
    }
    console.error(line);
  };
}

function compactEvent(event: Dhis2LogEvent): Dhis2LogEvent {
  return Object.fromEntries(Object.entries(event).filter(([, value]) => value !== undefined)) as unknown as Dhis2LogEvent;
}
