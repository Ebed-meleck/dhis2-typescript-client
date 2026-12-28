import { pathSegment } from "../params.js";
import type { Dhis2Client } from "../client.js";
import type { IdentifiableObject, JsonObject, QueryParams } from "../types.js";
import { Resource } from "./resource.js";

export class DataElementsResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public list<TDataElement extends IdentifiableObject = IdentifiableObject>(
    params?: QueryParams,
  ): AsyncIterable<TDataElement> {
    return super.apiList<TDataElement>("/api/dataElements", {
      params,
      itemKey: "dataElements",
    });
  }

  public get<TDataElement extends JsonObject = JsonObject>(
    uid: string,
    fields?: string,
  ): Promise<TDataElement> {
    return super.apiGet<TDataElement>(
      `/api/dataElements/${pathSegment(uid)}`,
      fields ? { fields } : undefined,
    );
  }

  public create<TResponse = JsonObject>(
    payload: JsonObject,
  ): Promise<TResponse> {
    return super.apiPost<TResponse>("/api/dataElements", payload);
  }

  public update<TResponse = JsonObject>(
    uid: string,
    payload: JsonObject,
  ): Promise<TResponse> {
    return super.apiPut<TResponse>(`/api/dataElements/${pathSegment(uid)}`, payload);
  }

  public remove<TResponse = JsonObject>(uid: string): Promise<TResponse> {
    return super.apiDelete<TResponse>(`/api/dataElements/${pathSegment(uid)}`);
  }
}
