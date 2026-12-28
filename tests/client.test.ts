import { Dhis2Client, Dhis2HttpError, Dhis2ValidationError, createDhis2Client } from "../src/index.js";
import { createMockFetch, jsonResponse } from "./helpers.js";

describe("Dhis2Client core", () => {
  it("adds ApiToken auth headers", async () => {
    const mock = createMockFetch(() => jsonResponse({ version: "42" }));
    const client = createDhis2Client({
      baseUrl: "https://example.org",
      auth: { type: "pat", token: "secret" },
      fetch: mock.fetch
    });

    await client.get("/api/system/info");

    expect(mock.calls[0]?.headers.get("Authorization")).toBe("ApiToken secret");
  });

  it("rejects Basic auth over non-HTTPS unless explicitly allowed", () => {
    expect(
      () =>
        new Dhis2Client({
          baseUrl: "http://localhost:8080",
          auth: { type: "basic", username: "admin", password: "district" },
          fetch: createMockFetch(() => jsonResponse({})).fetch
        })
    ).toThrow(Dhis2ValidationError);
  });

  it("retries GET server errors and returns the successful response", async () => {
    const mock = createMockFetch((_call, index) => (index === 0 ? jsonResponse({ message: "down" }, 503) : jsonResponse({ ok: true })));
    const client = createDhis2Client({
      baseUrl: "https://example.org",
      fetch: mock.fetch,
      retryDelayMs: 1
    });

    const response = await client.get<{ readonly ok: boolean }>("/api/system/info");

    expect(response.ok).toBe(true);
    expect(mock.calls).toHaveLength(2);
  });

  it("formats DHIS2 conflict errors clearly", async () => {
    const mock = createMockFetch(() =>
      jsonResponse(
        {
          httpStatus: "Conflict",
          response: {
            status: "ERROR",
            conflicts: [{ object: "dataElement", value: "Invalid UID" }]
          }
        },
        409
      )
    );
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await expect(client.post("/api/dataValueSets", { body: { dataValues: [] } })).rejects.toThrow(
      "ERROR: dataElement: Invalid UID"
    );
    await expect(client.post("/api/dataValueSets", { body: { dataValues: [] } })).rejects.toBeInstanceOf(Dhis2HttpError);
  });
});
