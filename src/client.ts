import { AnalyticsResource } from "./resources/analytics.js";
import { DataElementsResource } from "./resources/data-elements.js";
import { DataSetsResource } from "./resources/data-sets.js";
import { DataStoreResource } from "./resources/data-store.js";
import { DataValuesResource } from "./resources/data-values.js";
import { MetadataResource } from "./resources/metadata.js";
import { OpenApiResource } from "./resources/openapi.js";
import { OrganisationUnitsResource } from "./resources/organisation-units.js";
import { SharingResource } from "./resources/sharing.js";
import { SystemResource } from "./resources/system.js";
import { TrackerResource } from "./resources/tracker.js";
import { UsersResource } from "./resources/users.js";
import { Dhis2HttpError, Dhis2TimeoutError, Dhis2ValidationError } from "./errors.js";
import { getNumber, isRecord } from "./guards.js";
import { buildUrl, normalizeBaseUrl, serializeQueryParams } from "./params.js";
import type { AnalyticsParams, LatestPeriodResult } from "./resources/analytics.js";
import type { DataValueKey, DataValueSetPayload } from "./resources/data-values.js";
import type { MetadataImportParams } from "./resources/metadata.js";
import type { AccessGrant, AccessMask, SharingDefaults } from "./resources/sharing.js";
import type { TrackerEntityType, TrackerImportParams, TrackerPayload } from "./resources/tracker.js";
import type { AddUserOrgUnitScopesOptions, UserOrgUnitScopes } from "./resources/users.js";
import type {
  AuthConfig,
  Dhis2ConnectionStatus,
  Dhis2ClientHooks,
  Dhis2ClientConfig,
  Dhis2RequestContext,
  Dhis2ResponseContext,
  HeaderMap,
  HttpMethod,
  IdentifiableObject,
  JsonObject,
  JsonValue,
  ListAllOptions,
  ListPageOptions,
  PageResult,
  Pager,
  PagedResponse,
  QueryParams,
  RawRequestOptions,
  RequestOptions,
  SystemInfo
} from "./types.js";

const DEFAULT_PAGE_SIZE = 50;
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_RETRIES = 3;
const DEFAULT_RETRY_DELAY_MS = 150;
const DEFAULT_RETRY_STATUS_CODES = [500, 502, 503, 504] as const;

export class Dhis2Client {
  public readonly baseUrl: string;
  public readonly defaultPageSize: number;
  public readonly system: SystemResource;
  public readonly users: UsersResource;
  public readonly organisationUnits: OrganisationUnitsResource;
  public readonly dataElements: DataElementsResource;
  public readonly dataSets: DataSetsResource;
  public readonly dataValues: DataValuesResource;
  public readonly analytics: AnalyticsResource;
  public readonly sharing: SharingResource;
  public readonly metadata: MetadataResource;
  public readonly tracker: TrackerResource;
  public readonly dataStore: DataStoreResource;
  public readonly userDataStore: DataStoreResource;
  public readonly openapi: OpenApiResource;

  private readonly auth: AuthConfig;
  private readonly credentials: RequestCredentials | undefined;
  private readonly fetchFn: typeof fetch;
  private readonly headers: HeaderMap | (() => HeaderMap | Promise<HeaderMap>) | undefined;
  private readonly hooks: Dhis2ClientHooks | undefined;
  private readonly timeoutMs: number;
  private readonly retries: number;
  private readonly retryDelayMs: number;
  private readonly retryStatusCodes: readonly number[];

