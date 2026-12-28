import { createDhis2Client } from "../src/index.js";
import { createMockFetch, jsonResponse } from "./helpers.js";

describe("users org-unit scopes", () => {
  it("dedupes add operations and uses JSON Patch content type", async () => {
    const mock = createMockFetch((call) => {
      if (call.init?.method === "GET") {
        return jsonResponse({
          organisationUnits: [{ id: "A" }],
          dataViewOrganisationUnits: [],
          teiSearchOrganisationUnits: []
        });
      }
      expect(call.headers.get("Content-Type")).toBe("application/json-patch+json");
      expect(JSON.parse(call.body)).toEqual([
        { op: "add", path: "/organisationUnits/-", value: { id: "B" } },
        { op: "add", path: "/dataViewOrganisationUnits/-", value: { id: "V1" } }
      ]);
      return jsonResponse({ httpStatus: "OK" });
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await client.users.addOrgUnitScopes("U123", { capture: ["A", "B"], view: ["V1"] });
  });
});
