import type { Dhis2Client } from "../client.js";
import type { Dhis2ConnectionStatus, JsonObject, SystemInfo } from "../types.js";
import { Resource } from "./resource.js";

export class SystemResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public info(): Promise<SystemInfo> {
    return super.apiGet<SystemInfo>("/api/system/info");
  }

  public settings<TSettings extends JsonObject = JsonObject>(): Promise<TSettings> {
    return super.apiGet<TSettings>("/api/systemSettings");
  }

  public health(): Promise<Dhis2ConnectionStatus> {
    return this.client.checkConnection();
  }
}