  public constructor(config: Dhis2ClientConfig) {
    if (!config.baseUrl) {
      throw new Dhis2ValidationError("baseUrl is required");
    }
    const fetchFn = config.fetch ?? globalThis.fetch;
    if (typeof fetchFn !== "function") {
      throw new Dhis2ValidationError("A Fetch API implementation is required. Provide config.fetch in this runtime.");
    }
    this.baseUrl = normalizeBaseUrl(config.baseUrl);
    this.auth = config.auth ?? { type: "none" };
    this.credentials = config.credentials;
    this.fetchFn = fetchFn;
    this.headers = config.headers;
    this.hooks = config.hooks;
    this.defaultPageSize = config.defaultPageSize ?? DEFAULT_PAGE_SIZE;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.retries = config.retries ?? DEFAULT_RETRIES;
    this.retryDelayMs = config.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
    this.retryStatusCodes = config.retryStatusCodes ?? DEFAULT_RETRY_STATUS_CODES;

    if (config.validateBasicAuthHttps !== false && this.auth.type === "basic" && !this.baseUrl.startsWith("https://")) {
      throw new Dhis2ValidationError("Basic authentication should only be used over HTTPS. Set validateBasicAuthHttps=false only for local development.");
    }

    this.system = new SystemResource(this);
    this.users = new UsersResource(this);
    this.organisationUnits = new OrganisationUnitsResource(this);
    this.dataElements = new DataElementsResource(this);
    this.dataSets = new DataSetsResource(this);
    this.dataValues = new DataValuesResource(this);
    this.analytics = new AnalyticsResource(this);
    this.sharing = new SharingResource(this);
    this.metadata = new MetadataResource(this);
    this.tracker = new TrackerResource(this);
    this.dataStore = new DataStoreResource(this, "dataStore");
    this.userDataStore = new DataStoreResource(this, "userDataStore");
    this.openapi = new OpenApiResource(this);
  }

  public async get<TResponse = JsonObject>(path: string, options: RequestOptions = {}): Promise<TResponse> {
    return this.requestJson<TResponse>("GET", path, options);
  }

  public async post<TResponse = JsonObject, TBody extends JsonValue = JsonObject>(
    path: string,
    options: RequestOptions<TBody> = {}
  ): Promise<TResponse> {
    return this.requestJson<TResponse>("POST", path, options);
  }

  public async put<TResponse = JsonObject, TBody extends JsonValue = JsonObject>(
    path: string,
    options: RequestOptions<TBody> = {}
  ): Promise<TResponse> {
    return this.requestJson<TResponse>("PUT", path, options);
  }

  public async patch<TResponse = JsonObject, TBody extends JsonValue = JsonObject>(
    path: string,
    options: RequestOptions<TBody> = {}
  ): Promise<TResponse> {
    return this.requestJson<TResponse>("PATCH", path, options);
  }

  public async delete<TResponse = JsonObject>(path: string, options: RequestOptions = {}): Promise<TResponse> {
    return this.requestJson<TResponse>("DELETE", path, options);
  }

  public async requestRaw<TResponse = Response>(path: string, options: RawRequestOptions = {}): Promise<TResponse> {
    const method = options.method ?? "GET";
    const response = await this.execute(method, path, options.params, await this.buildRawInit(method, options), options.timeoutMs);
    const parseAs = options.parseAs ?? "response";
    if (parseAs === "response") {
      return response as TResponse;
    }
    if (parseAs === "json") {
      return parseJsonPayload<TResponse>(response);
    }
    if (parseAs === "text") {
      return (await response.text()) as TResponse;
    }
    if (parseAs === "arrayBuffer") {
      return (await response.arrayBuffer()) as TResponse;
    }
    return (await response.blob()) as TResponse;
  }

  public async listPage<TItem extends JsonObject = JsonObject>(path: string, options: ListPageOptions = {}): Promise<PageResult<TItem>> {
    const page = options.page ?? 1;
    const pageSize = options.pageSize ?? this.defaultPageSize;
    const params = withPageParams(options.params, page, pageSize);
    const raw = await this.get<PagedResponse<TItem>>(path, { params });
    const itemKey = options.itemKey ?? inferItemKey(raw);
    const items: readonly TItem[] = itemKey ? extractItems(raw, itemKey).map((item) => item as TItem) : [];
    return {
      items,
      pager: readPager(raw),
      raw,
      itemKey
    };
  }

