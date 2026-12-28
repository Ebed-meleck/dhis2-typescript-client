import { createDhis2Client, createDhis2LoggingHooks, withDhis2Logging, type Dhis2LogEvent } from "../src/index.js";
import { createMockFetch, jsonResponse } from "./helpers.js";

describe("logging hooks", () => {
  it("emits text request logs with the Python-style message", async () => {
    const lines: string[] = [];
    const client = createDhis2Client(withDhis2Logging(
      {
        baseUrl: "https://example.org",
        fetch: createMockFetch(() => jsonResponse({ ok: true })).fetch
      },
      {
        level: "INFO",
        format: "text",
        destination: "stdout",
        now: () => new Date("2025-01-01T00:00:00.000Z"),
        writer: (line) => {
          lines.push(line);
        }
      }
    ));

    await client.get("/api/system/info", { params: { token: "secret-token" } });

    expect(lines).toEqual([
      "2025-01-01T00:00:00.000Z [INFO] dhis2-typescript-client: Request GET /api/system/info"
    ]);
  });

  it("emits structured json logs", async () => {
    const events: Dhis2LogEvent[] = [];
    const hooks = createDhis2LoggingHooks({
      level: "DEBUG",
      format: "json",
      now: () => new Date("2025-01-01T00:00:00.000Z"),
      writer: (_line, event) => {
        events.push(event);
      }
    });
    const client = createDhis2Client({
      baseUrl: "https://example.org",
      fetch: createMockFetch(() => jsonResponse({ ok: true })).fetch,
      hooks
    });

    await client.get("/api/system/info");

    expect(events).toEqual([
      {
        ts: "2025-01-01T00:00:00.000Z",
        level: "INFO",
        logger: "dhis2-typescript-client",
        message: "Request GET /api/system/info",
        method: "GET",
        path: "/api/system/info",
        attempt: 1
      },
      {
        ts: "2025-01-01T00:00:00.000Z",
        level: "DEBUG",
        logger: "dhis2-typescript-client",
        message: "Response GET /api/system/info -> 200",
        method: "GET",
        path: "/api/system/info",
        status: 200,
        durationMs: expect.any(Number) as number,
        attempt: 1
      }
    ]);
  });

  it("composes logging with existing hooks", async () => {
    const calls: string[] = [];
    const client = createDhis2Client(withDhis2Logging(
      {
        baseUrl: "https://example.org",
        fetch: createMockFetch(() => jsonResponse({ ok: true })).fetch,
        hooks: {
          onRequest: ({ path }) => {
            calls.push(`custom:${path}`);
          }
        }
      },
      {
        level: "INFO",
        writer: (_line, event) => {
          calls.push(`log:${event.message}`);
        }
      }
    ));

    await client.get("/api/system/info");

    expect(calls).toEqual(["custom:/api/system/info", "log:Request GET /api/system/info"]);
  });
});
