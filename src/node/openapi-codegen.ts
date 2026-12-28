import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createDhis2Client } from "../client.js";
import { Dhis2ValidationError } from "../errors.js";
import { isRecord } from "../guards.js";
import { authFromEnv } from "./env.js";
import type { AuthConfig, JsonObject } from "../types.js";

export interface OpenApiFilterOptions {
  readonly pathIncludes?: string | undefined;
  readonly tag?: string | undefined;
}

export interface GenerateOpenApiTypesOptions extends OpenApiFilterOptions {
  readonly baseUrl: string;
  readonly auth?: AuthConfig | undefined;
  readonly outputFile: string;
  readonly validateBasicAuthHttps?: boolean | undefined;
  readonly banner?: string | undefined;
}

export interface GenerateOpenApiTypesResult {
  readonly outputFile: string;
  readonly pathCount: number;
}

export async function generateOpenApiTypes(options: GenerateOpenApiTypesOptions): Promise<GenerateOpenApiTypesResult> {
  const client = createDhis2Client({
    baseUrl: options.baseUrl,
    ...(options.auth ? { auth: options.auth } : {}),
    validateBasicAuthHttps: options.validateBasicAuthHttps
  });
  const document = await client.openapi.fetch<JsonObject>();
  const filtered = filterOpenApiDocument(document, options);
  const source = renderOpenApiTypes(filtered, options.banner);
  await mkdir(dirname(options.outputFile), { recursive: true });
  await writeFile(options.outputFile, source, "utf8");
  return {
    outputFile: options.outputFile,
    pathCount: isRecord(filtered.paths) ? Object.keys(filtered.paths).length : 0
  };
}

export function filterOpenApiDocument(document: JsonObject, options: OpenApiFilterOptions = {}): JsonObject {
  const paths = isRecord(document.paths) ? document.paths : undefined;
  if (!paths || (!options.pathIncludes && !options.tag)) {
    return document;
  }
  const filteredPaths: Record<string, JsonObject> = {};
  for (const [path, pathItem] of Object.entries(paths)) {
    if (!isRecord(pathItem)) {
      continue;
    }
    if (options.pathIncludes && !path.includes(options.pathIncludes)) {
      continue;
    }
    if (options.tag && !pathHasTag(pathItem, options.tag)) {
      continue;
    }
    filteredPaths[path] = pathItem;
  }
  return {
    ...document,
    paths: filteredPaths
  };
}

export function renderOpenApiTypes(document: JsonObject, banner = "Generated from DHIS2 /api/openapi.json."): string {
  return [
    `// ${banner}`,
    "/* eslint-disable */",
    `export const openApiDocument = ${JSON.stringify(document, null, 2)} as const;`,
    "",
    "export type OpenApiDocument = typeof openApiDocument;",
    "export type OpenApiPath = keyof OpenApiDocument[\"paths\"];",
    ""
  ].join("\n");
}

function pathHasTag(pathItem: Record<string, unknown>, tag: string): boolean {
  for (const operation of Object.values(pathItem)) {
    if (!isRecord(operation)) {
      continue;
    }
    if (Array.isArray(operation.tags) && operation.tags.some((item) => item === tag)) {
      return true;
    }
  }
  return false;
}

export function authFromCliEnv(env: NodeJS.ProcessEnv): AuthConfig {
  return authFromEnv(env);
}

export function requireOption(value: string | undefined, name: string): string {
  if (!value) {
    throw new Dhis2ValidationError(`${name} is required.`);
  }
  return value;
}
