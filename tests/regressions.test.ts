import { META_READ, META_WRITE, NO_ACCESS, createDhis2Client, type JsonObject } from "../src/index.js";
import { filterOpenApiDocument, renderOpenApiTypes } from "../src/node/index.js";
import ts from "typescript";
import { createMockFetch, jsonResponse, type MockFetchHandler } from "./helpers.js";

function setup(handler: MockFetchHandler, defaultPageSize = 2) {
  const mock = createMockFetch(handler);
  const client = createDhis2Client({
    baseUrl: "https://example.org/dhis",
    auth: { type: "pat", token: "secret" },
    fetch: mock.fetch,
    defaultPageSize,
    retryDelayMs: 1
  });
  return { client, mock };
}

function pageOf(url: string): number {
  return Number(new URL(url).searchParams.get("page"));
}

async function collect(items: AsyncIterable<JsonObject>): Promise<readonly unknown[]> {
  const ids: unknown[] = [];
  for await (const item of items) {
    ids.push(item.event);
  }
  return ids;
}

const EVENT_PAGES = [[{ event: "e1" }, { event: "e2" }], [{ event: "e3" }]];

describe("tracker paging", () => {
  it("stops when the pager has no pageCount", async () => {
    const { client, mock } = setup((call) => {
      const page = pageOf(call.url);
      return jsonResponse({ pager: { page, pageSize: 2 }, events: EVENT_PAGES[page - 1] ?? [] });
    });

    expect(await collect(client.tracker.getEvents())).toEqual(["e1", "e2", "e3"]);
    expect(mock.calls).toHaveLength(2);
  });

  it("follows the top-level paging fields of DHIS2 2.40", async () => {
    const { client } = setup((call) => {
      const page = pageOf(call.url);
      return jsonResponse({ page, pageSize: 2, events: EVENT_PAGES[page - 1] ?? [] });
    });

    expect(await collect(client.tracker.getEvents())).toEqual(["e1", "e2", "e3"]);
  });

  it("stops on an empty page after a full last page", async () => {
    const { client, mock } = setup((call) => {
      const page = pageOf(call.url);
      return jsonResponse({ pager: { page, pageSize: 2 }, events: page === 1 ? [{ event: "e1" }, { event: "e2" }] : [] });
    });

    expect(await collect(client.tracker.getEvents())).toEqual(["e1", "e2"]);
    expect(mock.calls).toHaveLength(2);
  });

  it("uses a page parameter as the first page instead of repeating it", async () => {
    const { client, mock } = setup((call) => jsonResponse({ pager: { page: pageOf(call.url), pageCount: 3 }, events: [{ event: call.url }] }));

    await collect(client.tracker.getEvents({ page: 2 }));

    expect(mock.calls.map((call) => pageOf(call.url))).toEqual([2, 3]);
  });
});

describe("request safety", () => {
  it.each(["https://evil.example/api/me", "https://example.org.evil.example/dhis/api/me", "https://example.org/other/api/me", "https://example.org/dhis/../other"])(
    "never sends credentials to %s",
    async (url) => {
      const { client, mock } = setup(() => jsonResponse({}));

      await expect(client.get(url)).rejects.toThrow("configured baseUrl");
      expect(mock.calls).toHaveLength(0);
    }
  );

  it("accepts absolute URLs of the configured server", async () => {
    const { client, mock } = setup(() => jsonResponse({}));

    await client.get("https://example.org/dhis/api/me");

    expect(mock.calls[0]?.url).toBe("https://example.org/dhis/api/me");
  });

  it("does not let an identifier change the endpoint", async () => {
    const { client, mock } = setup(() => jsonResponse({}));

    await client.organisationUnits.remove("../users/abc?x=1");
    expect(mock.calls[0]?.url).toBe("https://example.org/dhis/api/organisationUnits/..%2Fusers%2Fabc%3Fx%3D1");
    expect(() => client.organisationUnits.remove("..")).toThrow("Invalid path segment");
  });

  it("does not retry a request cancelled by the caller", async () => {
    const controller = new AbortController();
    const { client, mock } = setup(() => {
      controller.abort(new Error("cancelled"));
      throw new Error("cancelled");
    });

    await expect(client.get("/api/me", { signal: controller.signal })).rejects.toThrow("cancelled");
    expect(mock.calls).toHaveLength(1);
  });
});

describe("writes", () => {
  it("deletes tracker objects with an import", async () => {
    const { client, mock } = setup(() => jsonResponse({ status: "OK" }));

    await client.tracker.delete("trackedEntities", "te1", { async: false });

    const call = mock.calls[0];
    expect(call?.init?.method).toBe("POST");
    expect(call?.url).toBe("https://example.org/dhis/api/tracker?async=false&importStrategy=DELETE");
    expect(JSON.parse(call?.body ?? "")).toEqual({ trackedEntities: [{ trackedEntity: "te1" }] });
  });

  it("keeps the attribute option combo when writing a data value", async () => {
    const { client, mock } = setup(() => jsonResponse({ status: "OK" }));
    const key = { de: "de1", pe: "202401", ou: "ou1", ao: "ao1" };

    await client.dataValues.set(key, 7);
    await client.dataValues.remove(key);

    expect(mock.calls.map((call) => new URL(call.url).pathname)).toEqual(["/dhis/api/dataValueSets", "/dhis/api/dataValueSets"]);
    expect(JSON.parse(mock.calls[0]?.body ?? "")).toEqual({
      dataValues: [{ dataElement: "de1", period: "202401", orgUnit: "ou1", attributeOptionCombo: "ao1", value: "7" }]
    });
    expect(new URL(mock.calls[1]?.url ?? "").searchParams.get("importStrategy")).toBe("DELETE");
    expect(() => client.dataValues.get(key)).toThrow("attribute option combo");
  });
});

describe("sharing defaults", () => {
  it("does not give public access unless asked", async () => {
    const { client, mock } = setup(() => jsonResponse({ status: "OK" }));

    await client.sharing.set("dataElement", "de1");

    expect(JSON.parse(mock.calls[0]?.body ?? "")).toMatchObject({ object: { publicAccess: NO_ACCESS } });
  });

  it("keeps the current public access when granting data write", async () => {
    const { client, mock } = setup((call) =>
      jsonResponse(call.init?.method === "GET" ? { object: { publicAccess: META_READ } } : { status: "OK" })
    );

    await client.sharing.setDatasetDataWrite("ds1", { userIds: ["u1"] });

    expect(JSON.parse(mock.calls[1]?.body ?? "")).toMatchObject({ object: { publicAccess: META_READ } });
  });

  it("separates metadata read from metadata write", () => {
    expect(META_READ).toBe("r-------");
    expect(META_WRITE).toBe("rw------");
  });
});

describe("OpenAPI code generation", () => {
  const document: JsonObject = {
    paths: {
      "/api/tracker": { post: { tags: ["tracker"] } },
      "/api/me": { get: { tags: ["user"] } }
    }
  };

  it("generates valid TypeScript", () => {
    const { diagnostics } = ts.transpileModule(renderOpenApiTypes(document), { reportDiagnostics: true });

    expect(diagnostics).toEqual([]);
  });

  it("filters by path and tag", () => {
    expect(Object.keys(filterOpenApiDocument(document, { tag: "tracker" }).paths as JsonObject)).toEqual(["/api/tracker"]);
    expect(Object.keys(filterOpenApiDocument(document, { pathIncludes: "/me" }).paths as JsonObject)).toEqual(["/api/me"]);
  });
});
