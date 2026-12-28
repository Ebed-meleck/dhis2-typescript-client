export type JsonPrimitive = string | number | boolean | null;

export type JsonValue = JsonPrimitive | JsonObject | JsonArray;

export interface JsonObject {
  readonly [key: string]: JsonValue | undefined;
}

export type JsonArray = readonly JsonValue[];

export interface HeaderMap {
  readonly [key: string]: string;
}

export type ScalarQueryParam = string | number | boolean | Date;

export type QueryParamValue =
  | ScalarQueryParam
  | null
  | undefined
  | readonly ScalarQueryParam[];

export type QueryParamEntry = readonly [key: string, value: QueryParamValue];

export type QueryParams =
  | Readonly<Record<string, QueryParamValue>>
  | readonly QueryParamEntry[]
  | URLSearchParams;

export interface Pager {
  readonly page: number;
  /** Missing from tracker responses unless totals are requested. */
  readonly pageCount?: number | undefined;
  readonly total?: number | undefined;
  readonly pageSize?: number | undefined;
  readonly nextPage?: string | undefined;
  readonly prevPage?: string | undefined;
}

export type PagedResponse<TItem> = Record<string, unknown> & {
  readonly pager?: Pager | undefined;
  readonly items?: readonly TItem[] | undefined;
  readonly [collectionKey: string]: unknown;
};

export interface PageResult<TItem extends JsonObject = JsonObject> {
  readonly items: readonly TItem[];
  readonly pager?: Pager | undefined;
  readonly raw: PagedResponse<TItem>;
  readonly itemKey?: string | undefined;
}

export type AuthConfig =
  | { readonly type: "none" }
  | { readonly type: "pat"; readonly token: string; readonly scheme?: "ApiToken" | "Bearer" }
  | { readonly type: "bearer"; readonly token: string }
  | { readonly type: "basic"; readonly username: string; readonly password: string };

export type HeaderFactory = () => HeaderMap | Promise<HeaderMap>;

export interface RetryConfig {
  readonly retries?: number | undefined;
  readonly retryDelayMs?: number | undefined;
  readonly retryStatusCodes?: readonly number[] | undefined;
}

export interface Dhis2RequestContext {
  readonly method: HttpMethod;
  readonly path: string;
  readonly url: string;
  readonly attempt: number;
}

export interface Dhis2ResponseContext extends Dhis2RequestContext {
  readonly status: number;
  readonly ok: boolean;
  readonly durationMs: number;
}

export interface Dhis2RetryContext extends Dhis2ResponseContext {
  readonly nextAttempt: number;
  readonly delayMs: number;
}

export interface Dhis2ClientHooks {
  readonly onRequest?: ((context: Dhis2RequestContext) => void | Promise<void>) | undefined;
  readonly onResponse?: ((context: Dhis2ResponseContext) => void | Promise<void>) | undefined;
  readonly onRetry?: ((context: Dhis2RetryContext) => void | Promise<void>) | undefined;
}

export interface Dhis2ClientConfig {
  readonly baseUrl: string;
  readonly auth?: AuthConfig | undefined;
  readonly headers?: HeaderMap | HeaderFactory | undefined;
  readonly hooks?: Dhis2ClientHooks | undefined;
  readonly credentials?: RequestCredentials | undefined;
  readonly fetch?: typeof fetch | undefined;
  readonly defaultPageSize?: number | undefined;
  readonly timeoutMs?: number | undefined;
  readonly retries?: number | undefined;
  readonly retryDelayMs?: number | undefined;
  readonly retryStatusCodes?: readonly number[] | undefined;
  readonly validateBasicAuthHttps?: boolean | undefined;
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

export interface RequestOptions<TBody extends JsonValue | undefined = JsonValue | undefined> {
  readonly params?: QueryParams | undefined;
  readonly body?: TBody | undefined;
  readonly headers?: HeaderMap | undefined;
  readonly timeoutMs?: number | undefined;
  readonly signal?: AbortSignal | undefined;
}

export interface RawRequestOptions {
  readonly method?: HttpMethod | undefined;
  readonly params?: QueryParams | undefined;
  readonly body?: BodyInit | JsonValue | undefined;
  readonly headers?: HeaderMap | undefined;
  readonly timeoutMs?: number | undefined;
  readonly signal?: AbortSignal | undefined;
  readonly parseAs?: "response" | "json" | "text" | "arrayBuffer" | "blob" | undefined;
}

export interface ListPageOptions {
  readonly params?: QueryParams | undefined;
  readonly pageSize?: number | undefined;
  readonly page?: number | undefined;
  readonly itemKey?: string | undefined;
}

export interface ListAllOptions extends ListPageOptions {
  readonly maxPages?: number | undefined;
}

export type IdScheme = "UID" | "CODE" | "NAME" | `ATTRIBUTE:${string}`;

export type ImportMode = "VALIDATE" | "COMMIT";

export type ImportStrategy =
  | "CREATE"
  | "UPDATE"
  | "CREATE_AND_UPDATE"
  | "DELETE"
  | "SYNC";

export type ReportMode = "FULL" | "ERRORS" | "WARNINGS";

export interface SystemInfo extends JsonObject {
  readonly version?: string | undefined;
  readonly revision?: string | undefined;
  readonly buildTime?: string | undefined;
  readonly calendar?: string | undefined;
}

export interface Dhis2ConnectionStatus {
  readonly ok: boolean;
  readonly latencyMs: number;
  readonly version?: string | undefined;
  readonly calendar?: string | undefined;
  readonly error?: string | undefined;
}

export interface IdentifiableObject extends JsonObject {
  readonly id?: string | undefined;
  readonly code?: string | undefined;
  readonly name?: string | undefined;
  readonly displayName?: string | undefined;
}
