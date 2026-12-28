import { createDhis2Client, type Dhis2Client } from "../client.js";
import { Dhis2ValidationError } from "../errors.js";
import type { AuthConfig, Dhis2ClientConfig } from "../types.js";
import { existsSync, readFileSync } from "node:fs";

export type EnvSource = Readonly<Record<string, string | undefined>>;
export type MutableEnvSource = Record<string, string | undefined>;

export interface Dhis2EnvConfigOptions {
  readonly env?: EnvSource | undefined;
  readonly prefix?: string | undefined;
  readonly validateBasicAuthHttps?: boolean | undefined;
  readonly fetch?: typeof fetch | undefined;
}

export interface Dhis2LoadEnvOptions {
  readonly path?: string | undefined;
  readonly candidates?: readonly string[] | undefined;
  readonly env?: MutableEnvSource | undefined;
  readonly override?: boolean | undefined;
}

export interface Dhis2LoadEnvResult {
  readonly loaded: boolean;
  readonly path?: string | undefined;
  readonly keys: readonly string[];
}

export function configFromEnv(options: Dhis2EnvConfigOptions = {}): Dhis2ClientConfig {
  const env = options.env ?? process.env;
  const prefix = options.prefix ?? "DHIS2";
  const baseUrl = requireEnv(env, `${prefix}_BASE_URL`);
  const config: Dhis2ClientConfig = {
    baseUrl,
    auth: authFromEnv(env, prefix),
    validateBasicAuthHttps: options.validateBasicAuthHttps
  };

  const defaultPageSize = readPositiveInteger(env, `${prefix}_DEFAULT_PAGE_SIZE`);
  const timeoutMs = readPositiveInteger(env, `${prefix}_TIMEOUT_MS`);
  const retries = readNonNegativeInteger(env, `${prefix}_RETRIES`);
  const retryDelayMs = readNonNegativeInteger(env, `${prefix}_RETRY_DELAY_MS`);

  return {
    ...config,
    ...(options.fetch ? { fetch: options.fetch } : {}),
    ...(defaultPageSize !== undefined ? { defaultPageSize } : {}),
    ...(timeoutMs !== undefined ? { timeoutMs } : {}),
    ...(retries !== undefined ? { retries } : {}),
    ...(retryDelayMs !== undefined ? { retryDelayMs } : {})
  };
}

export function createDhis2ClientFromEnv(options: Dhis2EnvConfigOptions = {}): Dhis2Client {
  return createDhis2Client(configFromEnv(options));
}

export function loadDhis2Env(options: Dhis2LoadEnvOptions = {}): Dhis2LoadEnvResult {
  const env = options.env ?? process.env;
  const candidates = options.path ? [options.path] : options.candidates ?? ["tests/integration/.env", "tests/.env", ".env"];
  const path = candidates.find((candidate) => existsSync(candidate));
  if (!path) {
    return { loaded: false, keys: [] };
  }

  const keys: string[] = [];
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/u)) {
    const parsed = parseEnvLine(raw);
    if (!parsed) {
      continue;
    }
    if (env[parsed.key] !== undefined && options.override !== true) {
      continue;
    }
    env[parsed.key] = parsed.value;
    keys.push(parsed.key);
  }
  return { loaded: true, path, keys };
}

export function authFromEnv(env: EnvSource = process.env, prefix = "DHIS2"): AuthConfig {
  const pat = env[`${prefix}_PAT`] ?? env[`${prefix}_TOKEN`];
  if (pat) {
    return { type: "pat", token: pat };
  }

  const bearer = env[`${prefix}_BEARER_TOKEN`];
  if (bearer) {
    return { type: "bearer", token: bearer };
  }

  const username = env[`${prefix}_USERNAME`];
  const password = env[`${prefix}_PASSWORD`];
  if (username && password) {
    return { type: "basic", username, password };
  }

  return { type: "none" };
}

function requireEnv(env: EnvSource, key: string): string {
  const value = env[key];
  if (!value) {
    throw new Dhis2ValidationError(`${key} is required.`);
  }
  return value;
}

function readPositiveInteger(env: EnvSource, key: string): number | undefined {
  const value = readInteger(env, key);
  if (value !== undefined && value <= 0) {
    throw new Dhis2ValidationError(`${key} must be a positive integer.`);
  }
  return value;
}

function readNonNegativeInteger(env: EnvSource, key: string): number | undefined {
  const value = readInteger(env, key);
  if (value !== undefined && value < 0) {
    throw new Dhis2ValidationError(`${key} must be a non-negative integer.`);
  }
  return value;
}

function readInteger(env: EnvSource, key: string): number | undefined {
  const value = env[key];
  if (!value) {
    return undefined;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) {
    throw new Dhis2ValidationError(`${key} must be an integer.`);
  }
  return parsed;
}

function parseEnvLine(raw: string): { readonly key: string; readonly value: string } | undefined {
  const line = raw.trim();
  if (!line || line.startsWith("#") || !line.includes("=")) {
    return undefined;
  }
  const [keyPart, ...valueParts] = line.split("=");
  const key = keyPart?.trim();
  if (!key) {
    return undefined;
  }
  const value = valueParts.join("=").trim().replace(/^['"]|['"]$/gu, "");
  return { key, value };
}
