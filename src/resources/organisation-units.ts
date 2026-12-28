import { Dhis2ValidationError } from "../errors.js";
import { getNumber, getRecordArray } from "../guards.js";
import { pathSegment } from "../params.js";
import type { Dhis2Client } from "../client.js";
import type { IdentifiableObject, JsonObject, QueryParamValue, QueryParams } from "../types.js";
import { Resource } from "./resource.js";

export interface GeoJsonFeatureCollection extends JsonObject {
  readonly type: "FeatureCollection";
  readonly features: readonly JsonObject[];
}

export class OrganisationUnitsResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public list<TOrgUnit extends IdentifiableObject = IdentifiableObject>(params?: QueryParams): AsyncIterable<TOrgUnit> {
    return super.apiList<TOrgUnit>("/api/organisationUnits", { params, itemKey: "organisationUnits" });
  }

  public get<TOrgUnit extends JsonObject = JsonObject>(uid: string, fields?: string): Promise<TOrgUnit> {
    return super.apiGet<TOrgUnit>(`/api/organisationUnits/${pathSegment(uid)}`, fields ? { fields } : undefined);
  }

  public create<TResponse = JsonObject>(payload: JsonObject): Promise<TResponse> {
    return super.apiPost<TResponse>("/api/organisationUnits", payload);
  }

  public update<TResponse = JsonObject>(uid: string, payload: JsonObject): Promise<TResponse> {
    return super.apiPut<TResponse>(`/api/organisationUnits/${pathSegment(uid)}`, payload);
  }

  public remove<TResponse = JsonObject>(uid: string): Promise<TResponse> {
    return super.apiDelete<TResponse>(`/api/organisationUnits/${pathSegment(uid)}`);
  }

  public async tree(rootUid?: string, levels?: number): Promise<JsonObject> {
    const fields = treeFields(levels);
    if (rootUid) {
      return this.get<JsonObject>(rootUid, fields);
    }
    const organisationUnits = await this.client.fetchAll<JsonObject>("/api/organisationUnits", {
      params: { level: 1, fields },
      itemKey: "organisationUnits"
    });
    return { organisationUnits };
  }

  public geojson<TGeoJson extends JsonObject = GeoJsonFeatureCollection>(params?: QueryParams): Promise<TGeoJson> {
    return super.apiGet<TGeoJson>("/api/organisationUnits.geojson", params);
  }

  public geojsonOne<TGeoJson extends JsonObject = JsonObject>(uid: string, params?: QueryParams): Promise<TGeoJson> {
    return super.apiGet<TGeoJson>(`/api/organisationUnits/${pathSegment(uid)}.geojson`, params);
  }

  public geojsonByLevel<TGeoJson extends JsonObject = GeoJsonFeatureCollection>(level: number, params?: QueryParams): Promise<TGeoJson> {
    return this.geojson<TGeoJson>({ ...(paramsToRecord(params)), level });
  }

  public async geojsonChildren<TGeoJson extends JsonObject = GeoJsonFeatureCollection>(
    parentUid: string,
    params?: QueryParams
  ): Promise<TGeoJson> {
    const parent = await this.get<JsonObject>(parentUid, "id,level");
    const level = typeof parent.level === "number" ? parent.level : undefined;
    if (level === undefined) {
      throw new Dhis2ValidationError(`Could not resolve level for organisation unit ${parentUid}.`);
    }
    return this.geojson<TGeoJson>({ ...(paramsToRecord(params)), parent: parentUid, level: level + 1 });
  }

  public async geojsonSubtree<TGeoJson extends JsonObject = GeoJsonFeatureCollection>(
    rootUid: string,
    params?: QueryParams
  ): Promise<TGeoJson> {
    const root = await this.get<JsonObject>(rootUid, "id,level");
    const rootLevel = typeof root.level === "number" ? root.level : undefined;
    if (rootLevel === undefined) {
      throw new Dhis2ValidationError(`Could not resolve level for organisation unit ${rootUid}.`);
    }
    const levelsResponse = await super.apiGet<JsonObject>("/api/organisationUnitLevels", {
      paging: false,
      fields: "level,name"
    });
    const levels = getRecordArray(levelsResponse, "organisationUnitLevels")
      .map((level) => getNumber(level, "level"))
      .filter((level): level is number => typeof level === "number")
      .filter((level) => level >= rootLevel);
    if (levels.length === 0) {
      return this.geojson<TGeoJson>({ ...(paramsToRecord(params)), parent: rootUid });
    }
    return this.geojson<TGeoJson>({ ...(paramsToRecord(params)), parent: rootUid, level: levels });
  }
}

function treeFields(levels?: number): string {
  const base = "id,displayName,level";
  if (levels === undefined) {
    return `${base},children[id,displayName,level,children]`;
  }
  if (levels < 1) {
    throw new Dhis2ValidationError("levels must be greater than or equal to 1.");
  }
  let nested = base;
  for (let index = 1; index < levels; index += 1) {
    nested = `${base},children[${nested}]`;
  }
  return nested;
}

function paramsToRecord(params: QueryParams | undefined): Readonly<Record<string, QueryParamValue>> {
  if (!params || params instanceof URLSearchParams || Array.isArray(params)) {
    return {};
  }
  return params as Readonly<Record<string, QueryParamValue>>;
}
