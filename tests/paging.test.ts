import { createDhis2Client } from "../src/index.js";
import { createMockFetch, jsonResponse } from "./helpers.js";

describe("paging helpers", () => {
  it("iterates page by page with AsyncIterable", async () => {
    const mock = createMockFetch((call) => {
      const url = new URL(call.url);
      const page = url.searchParams.get("page");
      if (page === "2") {
        return jsonResponse({
          pager: { page: 2, pageCount: 2, pageSize: 2 },
          dataElements: [{ id: "de3" }]
        });
      }
      return jsonResponse({
        pager: { page: 1, pageCount: 2, pageSize: 2 },
        dataElements: [{ id: "de1" }, { id: "de2" }]
      });
    });
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch, defaultPageSize: 2 });

    const ids: string[] = [];
    for await (const item of client.dataElements.list<{ readonly id: string }>({ fields: "id" })) {
      ids.push(item.id);
    }

    expect(ids).toEqual(["de1", "de2", "de3"]);
    expect(mock.calls.map((call) => new URL(call.url).searchParams.get("page"))).toEqual(["1", "2"]);
  });

  it("materializes fetchAll with a maxPages guard", async () => {
    const mock = createMockFetch(() =>
      jsonResponse({
        pager: { page: 1, pageCount: 10 },
        users: [{ id: "u1" }]
      })
    );
    const client = createDhis2Client({ baseUrl: "https://example.org", fetch: mock.fetch });

    const users = await client.fetchAll<{ readonly id: string }>("/api/users", { itemKey: "users", maxPages: 1 });

    expect(users).toEqual([{ id: "u1" }]);
    expect(mock.calls).toHaveLength(1);
  });
});
