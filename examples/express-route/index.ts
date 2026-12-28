import express from "express";
import { createDhis2Client } from "dhis2-typescript-client";

const app = express();
const dhis2 = createDhis2Client({
  baseUrl: process.env.DHIS2_BASE_URL ?? "",
  auth: { type: "pat", token: process.env.DHIS2_PAT ?? "" }
});

app.get("/dhis2/system", async (_request, response, next) => {
  try {
    response.json(await dhis2.system.info());
  } catch (error) {
    next(error);
  }
});

app.listen(3000, () => {
  console.log("Listening on http://localhost:3000");
});
