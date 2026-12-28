import { pathSegment } from "../params.js";
import type { Dhis2Client } from "../client.js";
import type { IdScheme, ImportMode, ImportStrategy, JsonObject, QueryParams } from "../types.js";
import { Resource } from "./resource.js";

export interface MetadataImportParams extends Readonly<Record<string, string | boolean | number | undefined>> {
  readonly importMode?: ImportMode;
  readonly importStrategy?: ImportStrategy;
  readonly idScheme?: IdScheme;
  readonly dataElementIdScheme?: IdScheme;
  readonly orgUnitIdScheme?: IdScheme;
  readonly skipSharing?: boolean;
  readonly atomicMode?: "ALL" | "NONE";
  readonly flushMode?: "AUTO" | "OBJECT";
  readonly preheatMode?: "REFERENCE" | "ALL" | "NONE";
}

export class MetadataResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public list<TItem extends JsonObject = JsonObject>(resource: string, params?: QueryParams): AsyncIterable<TItem> {
    return this.client.listPaged<TItem>(`/api/${resource}`, {
      params,
      itemKey: resource
    });
  }

  public get<TItem extends JsonObject = JsonObject>(resource: string, uid: string, params?: QueryParams): Promise<TItem> {
    return super.apiGet<TItem>(`/api/${resource}/${pathSegment(uid)}`, params);
  }

  public create<TResponse = JsonObject>(resource: string, payload: JsonObject, params?: QueryParams): Promise<TResponse> {
    return super.apiPost<TResponse>(`/api/${resource}`, payload, params);
  }

  public update<TResponse = JsonObject>(resource: string, uid: string, payload: JsonObject, params?: QueryParams): Promise<TResponse> {
    return super.apiPut<TResponse>(`/api/${resource}/${pathSegment(uid)}`, payload, params);
  }

  public remove<TResponse = JsonObject>(resource: string, uid: string, params?: QueryParams): Promise<TResponse> {
    return super.apiDelete<TResponse>(`/api/${resource}/${pathSegment(uid)}`, params);
  }

  public export<TResponse = JsonObject>(params?: QueryParams): Promise<TResponse> {
    return super.apiGet<TResponse>("/api/metadata", params);
  }

  public import<TResponse = JsonObject>(payload: JsonObject, params: MetadataImportParams = {}): Promise<TResponse> {
    return super.apiPost<TResponse>("/api/metadata", payload, params);
  }

  public validate<TResponse = JsonObject>(payload: JsonObject, params: Omit<MetadataImportParams, "importMode"> = {}): Promise<TResponse> {
    return this.import<TResponse>(payload, { ...params, importMode: "VALIDATE" });
  }

  public schemas<TResponse = JsonObject>(params?: QueryParams): Promise<TResponse> {
    return super.apiGet<TResponse>("/api/schemas", params);
  }

  public schema<TResponse = JsonObject>(resource: string, params?: QueryParams): Promise<TResponse> {
    return super.apiGet<TResponse>(`/api/schemas/${resource}`, params);
  }

  public gist<TResponse = JsonObject>(resource: string, params?: QueryParams): Promise<TResponse> {
    return super.apiGet<TResponse>(`/api/${resource}/gist`, params);
  }

  public dependencyExport<TResponse = JsonObject>(resource: string, uid: string, params?: QueryParams): Promise<TResponse> {
    return super.apiGet<TResponse>(`/api/${resource}/${pathSegment(uid)}/metadata.json`, params);
  }
}
