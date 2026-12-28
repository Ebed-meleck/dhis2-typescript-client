import { createDhis2Client } from "../src/index.js";
import { createMockFetch, jsonResponse } from "./helpers.js";

describe("data values", () => {
  it("sends single data values as request parameters", async () => {
    const mock = createMockFetch((call) => {
      expect(call.init?.method).toBe("POST");
      expect(Object.fromEntries(new URL(call.url).searchParams)).toEqual({
        de: "de1",
        pe: "202401",
        ou: "ou1",
        co: "co1",
        value: "7"
      });
      return jsonResponse({ status: "OK" });
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await client.dataValues.set({ de: "de1", pe: "202401", ou: "ou1", co: "co1" }, 7);
  });

  it("passes data value set params through", async () => {
    const mock = createMockFetch((call) => {
      const params = new URL(call.url).searchParams;
      expect(params.get("dataSet")).toBe("ds1");
      expect(params.get("period")).toBe("202401");
      return jsonResponse({ dataValues: [] });
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await client.dataValues.getSet({ dataSet: "ds1", period: "202401", orgUnit: "ou1" });
  });
});
