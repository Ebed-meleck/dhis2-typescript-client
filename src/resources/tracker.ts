import { pathSegment } from "../params.js";
import type { Dhis2Client } from "../client.js";
import type { IdScheme, ImportMode, ImportStrategy, JsonObject, QueryParams, ReportMode } from "../types.js";
import { Resource } from "./resource.js";

export interface TrackerPayload extends JsonObject {
  readonly trackedEntities?: readonly JsonObject[];
  readonly enrollments?: readonly JsonObject[];
  readonly events?: readonly JsonObject[];
  readonly relationships?: readonly JsonObject[];
}

export interface TrackerImportParams extends Readonly<Record<string, string | boolean | number | undefined>> {
  readonly async?: boolean;
  readonly reportMode?: ReportMode;
  readonly importMode?: ImportMode;
  readonly importStrategy?: Exclude<ImportStrategy, "SYNC">;
  readonly atomicMode?: "ALL" | "OBJECT";
  readonly idScheme?: IdScheme;
  readonly dataElementIdScheme?: IdScheme;
  readonly orgUnitIdScheme?: IdScheme;
  readonly programIdScheme?: IdScheme;
  readonly trackedEntityAttributeIdScheme?: IdScheme;
}

export type TrackerEntityType = "trackedEntities" | "enrollments" | "events" | "relationships";

const UID_FIELDS = {
  trackedEntities: "trackedEntity",
  enrollments: "enrollment",
  events: "event",
  relationships: "relationship"
} as const satisfies Record<TrackerEntityType, string>;

export class TrackerResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public import<TResponse = JsonObject>(payload: TrackerPayload, params: TrackerImportParams = {}): Promise<TResponse> {
    return super.apiPost<TResponse>("/api/tracker", payload, params);
  }

  public validate<TResponse = JsonObject>(payload: TrackerPayload, params: Omit<TrackerImportParams, "importMode"> = {}): Promise<TResponse> {
    return this.import<TResponse>(payload, { ...params, importMode: "VALIDATE" });
  }

  public list<TItem extends JsonObject = JsonObject>(type: TrackerEntityType, params?: QueryParams): AsyncIterable<TItem> {
    return this.client.listPaged<TItem>(`/api/tracker/${type}`, {
      params,
      itemKey: type
    });
  }

  public getTrackedEntities<TItem extends JsonObject = JsonObject>(params?: QueryParams): AsyncIterable<TItem> {
    return this.list<TItem>("trackedEntities", params);
  }

  public getEnrollments<TItem extends JsonObject = JsonObject>(params?: QueryParams): AsyncIterable<TItem> {
    return this.list<TItem>("enrollments", params);
  }

  public getEvents<TItem extends JsonObject = JsonObject>(params?: QueryParams): AsyncIterable<TItem> {
    return this.list<TItem>("events", params);
  }

  public getRelationships<TItem extends JsonObject = JsonObject>(params?: QueryParams): AsyncIterable<TItem> {
    return this.list<TItem>("relationships", params);
  }

  public getJob<TResponse = JsonObject>(uid: string): Promise<TResponse> {
    return super.apiGet<TResponse>(`/api/tracker/jobs/${pathSegment(uid)}`);
  }

  public getJobReport<TResponse = JsonObject>(uid: string): Promise<TResponse> {
    return super.apiGet<TResponse>(`/api/tracker/jobs/${pathSegment(uid)}/report`);
  }

  /** Deletes one object. DHIS2 has no DELETE endpoint for tracker, so this is an import with the DELETE strategy. */
  public delete<TResponse = JsonObject>(
    type: TrackerEntityType,
    uid: string,
    params: Omit<TrackerImportParams, "importStrategy"> = {}
  ): Promise<TResponse> {
    return this.import<TResponse>({ [type]: [{ [UID_FIELDS[type]]: uid }] }, { ...params, importStrategy: "DELETE" });
  }
}
