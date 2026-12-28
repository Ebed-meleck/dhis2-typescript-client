import {
  Dhis2ValidationError,
  assertDhis2Uid,
  createDhis2Client,
  isDhis2Uid
} from "../src/index.js";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { authFromEnv, configFromEnv, loadDhis2Env } from "../src/node/env.js";
import { withDhis2FileLogging } from "../src/node/logging.js";
import { createMockFetch, jsonResponse } from "./helpers.js";

describe("production helpers", () => {
  it("emits request, response and retry hooks", async () => {
    const requests: number[] = [];
    const responseStatuses: number[] = [];
    const retryAttempts: number[] = [];
    const mock = createMockFetch((_call, index) => (index === 0 ? jsonResponse({ status: "TEMPORARY" }, 503) : jsonResponse({ ok: true })));

    const client = createDhis2Client({
      baseUrl: "https://example.org",
      fetch: mock.fetch,
      retryDelayMs: 1,
      hooks: {
        onRequest: (context) => {
          requests.push(context.attempt);
        },
        onResponse: (context) => {
          responseStatuses.push(context.status);
        },
        onRetry: (context) => {
          retryAttempts.push(context.nextAttempt);
        }
      }
    });

    await client.get("/api/system/info");

    expect(requests).toEqual([1, 2]);
    expect(responseStatuses).toEqual([503, 200]);
    expect(retryAttempts).toEqual([2]);
  });

  it("returns a non-throwing connection status", async () => {
    const mock = createMockFetch(() => jsonResponse({ version: "2.42", calendar: "iso8601" }));
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    const status = await client.checkConnection();

    expect(status.ok).toBe(true);
    expect(status.version).toBe("2.42");
    expect(status.calendar).toBe("iso8601");
    expect(status.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("builds Node config from env with PAT precedence", () => {
    const config = configFromEnv({
      env: {
        DHIS2_BASE_URL: "https://example.org",
        DHIS2_PAT: "pat-token",
        DHIS2_USERNAME: "admin",
        DHIS2_PASSWORD: "district",
        DHIS2_DEFAULT_PAGE_SIZE: "250",
        DHIS2_RETRIES: "1"
      }
    });

    expect(config.baseUrl).toBe("https://example.org");
    expect(config.auth).toEqual({ type: "pat", token: "pat-token" });
    expect(config.defaultPageSize).toBe(250);
    expect(config.retries).toBe(1);
  });

  it("supports prefixed env names", () => {
    expect(
      authFromEnv({
        MY_DHIS2_BEARER_TOKEN: "bearer-token"
      }, "MY_DHIS2")
    ).toEqual({ type: "bearer", token: "bearer-token" });
  });

  it("loads dotenv-style files without overriding existing env by default", () => {
    const dir = mkdtempSync(join(tmpdir(), "dhis2-ts-client-"));
    const envPath = join(dir, ".env");
    const env: Record<string, string | undefined> = {
      DHIS2_PAT: "existing"
    };
    writeFileSync(envPath, "DHIS2_BASE_URL=https://example.org\nDHIS2_PAT=from-file\nQUOTED='value with spaces'\n", "utf8");

    const result = loadDhis2Env({ path: envPath, env });

    expect(result.loaded).toBe(true);
    expect(result.path).toBe(envPath);
    expect(result.keys).toEqual(["DHIS2_BASE_URL", "QUOTED"]);
    expect(env).toEqual({
      DHIS2_BASE_URL: "https://example.org",
      DHIS2_PAT: "existing",
      QUOTED: "value with spaces"
    });
  });

  it("supports Node file logging like the Python client", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dhis2-ts-client-"));
    const logPath = join(dir, "dhis2.log");
    const client = createDhis2Client(withDhis2FileLogging(
      {
        baseUrl: "https://example.org",
        fetch: createMockFetch(() => jsonResponse({ ok: true })).fetch
      },
      logPath,
      {
        level: "INFO",
        format: "text",
        now: () => new Date("2025-01-01T00:00:00.000Z")
      }
    ));

    await client.get("/api/system/info");

    expect(readFileSync(logPath, "utf8")).toContain("Request GET /api/system/info");
  });

  it("validates DHIS2 UIDs", () => {
    expect(isDhis2Uid("DiszpKrYNg8")).toBe(true);
    expect(isDhis2Uid("123zpKrYNg8")).toBe(false);
    expect(() => {
      assertDhis2Uid("bad");
    }).toThrow(Dhis2ValidationError);
  });
});
