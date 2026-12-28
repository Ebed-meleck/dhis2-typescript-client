import type { Dhis2Client } from "../client.js";
import type { JsonObject, JsonValue, ListAllOptions, QueryParams, RequestOptions } from "../types.js";

export abstract class Resource {
  protected readonly client: Dhis2Client;

  protected constructor(client: Dhis2Client) {
    this.client = client;
  }

  protected apiGet<TResponse = JsonObject>(path: string, params?: QueryParams): Promise<TResponse> {
    return this.client.get<TResponse>(path, { params });
  }

  protected apiPost<TResponse = JsonObject, TBody extends JsonValue = JsonObject>(
    path: string,
    body?: TBody,
    params?: QueryParams
  ): Promise<TResponse> {
    const options: RequestOptions<TBody> = body === undefined ? { params } : { body, params };
    return this.client.post<TResponse, TBody>(path, options);
  }

  protected apiPut<TResponse = JsonObject, TBody extends JsonValue = JsonObject>(
    path: string,
    body?: TBody,
    params?: QueryParams
  ): Promise<TResponse> {
    const options: RequestOptions<TBody> = body === undefined ? { params } : { body, params };
    return this.client.put<TResponse, TBody>(path, options);
  }

  protected apiPatch<TResponse = JsonObject, TBody extends JsonValue = JsonObject>(
    path: string,
    body: TBody,
    params?: QueryParams,
    headers?: Record<string, string>
  ): Promise<TResponse> {
    return this.client.patch<TResponse, TBody>(path, { body, params, headers });
  }

  protected apiDelete<TResponse = JsonObject>(path: string, params?: QueryParams): Promise<TResponse> {
    return this.client.delete<TResponse>(path, { params });
  }

  protected apiList<TItem extends JsonObject = JsonObject>(path: string, options: ListAllOptions = {}): AsyncIterable<TItem> {
    return this.client.listPaged<TItem>(path, options);
  }
}
