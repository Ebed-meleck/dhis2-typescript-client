import { buildUrl, serializeQueryParams } from "../src/index.js";

describe("DHIS2 query params", () => {
  it("serializes booleans and repeated arrays in DHIS2 style", () => {
    const params = serializeQueryParams({
      paging: false,
      level: [2, 3],
      empty: "",
      missing: undefined
    });

    expect(params.get("paging")).toBe("false");
    expect(params.getAll("level")).toEqual(["2", "3"]);
    expect(params.has("empty")).toBe(false);
    expect(params.has("missing")).toBe(false);
  });

  it("builds absolute URLs from API paths", () => {
    expect(buildUrl("https://play.dhis2.org/dev/", "/api/dataElements", { fields: "id,name" })).toBe(
      "https://play.dhis2.org/dev/api/dataElements?fields=id%2Cname"
    );
  });
});
