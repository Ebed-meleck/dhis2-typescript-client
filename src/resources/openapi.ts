import type { Dhis2Client } from "../client.js";
import type { JsonObject } from "../types.js";
import { Resource } from "./resource.js";

export class OpenApiResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public fetch<TOpenApi extends JsonObject = JsonObject>(): Promise<TOpenApi> {
    return super.apiGet<TOpenApi>("/api/openapi.json");
  }
}