  public async *listPaged<TItem extends JsonObject = JsonObject>(
    path: string,
    options: ListAllOptions = {}
  ): AsyncIterable<TItem> {
    const { startPage, params } = splitStartPage(options.params);
    const pageSize = options.pageSize ?? this.defaultPageSize;
    let page = options.page ?? startPage ?? 1;
    let pagesRead = 0;
    let itemKey = options.itemKey;
    while (true) {
      const result = await this.listPage<TItem>(path, { ...options, params, page, itemKey });
      itemKey = result.itemKey;
      pagesRead += 1;
      for (const item of result.items) {
        yield item;
      }
      const pager = result.pager;
      if (!pager || !hasNextPage(pager, result.items.length, pageSize)) {
        break;
      }
      if (options.maxPages !== undefined && pagesRead >= options.maxPages) {
        break;
      }
      page = pager.page + 1;
    }
  }

  public async fetchAll<TItem extends JsonObject = JsonObject>(path: string, options: ListAllOptions = {}): Promise<readonly TItem[]> {
    const items: TItem[] = [];
    for await (const item of this.listPaged<TItem>(path, options)) {
      items.push(item);
    }
    return items;
  }

  public async getSystemInfo(): Promise<SystemInfo> {
    return this.system.info();
  }

  public async getCurrentUser<TUser extends JsonObject = JsonObject>(fields?: string): Promise<TUser> {
    return this.users.current<TUser>(fields);
  }

  public getUsers<TUser extends IdentifiableObject = IdentifiableObject>(params?: QueryParams): AsyncIterable<TUser> {
    return this.users.list<TUser>(params);
  }

  public getUser<TUser extends JsonObject = JsonObject>(uid: string, fields?: string): Promise<TUser> {
    return this.users.get<TUser>(uid, fields);
  }

  public addUserOrgUnitScopes<TResponse = JsonObject>(
    uid: string,
    options: AddUserOrgUnitScopesOptions
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    return this.users.addOrgUnitScopes<TResponse>(uid, options);
  }

  public replaceUserOrgUnitScopes<TResponse = JsonObject>(
    uid: string,
    scopes: UserOrgUnitScopes
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    return this.users.replaceOrgUnitScopes<TResponse>(uid, scopes);
  }

  public removeUserOrgUnitScopes<TResponse = JsonObject>(
    uid: string,
    scopes: UserOrgUnitScopes
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    return this.users.removeOrgUnitScopes<TResponse>(uid, scopes);
  }

  public addMyOrgUnitScopes<TResponse = JsonObject>(
    options: AddUserOrgUnitScopesOptions
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    return this.users.addMyOrgUnitScopes<TResponse>(options);
  }

  public replaceMyOrgUnitScopes<TResponse = JsonObject>(
    scopes: UserOrgUnitScopes
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    return this.users.replaceMyOrgUnitScopes<TResponse>(scopes);
  }

  public removeMyOrgUnitScopes<TResponse = JsonObject>(
    scopes: UserOrgUnitScopes
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    return this.users.removeMyOrgUnitScopes<TResponse>(scopes);
  }

  public getOrganisationUnits<TOrgUnit extends IdentifiableObject = IdentifiableObject>(params?: QueryParams): AsyncIterable<TOrgUnit> {
    return this.organisationUnits.list<TOrgUnit>(params);
  }

  public getOrgUnit<TOrgUnit extends JsonObject = JsonObject>(uid: string, fields?: string): Promise<TOrgUnit> {
    return this.organisationUnits.get<TOrgUnit>(uid, fields);
  }

  public createOrgUnit<TResponse = JsonObject>(payload: JsonObject): Promise<TResponse> {
    return this.organisationUnits.create<TResponse>(payload);
  }

  public updateOrgUnit<TResponse = JsonObject>(uid: string, payload: JsonObject): Promise<TResponse> {
    return this.organisationUnits.update<TResponse>(uid, payload);
  }

  public deleteOrgUnit<TResponse = JsonObject>(uid: string): Promise<TResponse> {
    return this.organisationUnits.remove<TResponse>(uid);
  }

  public getOrgUnitTree(rootUid?: string, levels?: number): Promise<JsonObject> {
    return this.organisationUnits.tree(rootUid, levels);
  }

  public getOrgUnitsGeojson<TGeoJson extends JsonObject = JsonObject>(params?: QueryParams): Promise<TGeoJson> {
    return this.organisationUnits.geojson<TGeoJson>(params);
  }

