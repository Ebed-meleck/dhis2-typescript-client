import { appendFileSync } from "node:fs";
import {
  composeDhis2ClientHooks,
  createDhis2LoggingHooks,
  type Dhis2LogWriter,
  type Dhis2LoggingOptions,
} from "../logging.js";
import type { Dhis2ClientConfig } from "../types.js";

export function createDhis2FileLogWriter(path: string): Dhis2LogWriter {
  return (line) => {
    appendFileSync(path, `${line}\n`, "utf8");
  };
}

export function withDhis2FileLogging(
  config: Dhis2ClientConfig,
  path: string,
  options: Omit<Dhis2LoggingOptions, "writer" | "destination"> = {},
): Dhis2ClientConfig {
  return {
    ...config,
    hooks: composeDhis2ClientHooks(
      config.hooks,
      createDhis2LoggingHooks({
        ...options,
        writer: createDhis2FileLogWriter(path),
      }),
    ),
  };
}
