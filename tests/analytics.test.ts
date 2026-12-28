import { Dhis2ValidationError, buildAnalyticsQuery, createDhis2Client, nextPeriodId, periodStartEnd } from "../src/index.js";
import { createMockFetch, jsonResponse } from "./helpers.js";

describe("analytics", () => {
  it("builds repeated dimension params from dx/pe/ou", async () => {
    const mock = createMockFetch((call) => {
      const params = new URL(call.url).searchParams;
      expect(params.getAll("dimension")).toEqual(["dx:DE_A;DE_B", "pe:202501", "ou:OU_1"]);
      expect(params.get("tableLayout")).toBe("true");
      return jsonResponse({ headers: [], rows: [] });
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await client.analytics.aggregate({
      dx: ["DE_A", "DE_B"],
      pe: ["202501"],
      ou: ["OU_1"],
      tableLayout: true
    });
  });

  it("rejects mixed periods and date ranges", () => {
    expect(() =>
      buildAnalyticsQuery({
        dx: "DE",
        pe: "202501",
        startDate: "2025-01-01",
        endDate: "2025-01-31"
      })
    ).toThrow(Dhis2ValidationError);
  });

  it("calculates common DHIS2 period bounds", () => {
    expect(periodStartEnd("202502")).toEqual({ startDate: "2025-02-01", endDate: "2025-02-28" });
    expect(nextPeriodId("202512")).toBe("202601");
    expect(nextPeriodId("2025Q4")).toBe("2026Q1");
  });

  it("supports Python-style analytics table reads", async () => {
    const mock = createMockFetch((call) => {
      const url = new URL(call.url);
      expect(url.pathname).toBe("/api/analytics/events/query");
      expect(url.searchParams.get("program")).toBe("P1");
      return jsonResponse({ rows: [] });
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await expect(client.getAnalyticsTable("analytics/events/query", { program: "P1" })).resolves.toEqual({ rows: [] });
  });

  it("returns Python-compatible latest period empty shape", async () => {
    const mock = createMockFetch((call, index) => {
      if (index === 0) {
        return jsonResponse({ calendar: "iso8601" });
      }
      if (index === 1) {
        return jsonResponse({
          dataSetElements: [{ dataSet: { id: "DS1", name: "Monthly", periodType: "MONTHLY" } }]
        });
      }
      if (index === 2) {
        return jsonResponse({ organisationUnits: [] });
      }
      throw new Error(`Unexpected request ${index}: ${call.url}`);
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await expect(client.analyticsLatestPeriodForLevel("DE1", 2)).resolves.toEqual({
      meta: {
        dataElement: "DE1",
        level: 2,
        periodType: "MONTHLY",
        calendar: "iso8601",
        yearsChecked: 0,
        years_checked: 0
      },
      existing: null,
      next: null
    });
  });
});