  public getOrgUnitGeojson<TGeoJson extends JsonObject = JsonObject>(uid: string, params?: QueryParams): Promise<TGeoJson> {
    return this.organisationUnits.geojsonOne<TGeoJson>(uid, params);
  }

  public getOrgUnitsGeojsonByLevel<TGeoJson extends JsonObject = JsonObject>(level: number, params?: QueryParams): Promise<TGeoJson> {
    return this.organisationUnits.geojsonByLevel<TGeoJson>(level, params);
  }

  public getOrgUnitChildrenGeojson<TGeoJson extends JsonObject = JsonObject>(parentUid: string, params?: QueryParams): Promise<TGeoJson> {
    return this.organisationUnits.geojsonChildren<TGeoJson>(parentUid, params);
  }

  public getOrgUnitSubtreeGeojson<TGeoJson extends JsonObject = JsonObject>(rootUid: string, params?: QueryParams): Promise<TGeoJson> {
    return this.organisationUnits.geojsonSubtree<TGeoJson>(rootUid, params);
  }

  public getDataElements<TDataElement extends IdentifiableObject = IdentifiableObject>(params?: QueryParams): AsyncIterable<TDataElement> {
    return this.dataElements.list<TDataElement>(params);
  }

  public getDataElement<TDataElement extends JsonObject = JsonObject>(uid: string, fields?: string): Promise<TDataElement> {
    return this.dataElements.get<TDataElement>(uid, fields);
  }

  public createDataElement<TResponse = JsonObject>(payload: JsonObject): Promise<TResponse> {
    return this.dataElements.create<TResponse>(payload);
  }

  public updateDataElement<TResponse = JsonObject>(uid: string, payload: JsonObject): Promise<TResponse> {
    return this.dataElements.update<TResponse>(uid, payload);
  }

  public deleteDataElement<TResponse = JsonObject>(uid: string): Promise<TResponse> {
    return this.dataElements.remove<TResponse>(uid);
  }

  public getDataSets<TDataSet extends IdentifiableObject = IdentifiableObject>(params?: QueryParams): AsyncIterable<TDataSet> {
    return this.dataSets.list<TDataSet>(params);
  }

  public getDataSet<TDataSet extends JsonObject = JsonObject>(uid: string, fields?: string): Promise<TDataSet> {
    return this.dataSets.get<TDataSet>(uid, fields);
  }

  public createDataSet<TResponse = JsonObject>(payload: JsonObject): Promise<TResponse> {
    return this.dataSets.create<TResponse>(payload);
  }

  public updateDataSet<TResponse = JsonObject>(uid: string, payload: JsonObject): Promise<TResponse> {
    return this.dataSets.update<TResponse>(uid, payload);
  }

  public deleteDataSet<TResponse = JsonObject>(uid: string): Promise<TResponse> {
    return this.dataSets.remove<TResponse>(uid);
  }

  public getDataValue<TResponse = JsonObject>(
    de: string,
    pe: string,
    ou: string,
    options: { readonly co?: string; readonly ao?: string } = {}
  ): Promise<TResponse> {
    return this.dataValues.get<TResponse>(dataValueKey(de, pe, ou, options));
  }

  public setDataValue<TResponse = JsonObject>(
    de: string,
    pe: string,
    ou: string,
    value: string | number | boolean,
    options: { readonly co?: string; readonly ao?: string } = {}
  ): Promise<TResponse> {
    return this.dataValues.set<TResponse>(dataValueKey(de, pe, ou, options), value);
  }

  public deleteDataValue<TResponse = JsonObject>(
    de: string,
    pe: string,
    ou: string,
    options: { readonly co?: string; readonly ao?: string } = {}
  ): Promise<TResponse> {
    return this.dataValues.remove<TResponse>(dataValueKey(de, pe, ou, options));
  }

  public getDataValueSet<TResponse = JsonObject>(params: QueryParams): Promise<TResponse> {
    return this.dataValues.getSet<TResponse>(params);
  }

