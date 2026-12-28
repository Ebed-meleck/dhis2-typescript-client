import { createDhis2Client } from "dhis2-typescript-client";

const client = createDhis2Client({
  baseUrl: process.env.DHIS2_BASE_URL ?? "https://play.im.dhis2.org/dev",
  auth: process.env.DHIS2_PAT ? { type: "pat", token: process.env.DHIS2_PAT } : { type: "none" }
});

const info = await client.system.info();
console.log(`DHIS2 ${info.version ?? "unknown"}`);

for await (const dataElement of client.dataElements.list({ fields: "id,displayName", pageSize: 5 })) {
  console.log(dataElement.id, dataElement.displayName);
}
