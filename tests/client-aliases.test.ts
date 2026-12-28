import { createDhis2Client, type JsonObject } from "../src/index.js";
import { createMockFetch, jsonResponse } from "./helpers.js";

describe("Dhis2Client compatibility aliases", () => {
  it("delegates Python-parity facade methods to resource endpoints", async () => {
    const mock = createMockFetch((call, index) => {
      const url = new URL(call.url);
      if (index === 0) {
        expect(url.pathname).toBe("/api/users/U1");
        expect(url.searchParams.get("fields")).toBe("id,username");
        return jsonResponse({ id: "U1", username: "alice" });
      }
      if (index === 1) {
        expect(url.pathname).toBe("/api/dataValues");
        expect(url.searchParams.get("de")).toBe("DE1");
        expect(url.searchParams.get("pe")).toBe("202501");
        expect(url.searchParams.get("ou")).toBe("OU1");
        expect(url.searchParams.get("co")).toBe("CO1");
        return jsonResponse({ value: "7" });
      }
      if (index === 2) {
        expect(url.pathname).toBe("/api/dataValues");
        expect(Object.fromEntries(url.searchParams)).toEqual({ de: "DE1", pe: "202501", ou: "OU1", co: "CO1", value: "8" });
        return jsonResponse({ status: "OK" });
      }
      if (index === 3) {
        expect(url.pathname).toBe("/api/analytics");
        expect(url.searchParams.getAll("dimension")).toEqual(["dx:DE1", "pe:202501", "ou:OU1"]);
        return jsonResponse({ headers: [], rows: [] });
      }
      throw new Error(`Unexpected request ${index}: ${call.url}`);
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await expect(client.getUser("U1", "id,username")).resolves.toEqual({ id: "U1", username: "alice" });
    await expect(client.getDataValue("DE1", "202501", "OU1", { co: "CO1" })).resolves.toEqual({ value: "7" });
    await expect(client.setDataValue("DE1", "202501", "OU1", 8, { co: "CO1" })).resolves.toEqual({ status: "OK" });
    await expect(client.getAnalyticsData({ dx: "DE1", pe: "202501", ou: "OU1" })).resolves.toEqual({ headers: [], rows: [] });
  });

  it("streams list aliases with typed items", async () => {
    const mock = createMockFetch((call) => {
      const url = new URL(call.url);
      expect(url.pathname).toBe("/api/dataElements");
      expect(url.searchParams.get("fields")).toBe("id,displayName");
      return jsonResponse({
        pager: { page: 1, pageCount: 1 },
        dataElements: [{ id: "DE1", displayName: "Cases" }]
      });
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    const items: JsonObject[] = [];
    for await (const item of client.getDataElements({ fields: "id,displayName" })) {
      items.push(item);
    }

    expect(items).toEqual([{ id: "DE1", displayName: "Cases" }]);
  });

  it("keeps enriched metadata and tracker aliases validate-first", async () => {
    const mock = createMockFetch((call, index) => {
      const url = new URL(call.url);
      if (index === 0) {
        expect(url.pathname).toBe("/api/metadata");
        expect(url.searchParams.get("importMode")).toBe("VALIDATE");
        expect(url.searchParams.get("importStrategy")).toBe("CREATE_AND_UPDATE");
        return jsonResponse({ status: "OK" });
      }
      if (index === 1) {
        expect(url.pathname).toBe("/api/tracker");
        expect(url.searchParams.get("importMode")).toBe("VALIDATE");
        expect(url.searchParams.get("async")).toBe("false");
        return jsonResponse({ status: "OK" });
      }
      throw new Error(`Unexpected request ${index}: ${call.url}`);
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await expect(client.validateMetadata({ dataElements: [] }, { importStrategy: "CREATE_AND_UPDATE" })).resolves.toEqual({ status: "OK" });
    await expect(client.validateTracker({ events: [] }, { async: false })).resolves.toEqual({ status: "OK" });
  });
});