  public postDataValueSet<TResponse = JsonObject>(payload: DataValueSetPayload): Promise<TResponse> {
    return this.dataValues.postSet<TResponse>(payload);
  }

  public getAnalyticsData<TResponse = JsonObject>(params: AnalyticsParams): Promise<TResponse> {
    return this.analytics.aggregate<TResponse>(params);
  }

  public getAnalyticsTable<TResponse = JsonObject>(table = "analytics", params?: QueryParams): Promise<TResponse> {
    return this.analytics.get<TResponse>(table, params);
  }

  public analyticsLatestPeriodForLevel(deUid: string, level: number): Promise<LatestPeriodResult> {
    return this.analytics.latestPeriodForLevel(deUid, level);
  }

  public getSharing<TResponse extends JsonObject = JsonObject>(objectType: string, objectId: string): Promise<TResponse> {
    return this.sharing.get<TResponse>(objectType, objectId);
  }

  public setSharing<TResponse = JsonObject>(
    objectType: string,
    objectId: string,
    options: SharingDefaults & {
      readonly userAccesses?: readonly AccessGrant[];
      readonly userGroupAccesses?: readonly AccessGrant[];
    } = {}
  ): Promise<TResponse> {
    return this.sharing.set<TResponse>(objectType, objectId, options);
  }

  public grantSelfAccess<TResponse = JsonObject>(
    objectType: string,
    objectId: string,
    access?: AccessMask,
    options?: SharingDefaults
  ): Promise<TResponse> {
    return this.sharing.grantSelfAccess<TResponse>(objectType, objectId, access, options);
  }

  public setPublicAccess<TResponse = JsonObject>(
    objectType: string,
    objectId: string,
    publicAccess: AccessMask,
    defaults?: SharingDefaults
  ): Promise<TResponse> {
    return this.sharing.setPublicAccess<TResponse>(objectType, objectId, publicAccess, defaults);
  }

  public grantAccess<TResponse = JsonObject>(
    objectType: string,
    objectId: string,
    options: SharingDefaults & {
      readonly userIds?: readonly string[];
      readonly userGroupIds?: readonly string[];
      readonly access?: AccessMask;
      readonly keepPublic?: boolean;
    }
  ): Promise<TResponse> {
    return this.sharing.grantAccess<TResponse>(objectType, objectId, options);
  }

  public grantSelfDataWriteOnDataset<TResponse = JsonObject>(datasetId: string, access?: AccessMask): Promise<TResponse> {
    return this.sharing.grantSelfDataWriteOnDataset<TResponse>(datasetId, access);
  }

  public setDatasetDataWrite<TResponse = JsonObject>(
    datasetId: string,
    options?: SharingDefaults & {
      readonly userIds?: readonly string[];
      readonly userGroupIds?: readonly string[];
    }
  ): Promise<TResponse> {
    return this.sharing.setDatasetDataWrite<TResponse>(datasetId, options);
  }

  public getMetadata<TItem extends JsonObject = JsonObject>(resource: string, params?: QueryParams): AsyncIterable<TItem> {
    return this.metadata.list<TItem>(resource, params);
  }

  public getMetadataObject<TItem extends JsonObject = JsonObject>(resource: string, uid: string, params?: QueryParams): Promise<TItem> {
    return this.metadata.get<TItem>(resource, uid, params);
  }

  public importMetadata<TResponse = JsonObject>(payload: JsonObject, params?: MetadataImportParams): Promise<TResponse> {
    return this.metadata.import<TResponse>(payload, params);
  }

  public validateMetadata<TResponse = JsonObject>(
    payload: JsonObject,
    params?: Omit<MetadataImportParams, "importMode">
  ): Promise<TResponse> {
    return this.metadata.validate<TResponse>(payload, params);
  }

  public importTracker<TResponse = JsonObject>(payload: TrackerPayload, params?: TrackerImportParams): Promise<TResponse> {
    return this.tracker.import<TResponse>(payload, params);
  }

  public validateTracker<TResponse = JsonObject>(
    payload: TrackerPayload,
    params?: Omit<TrackerImportParams, "importMode">
  ): Promise<TResponse> {
    return this.tracker.validate<TResponse>(payload, params);
  }

