#!/usr/bin/env node
import { Dhis2Error } from "./errors.js";
import { authFromCliEnv, generateOpenApiTypes, requireOption } from "./node/openapi-codegen.js";

interface CliOptions {
  readonly command?: string | undefined;
  readonly baseUrl?: string | undefined;
  readonly outputFile?: string | undefined;
  readonly pathIncludes?: string | undefined;
  readonly tag?: string | undefined;
}

async function main(argv: readonly string[]): Promise<void> {
  const options = parseArgs(argv);
  if (options.command !== "generate-openapi-types") {
    printUsage();
    process.exitCode = options.command ? 1 : 0;
    return;
  }
  const generateOptions = {
    baseUrl: requireOption(options.baseUrl ?? process.env.DHIS2_BASE_URL, "--base-url or DHIS2_BASE_URL"),
    outputFile: options.outputFile ?? "generated/dhis2-openapi.ts",
    auth: authFromCliEnv(process.env),
    validateBasicAuthHttps: process.env.DHIS2_ALLOW_INSECURE_BASIC !== "true",
    ...(options.pathIncludes ? { pathIncludes: options.pathIncludes } : {}),
    ...(options.tag ? { tag: options.tag } : {})
  };
  const result = await generateOpenApiTypes(generateOptions);
  console.log(`Generated ${result.outputFile} (${result.pathCount} paths).`);
}

function parseArgs(argv: readonly string[]): CliOptions {
  const [command, ...rest] = argv;
  const parsed: {
    command?: string | undefined;
    baseUrl?: string | undefined;
    outputFile?: string | undefined;
    pathIncludes?: string | undefined;
    tag?: string | undefined;
  } = {};
  if (command !== undefined) {
    parsed.command = command;
  }
  for (let index = 0; index < rest.length; index += 1) {
    const key = rest[index];
    const value = rest[index + 1];
    if (!key?.startsWith("--")) {
      continue;
    }
    if (value === undefined || value.startsWith("--")) {
      throw new Dhis2Error(`Missing value for ${key}.`);
    }
    index += 1;
    if (key === "--base-url") {
      parsed.baseUrl = value;
    } else if (key === "--out") {
      parsed.outputFile = value;
    } else if (key === "--path") {
      parsed.pathIncludes = value;
    } else if (key === "--tag") {
      parsed.tag = value;
    } else {
      throw new Dhis2Error(`Unknown option ${key}.`);
    }
  }
  return parsed;
}

function printUsage(): void {
  console.log(`Usage:
  dhis2-ts-client generate-openapi-types --base-url https://play.dhis2.org/dev --out generated/dhis2-openapi.ts

Auth environment:
  DHIS2_PAT, DHIS2_TOKEN, DHIS2_BEARER_TOKEN, or DHIS2_USERNAME + DHIS2_PASSWORD

Filters:
  --path /api/tracker
  --tag tracker`);
}

main(process.argv.slice(2)).catch((error: unknown) => {
  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error("Unknown CLI error.");
  }
  process.exitCode = 1;
});
