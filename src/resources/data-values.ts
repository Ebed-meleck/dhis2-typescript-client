import { Dhis2ValidationError } from "../errors.js";
import type { Dhis2Client } from "../client.js";
import type { JsonObject, QueryParams } from "../types.js";
import { Resource } from "./resource.js";

export interface DataValueKey {
  readonly de: string;
  readonly pe: string;
  readonly ou: string;
  readonly co?: string;
  /** Attribute option combo. /api/dataValues does not accept it, see `cc` and `cp`. */
  readonly ao?: string;
  /** Attribute category combo, used together with `cp`. */
  readonly cc?: string;
  /** Attribute category options, separated by semicolons. */
  readonly cp?: string;
}

export interface DataValueSetPayload extends JsonObject {
  readonly dataSet?: string;
  readonly orgUnit?: string;
  readonly period?: string;
  readonly dataValues?: readonly JsonObject[];
}

export class DataValuesResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public get<TResponse = JsonObject>(key: DataValueKey): Promise<TResponse> {
    if (key.ao) {
      throw new Dhis2ValidationError("/api/dataValues cannot read by attribute option combo. Use cc and cp, or getSet().");
    }
    return super.apiGet<TResponse>("/api/dataValues", keyToParams(key));
  }

  public set<TResponse = JsonObject>(key: DataValueKey, value: string | number | boolean): Promise<TResponse> {
    if (key.ao) {
      return this.postSet<TResponse>({ dataValues: [{ ...keyToDataValue(key), value: String(value) }] });
    }
    return super.apiPost<TResponse>("/api/dataValues", undefined, { ...keyToParams(key), value: String(value) });
  }

  public remove<TResponse = JsonObject>(key: DataValueKey): Promise<TResponse> {
    if (key.ao) {
      return this.postSet<TResponse>({ dataValues: [{ ...keyToDataValue(key), value: "" }] }, { importStrategy: "DELETE" });
    }
    return super.apiDelete<TResponse>("/api/dataValues", keyToParams(key));
  }

  public getSet<TResponse = JsonObject>(params: QueryParams): Promise<TResponse> {
    return super.apiGet<TResponse>("/api/dataValueSets", params);
  }

  public postSet<TResponse = JsonObject>(payload: DataValueSetPayload, params?: QueryParams): Promise<TResponse> {
    return super.apiPost<TResponse>("/api/dataValueSets", payload, params);
  }
}

function keyToParams(key: DataValueKey): Readonly<Record<string, string | undefined>> {
  return {
    de: key.de,
    pe: key.pe,
    ou: key.ou,
    co: key.co,
    cc: key.cc,
    cp: key.cp
  };
}

function keyToDataValue(key: DataValueKey): JsonObject {
  if (key.cc || key.cp) {
    throw new Dhis2ValidationError("Use either ao, or cc and cp, not both.");
  }
  return {
    dataElement: key.de,
    period: key.pe,
    orgUnit: key.ou,
    ...(key.co ? { categoryOptionCombo: key.co } : {}),
    attributeOptionCombo: key.ao
  };
}