  public getTrackerEntities<TItem extends JsonObject = JsonObject>(type: TrackerEntityType, params?: QueryParams): AsyncIterable<TItem> {
    return this.tracker.list<TItem>(type, params);
  }

  public async checkConnection(): Promise<Dhis2ConnectionStatus> {
    const startedAt = nowMs();
    try {
      const info = await this.system.info();
      return {
        ok: true,
        latencyMs: nowMs() - startedAt,
        version: info.version,
        calendar: info.calendar
      };
    } catch (error) {
      return {
        ok: false,
        latencyMs: nowMs() - startedAt,
        error: error instanceof Error ? error.message : "Unknown DHIS2 connection error."
      };
    }
  }

  private async requestJson<TResponse>(method: HttpMethod, path: string, options: RequestOptions): Promise<TResponse> {
    const response = await this.execute(method, path, options.params, await this.buildJsonInit(method, options), options.timeoutMs);
    return parseJsonPayload<TResponse>(response);
  }

  private async execute(
    method: HttpMethod,
    path: string,
    params: QueryParams | undefined,
    init: RequestInit,
    timeoutMs = this.timeoutMs
  ): Promise<Response> {
    const canRetry = method === "GET" || method === "HEAD";
    const maxAttempts = canRetry ? this.retries + 1 : 1;
    const url = buildUrl(this.baseUrl, path, params);
    let lastError: unknown;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const { response, durationMs } = await this.executeOnce(method, path, url, init, timeoutMs, attempt + 1);
        if (canRetry && this.retryStatusCodes.includes(response.status) && attempt + 1 < maxAttempts) {
          const delayMs = this.retryDelayMs * (attempt + 1);
          await this.emitRetry({
            method,
            path,
            url,
            attempt: attempt + 1,
            status: response.status,
            ok: response.ok,
            durationMs,
            nextAttempt: attempt + 2,
            delayMs
          });
          await delay(delayMs);
          continue;
        }
        if (!response.ok) {
          throw await this.httpErrorFromResponse(response, method, path);
        }
        return response;
      } catch (error) {
        lastError = error;
        if (error instanceof Dhis2HttpError || error instanceof Dhis2ValidationError) {
          throw error;
        }
        if (!canRetry || init.signal?.aborted || attempt + 1 >= maxAttempts) {
          throw error;
        }
        await delay(this.retryDelayMs * (attempt + 1));
      }
    }
    throw lastError instanceof Error ? lastError : new Dhis2ValidationError(`Request failed: ${method} ${path}`);
  }

  private async executeOnce(
    method: HttpMethod,
    path: string,
    url: string,
    init: RequestInit,
    timeoutMs: number,
    attempt: number
  ): Promise<{ readonly response: Response; readonly durationMs: number }> {
    const startedAt = nowMs();
    const controller = new AbortController();
    const cleanup = bindAbort(init.signal, controller);
    const timer = setTimeout(() => {
      controller.abort(new Dhis2TimeoutError(method, path, timeoutMs));
    }, timeoutMs);
    try {
      await this.emitRequest({ method, path, url, attempt });
      const requestInit: RequestInit = {
        ...init,
        method,
        signal: controller.signal
      };
      if (this.credentials !== undefined) {
        requestInit.credentials = this.credentials;
      }
      const response = await this.fetchFn(url, requestInit);
      const durationMs = nowMs() - startedAt;
      await this.emitResponse({
        method,
        path,
        url,
        attempt,
        status: response.status,
        ok: response.ok,
        durationMs
      });
      return { response, durationMs };
    } catch (error) {
      if (controller.signal.aborted && controller.signal.reason instanceof Dhis2TimeoutError) {
        throw controller.signal.reason;
      }
      throw error;
    } finally {
      clearTimeout(timer);
      cleanup();
    }
  }

  private async emitRequest(context: Dhis2RequestContext): Promise<void> {
    await this.hooks?.onRequest?.(context);
  }

  private async emitResponse(context: Dhis2ResponseContext): Promise<void> {
    await this.hooks?.onResponse?.(context);
  }

  private async emitRetry(context: Dhis2ResponseContext & { readonly nextAttempt: number; readonly delayMs: number }): Promise<void> {
    await this.hooks?.onRetry?.(context);
  }

  private async buildJsonInit(method: HttpMethod, options: RequestOptions): Promise<RequestInit> {
    const headers = await this.buildHeaders(options.headers, options.body !== undefined);
    return {
      body: options.body === undefined ? null : JSON.stringify(options.body),
      headers,
      signal: options.signal ?? null,
      method,
      cache: "no-store"
    };
  }

  private async buildRawInit(method: HttpMethod, options: RawRequestOptions): Promise<RequestInit> {
    const hasJsonBody = options.body !== undefined && !isBodyInit(options.body);
    const headers = await this.buildHeaders(options.headers, hasJsonBody);
    return {
      body: options.body === undefined ? null : formatRawBody(options.body),
      headers,
      signal: options.signal ?? null,
      method,
      cache: "no-store"
    };
  }

  private async buildHeaders(extraHeaders: HeaderMap | undefined, hasJsonBody: boolean): Promise<Headers> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    if (hasJsonBody) {
      headers.set("Content-Type", "application/json");
    }
    for (const [key, value] of Object.entries(await this.resolveConfiguredHeaders())) {
      headers.set(key, value);
    }
    for (const [key, value] of Object.entries(authHeaders(this.auth))) {
      headers.set(key, value);
    }
    for (const [key, value] of Object.entries(extraHeaders ?? {})) {
      headers.set(key, value);
    }
    return headers;
  }

  private async resolveConfiguredHeaders(): Promise<HeaderMap> {
    if (!this.headers) {
      return {};
    }
    return typeof this.headers === "function" ? this.headers() : this.headers;
  }

  private async httpErrorFromResponse(response: Response, method: string, path: string): Promise<Dhis2HttpError> {
    return new Dhis2HttpError({
      statusCode: response.status,
      method,
      path,
      payload: await parseErrorPayload(response)
    });
  }
}

