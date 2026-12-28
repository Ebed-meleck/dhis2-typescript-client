import { Dhis2ValidationError } from "./errors.js";
import type { QueryParamValue, QueryParams, ScalarQueryParam } from "./types.js";

export function serializeQueryParams(params?: QueryParams): URLSearchParams {
  const search = new URLSearchParams();
  if (!params) {
    return search;
  }
  if (params instanceof URLSearchParams) {
    params.forEach((value, key) => {
      search.append(key, value);
    });
    return search;
  }
  if (isQueryParamEntries(params)) {
    for (const [key, value] of params) {
      appendParam(search, key, value);
    }
    return search;
  }
  const recordParams = params as Readonly<Record<string, QueryParamValue>>;
  for (const [key, value] of Object.entries(recordParams)) {
    appendParam(search, key, value);
  }
  return search;
}

export function buildUrl(baseUrl: string, path: string, params?: QueryParams): string {
  const url = new URL(resolvePath(baseUrl, path));
  const query = serializeQueryParams(params);
  query.forEach((value, key) => {
    url.searchParams.append(key, value);
  });
  return url.toString();
}

export function resolvePath(baseUrl: string, path: string): string {
  const base = baseUrl.replace(/\/+$/u, "");
  if (/^https?:\/\//iu.test(path)) {
    // Requests carry credentials, so they must never leave the configured server.
    if (!new URL(path).href.startsWith(`${new URL(base).href.replace(/\/+$/u, "")}/`)) {
      throw new Dhis2ValidationError("Absolute URLs must belong to the configured baseUrl.");
    }
    return path;
  }
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
}

/** Encodes one path segment, such as a UID, so that it cannot change the target endpoint. */
export function pathSegment(value: string): string {
  if (value === "" || value === "." || value === "..") {
    throw new Dhis2ValidationError(`Invalid path segment: "${value}".`);
  }
  return encodeURIComponent(value);
}

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/u, "");
}

function appendParam(search: URLSearchParams, key: string, value: QueryParamValue): void {
  if (value === null || value === undefined || value === "") {
    return;
  }
  if (isScalarArray(value)) {
    for (const item of value) {
      search.append(key, scalarToString(item));
    }
    return;
  }
  search.append(key, scalarToString(value));
}

function isScalarArray(value: QueryParamValue): value is readonly ScalarQueryParam[] {
  return Array.isArray(value);
}

function isQueryParamEntries(params: QueryParams): params is readonly [string, QueryParamValue][] {
  return Array.isArray(params);
}

function scalarToString(value: ScalarQueryParam): string {
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value);
}
