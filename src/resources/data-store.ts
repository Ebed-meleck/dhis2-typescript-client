import { pathSegment } from "../params.js";
import type { Dhis2Client } from "../client.js";
import type { JsonObject, JsonValue, QueryParams } from "../types.js";
import { Resource } from "./resource.js";

export type DataStoreRoot = "dataStore" | "userDataStore";

export interface DataStoreSetOptions {
  readonly encrypt?: boolean;
}

export class DataStoreResource extends Resource {
  private readonly root: DataStoreRoot;

  public constructor(client: Dhis2Client, root: DataStoreRoot) {
    super(client);
    this.root = root;
  }

  public namespaces(): Promise<readonly string[]> {
    return super.apiGet<readonly string[]>(`/api/${this.root}`);
  }

  public keys(namespace: string): Promise<readonly string[]> {
    return super.apiGet<readonly string[]>(`/api/${this.root}/${pathSegment(namespace)}`);
  }

  public getValue<TValue extends JsonValue = JsonValue>(namespace: string, key: string): Promise<TValue> {
    return super.apiGet<TValue>(this.entryPath(namespace, key));
  }

  public getMetaData<TMetaData extends JsonObject = JsonObject>(namespace: string, key: string): Promise<TMetaData> {
    return super.apiGet<TMetaData>(`${this.entryPath(namespace, key)}/metaData`);
  }

  public create<TResponse = JsonObject>(
    namespace: string,
    key: string,
    value: JsonValue,
    options: DataStoreSetOptions = {}
  ): Promise<TResponse> {
    return super.apiPost<TResponse, JsonValue>(this.entryPath(namespace, key), value, options.encrypt === undefined ? undefined : { encrypt: options.encrypt });
  }

  public update<TResponse = JsonObject>(namespace: string, key: string, value: JsonValue): Promise<TResponse> {
    return super.apiPut<TResponse, JsonValue>(this.entryPath(namespace, key), value);
  }

  public set<TResponse = JsonObject>(
    namespace: string,
    key: string,
    value: JsonValue,
    options: DataStoreSetOptions & { readonly overwrite?: boolean } = {}
  ): Promise<TResponse> {
    return options.overwrite === false ? this.create<TResponse>(namespace, key, value, options) : this.update<TResponse>(namespace, key, value);
  }

  public remove<TResponse = JsonObject>(namespace: string, key: string): Promise<TResponse> {
    return super.apiDelete<TResponse>(this.entryPath(namespace, key));
  }

  public query<TItem extends JsonObject = JsonObject>(namespace: string, params?: QueryParams): Promise<readonly TItem[]> {
    return super.apiGet<readonly TItem[]>(`/api/${this.root}/${pathSegment(namespace)}`, params);
  }

  private entryPath(namespace: string, key: string): string {
    return `/api/${this.root}/${pathSegment(namespace)}/${pathSegment(key)}`;
  }
}
