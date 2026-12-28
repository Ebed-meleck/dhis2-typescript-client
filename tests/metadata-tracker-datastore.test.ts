import { createDhis2Client } from "../src/index.js";
import { createMockFetch, jsonResponse } from "./helpers.js";

describe("metadata, tracker and datastore resources", () => {
  it("validates metadata with importMode=VALIDATE", async () => {
    const mock = createMockFetch((call) => {
      expect(new URL(call.url).searchParams.get("importMode")).toBe("VALIDATE");
      expect(JSON.parse(call.body)).toEqual({ dataElements: [] });
      return jsonResponse({ status: "OK" });
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await client.metadata.validate({ dataElements: [] });
  });

  it("imports tracker payloads with selected report mode", async () => {
    const mock = createMockFetch((call) => {
      const url = new URL(call.url);
      expect(url.pathname).toBe("/api/tracker");
      expect(url.searchParams.get("reportMode")).toBe("FULL");
      expect(JSON.parse(call.body)).toEqual({ events: [] });
      return jsonResponse({ status: "OK" });
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await client.tracker.import({ events: [] }, { reportMode: "FULL", async: false });
  });

  it("creates datastore values with encrypt=true", async () => {
    const mock = createMockFetch((call) => {
      const url = new URL(call.url);
      expect(url.pathname).toBe("/api/dataStore/my-app/settings");
      expect(url.searchParams.get("encrypt")).toBe("true");
      expect(JSON.parse(call.body)).toEqual({ theme: "dark" });
      return jsonResponse({ status: "OK" }, 201);
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await client.dataStore.create("my-app", "settings", { theme: "dark" }, { encrypt: true });
  });
});
