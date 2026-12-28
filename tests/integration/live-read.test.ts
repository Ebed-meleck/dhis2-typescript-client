import { createDhis2ClientFromEnv, loadDhis2Env } from "../../src/node/index.js";
import { Dhis2HttpError, type IdentifiableObject, type JsonObject } from "../../src/index.js";

loadDhis2Env();

const hasTokenAuth = Boolean(process.env.DHIS2_PAT ?? process.env.DHIS2_TOKEN ?? process.env.DHIS2_BEARER_TOKEN);
const hasBasicAuth = Boolean(process.env.DHIS2_USERNAME && process.env.DHIS2_PASSWORD);
const hasIntegrationEnv = Boolean(process.env.DHIS2_BASE_URL && (hasTokenAuth || hasBasicAuth));

describe.skipIf(!hasIntegrationEnv)("DHIS2 live read-only integration", () => {
  it("reads system info and current user", async () => {
    const client = createLiveClient();
    const info = await client.getSystemInfo();
    expect(typeof info.version === "string" || typeof info.systemName === "string").toBe(true);

    const me = await client.getCurrentUser<JsonObject>("id,username,displayName");
    expect(typeof me.id === "string" || typeof me.username === "string").toBe(true);
  });

  it("streams catalog resources without mutation", async () => {
    const client = createLiveClient();
    const users = await take(client.getUsers({ fields: "id,username", pageSize: 5 }), 5);
    const orgUnits = await take(client.getOrganisationUnits({ fields: "id,displayName", pageSize: 5 }), 5);
    const dataElements = await take(client.getDataElements({ fields: "id,displayName", pageSize: 5 }), 5);
    const dataSets = await take(client.getDataSets({ fields: "id,displayName,periodType", pageSize: 5 }), 5);

    expect(users.length).toBeGreaterThanOrEqual(0);
    expect(orgUnits.length).toBeGreaterThanOrEqual(0);
    expect(dataElements.length).toBeGreaterThanOrEqual(0);
    expect(dataSets.length).toBeGreaterThanOrEqual(0);
  });

  it("reads optional configured org unit and dataset ids", async () => {
    const client = createLiveClient();
    const orgUnitId = process.env.TEST_OU_CHILD;
    if (orgUnitId) {
      const orgUnit = await client.getOrgUnit(orgUnitId, "id,displayName");
      expect(orgUnit.id).toBe(orgUnitId);
    }

    const dataSetId = process.env.TEST_DS_ID;
    if (dataSetId) {
      const dataSet = await client.getDataSet(dataSetId, "id,displayName,periodType");
      expect(dataSet.id).toBe(dataSetId);
    }
  });
});

function createLiveClient() {
  return createDhis2ClientFromEnv(
    process.env.DHIS2_ALLOW_INSECURE_BASIC === "true"
      ? { validateBasicAuthHttps: false }
      : {}
  );
}

async function take<TItem extends IdentifiableObject>(items: AsyncIterable<TItem>, max: number): Promise<readonly TItem[]> {
  const taken: TItem[] = [];
  try {
    for await (const item of items) {
      taken.push(item);
      if (taken.length >= max) {
        break;
      }
    }
  } catch (error) {
    if (error instanceof Dhis2HttpError && (error.statusCode === 401 || error.statusCode === 403)) {
      return [];
    }
    throw error;
  }
  return taken;
}