export function createDhis2Client(config: Dhis2ClientConfig): Dhis2Client {
  return new Dhis2Client(config);
}

export function inferItemKey(response: Record<string, unknown>): string | undefined {
  for (const [key, value] of Object.entries(response)) {
    if (key === "pager") {
      continue;
    }
    if (Array.isArray(value) && value.some(isRecord)) {
      return key;
    }
  }
  for (const [key, value] of Object.entries(response)) {
    if (key !== "pager" && Array.isArray(value)) {
      return key;
    }
  }
  return undefined;
}

function dataValueKey(
  de: string,
  pe: string,
  ou: string,
  options: { readonly co?: string; readonly ao?: string }
): DataValueKey {
  return {
    de,
    pe,
    ou,
    ...(options.co !== undefined ? { co: options.co } : {}),
    ...(options.ao !== undefined ? { ao: options.ao } : {})
  };
}

function extractItems(response: Record<string, unknown>, itemKey: string): readonly JsonObject[] {
  const value = response[itemKey];
  return Array.isArray(value) ? value.filter(isRecord).map((item) => item as JsonObject) : [];
}

function readPager(response: PagedResponse<JsonObject>): Pager | undefined {
  if (response.pager) {
    return response.pager;
  }
  // DHIS2 2.40 tracker endpoints return the pager fields at the top level.
  if (typeof response.page !== "number") {
    return undefined;
  }
  return {
    page: response.page,
    pageSize: getNumber(response, "pageSize"),
    pageCount: getNumber(response, "pageCount"),
    total: getNumber(response, "total")
  };
}

function hasNextPage(pager: Pager, itemCount: number, requestedPageSize: number): boolean {
  if (itemCount === 0) {
    return false;
  }
  if (pager.pageCount !== undefined) {
    return pager.page < pager.pageCount;
  }
  return pager.nextPage !== undefined || itemCount >= (pager.pageSize ?? requestedPageSize);
}

