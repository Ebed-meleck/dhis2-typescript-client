import { pathSegment } from "../params.js";
import type { Dhis2Client } from "../client.js";
import type { IdentifiableObject, JsonObject, QueryParams } from "../types.js";
import { Resource } from "./resource.js";

export class DataSetsResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public list<TDataSet extends IdentifiableObject = IdentifiableObject>(params?: QueryParams): AsyncIterable<TDataSet> {
    return super.apiList<TDataSet>("/api/dataSets", { params, itemKey: "dataSets" });
  }

  public get<TDataSet extends JsonObject = JsonObject>(uid: string, fields?: string): Promise<TDataSet> {
    return super.apiGet<TDataSet>(`/api/dataSets/${pathSegment(uid)}`, fields ? { fields } : undefined);
  }

  public create<TResponse = JsonObject>(payload: JsonObject): Promise<TResponse> {
    return super.apiPost<TResponse>("/api/dataSets", payload);
  }

  public update<TResponse = JsonObject>(uid: string, payload: JsonObject): Promise<TResponse> {
    return super.apiPut<TResponse>(`/api/dataSets/${pathSegment(uid)}`, payload);
  }

  public remove<TResponse = JsonObject>(uid: string): Promise<TResponse> {
    return super.apiDelete<TResponse>(`/api/dataSets/${pathSegment(uid)}`);
  }
}
