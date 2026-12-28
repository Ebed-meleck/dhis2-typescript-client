import { DATA_WRITE, NO_ACCESS, createDhis2Client } from "../src/index.js";
import { createMockFetch, jsonResponse } from "./helpers.js";

describe("sharing", () => {
  it("merges grants with current users and groups", async () => {
    const mock = createMockFetch((call) => {
      if (call.init?.method === "GET") {
        return jsonResponse({
          object: {
            publicAccess: "rw------",
            userAccesses: [{ id: "uOld", access: "rwr-----" }],
            userGroupAccesses: [{ id: "gOld", access: "rwr-----" }]
          }
        });
      }
      const body = JSON.parse(call.body);
      expect(body.object.publicAccess).toBe(NO_ACCESS);
      expect(body.object.userAccesses).toEqual([
        { id: "uOld", access: "rwr-----" },
        { id: "u1", access: DATA_WRITE }
      ]);
      expect(body.object.userGroupAccesses).toEqual([
        { id: "gOld", access: "rwr-----" },
        { id: "g1", access: DATA_WRITE }
      ]);
      return jsonResponse({ status: "OK" });
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    await client.sharing.grantAccess("dataElement", "de1", {
      userIds: ["u1"],
      userGroupIds: ["g1"],
      keepPublic: false
    });
  });
});
