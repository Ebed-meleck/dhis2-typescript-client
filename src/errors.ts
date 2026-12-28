import { getRecord, getRecordArray, getString, isRecord } from "./guards.js";

export interface Dhis2Conflict {
  readonly object?: string | undefined;
  readonly value?: string | undefined;
  readonly message?: string | undefined;
}

export interface Dhis2HttpErrorOptions {
  readonly statusCode: number;
  readonly method: string;
  readonly path: string;
  readonly payload: unknown;
}

export class Dhis2Error extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "Dhis2Error";
  }
}

export class Dhis2ValidationError extends Dhis2Error {
  public constructor(message: string) {
    super(message);
    this.name = "Dhis2ValidationError";
  }
}

export class Dhis2TimeoutError extends Dhis2Error {
  public readonly method: string;
  public readonly path: string;

  public constructor(method: string, path: string, timeoutMs: number) {
    super(`DHIS2 request timed out after ${timeoutMs}ms: ${method} ${path}`);
    this.name = "Dhis2TimeoutError";
    this.method = method;
    this.path = path;
  }
}

export class Dhis2HttpError extends Dhis2Error {
  public readonly statusCode: number;
  public readonly method: string;
  public readonly path: string;
  public readonly payload: unknown;
  public readonly conflicts: readonly Dhis2Conflict[];

  public constructor(options: Dhis2HttpErrorOptions) {
    const conflicts = extractConflicts(options.payload);
    super(formatHttpError(options.statusCode, options.method, options.path, options.payload, conflicts));
    this.name = "Dhis2HttpError";
    this.statusCode = options.statusCode;
    this.method = options.method;
    this.path = options.path;
    this.payload = options.payload;
    this.conflicts = conflicts;
  }
}

export function extractConflicts(payload: unknown): readonly Dhis2Conflict[] {
  if (!isRecord(payload)) {
    return [];
  }
  const response = getRecord(payload, "response");
  const conflicts = response ? getRecordArray(response, "conflicts") : getRecordArray(payload, "conflicts");
  return conflicts.map((conflict) => ({
    object: getString(conflict, "object"),
    value: getString(conflict, "value"),
    message: getString(conflict, "message")
  }));
}

export function formatHttpError(
  statusCode: number,
  method: string,
  path: string,
  payload: unknown,
  conflicts: readonly Dhis2Conflict[] = extractConflicts(payload)
): string {
  const status = extractStatus(payload);
  if (conflicts.length > 0) {
    const details = conflicts
      .map((conflict) => `${conflict.object ?? "object"}: ${conflict.value ?? conflict.message ?? "unknown conflict"}`)
      .join("; ");
    return `${status}: ${details}`;
  }
  const message = extractMessage(payload);
  if (message) {
    return `${status}: ${message}`;
  }
  return `HTTP ${statusCode} on ${method} ${path}`;
}

export function redactSecret(value: string): string {
  if (value.length <= 8) {
    return "<redacted>";
  }
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function extractStatus(payload: unknown): string {
  if (!isRecord(payload)) {
    return "UNKNOWN";
  }
  const response = getRecord(payload, "response");
  return (
    (response ? getString(response, "status") : undefined) ??
    getString(payload, "status") ??
    getString(payload, "httpStatus") ??
    "UNKNOWN"
  );
}

function extractMessage(payload: unknown): string | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }
  const response = getRecord(payload, "response");
  return getString(payload, "message") ?? getString(payload, "responseType") ?? (response ? getString(response, "message") : undefined);
}
