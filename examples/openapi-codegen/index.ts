import { generateOpenApiTypes } from "dhis2-typescript-client/node";

await generateOpenApiTypes({
  baseUrl: process.env.DHIS2_BASE_URL ?? "https://play.im.dhis2.org/dev",
  auth: process.env.DHIS2_PAT ? { type: "pat", token: process.env.DHIS2_PAT } : { type: "none" },
  outputFile: "generated/dhis2-openapi.ts",
  pathIncludes: "/api/tracker"
});