/** Reads a "page" given as a query parameter as the first page, so that paging can move past it. */
function splitStartPage(params: QueryParams | undefined): { readonly startPage?: number | undefined; readonly params: QueryParams | undefined } {
  const search = serializeQueryParams(params);
  const page = search.get("page");
  if (page === null) {
    return { params };
  }
  const startPage = Number(page);
  if (!Number.isInteger(startPage) || startPage < 1) {
    throw new Dhis2ValidationError("page must be a positive integer.");
  }
  search.delete("page");
  return { startPage, params: search };
}

function withPageParams(params: QueryParams | undefined, page: number, pageSize: number): QueryParams {
  const entries: [string, string | number | boolean | Date | null | undefined | readonly (string | number | boolean | Date)[]][] = [];
  if (params instanceof URLSearchParams) {
    params.forEach((value, key) => {
      entries.push([key, value]);
    });
  } else if (isQueryParamEntries(params)) {
    for (const [key, value] of params) {
      entries.push([key, value]);
    }
  } else if (params) {
    const recordParams = params as Readonly<Record<string, string | number | boolean | Date | null | undefined | readonly (string | number | boolean | Date)[]>>;
    for (const [key, value] of Object.entries(recordParams)) {
      entries.push([key, value]);
    }
  }
  const hasPage = entries.some(([key]) => key === "page");
  const hasPageSize = entries.some(([key]) => key === "pageSize");
  if (!hasPage) {
    entries.push(["page", page]);
  }
  if (!hasPageSize) {
    entries.push(["pageSize", pageSize]);
  }
  return entries;
}

function isQueryParamEntries(params: QueryParams | undefined): params is readonly [string, string | number | boolean | Date | null | undefined | readonly (string | number | boolean | Date)[]][] {
  return Array.isArray(params);
}

function authHeaders(auth: AuthConfig): HeaderMap {
  if (auth.type === "none") {
    return {};
  }
  if (auth.type === "pat") {
    return { Authorization: `${auth.scheme ?? "ApiToken"} ${auth.token}` };
  }
  if (auth.type === "bearer") {
    return { Authorization: `Bearer ${auth.token}` };
  }
  return { Authorization: `Basic ${encodeBase64Utf8(`${auth.username}:${auth.password}`)}` };
}

function encodeBase64Utf8(input: string): string {
  if (typeof btoa !== "function") {
    throw new Dhis2ValidationError("Basic authentication requires btoa in this runtime. Provide an Authorization header instead.");
  }
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function bindAbort(signal: AbortSignal | null | undefined, controller: AbortController): () => void {
  if (!signal) {
    return () => {
      return undefined;
    };
  }
  if (signal.aborted) {
    controller.abort(signal.reason);
    return () => {
      return undefined;
    };
  }
  const onAbort = (): void => {
    controller.abort(signal.reason);
  };
  signal.addEventListener("abort", onAbort, { once: true });
  return () => {
    signal.removeEventListener("abort", onAbort);
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function nowMs(): number {
  return typeof performance === "undefined" ? Date.now() : performance.now();
}

async function parseJsonPayload<TResponse = unknown>(response: Response): Promise<TResponse> {
  if (response.status === 204) {
    return {} as TResponse;
  }
  const text = await response.text();
  if (!text) {
    return {} as TResponse;
  }
  return JSON.parse(text) as TResponse;
}

async function parseErrorPayload(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return { httpStatus: response.statusText, httpStatusCode: response.status };
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { httpStatus: response.statusText, httpStatusCode: response.status, message: text };
  }
}

function isBodyInit(value: unknown): value is BodyInit {
  return (
    typeof value === "string" ||
    value instanceof URLSearchParams ||
    value instanceof ArrayBuffer ||
    ArrayBuffer.isView(value) ||
    (typeof Blob !== "undefined" && value instanceof Blob) ||
    (typeof FormData !== "undefined" && value instanceof FormData) ||
    (typeof ReadableStream !== "undefined" && value instanceof ReadableStream)
  );
}

function formatRawBody(body: BodyInit | JsonValue): BodyInit {
  return isBodyInit(body) ? body : JSON.stringify(body);
}
