import { createDhis2Client } from "dhis2-typescript-client";

const client = createDhis2Client({
  baseUrl: import.meta.env.VITE_DHIS2_BASE_URL,
  auth: { type: "none" },
  credentials: "include"
});

const root = document.querySelector<HTMLDivElement>("#app");
if (root) {
  const info = await client.system.info();
  root.textContent = `DHIS2 ${info.version ?? "unknown"}`;
}
