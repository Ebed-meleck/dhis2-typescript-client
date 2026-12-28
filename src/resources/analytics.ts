import {
  calendarYearBounds,
  calendarYearBoundsFor,
  nextPeriodId,
  periodKey,
  periodStartEnd
} from "../calendar.js";
import { Dhis2ValidationError } from "../errors.js";
import { getRecordArray, getString, isRecord } from "../guards.js";
import { pathSegment } from "../params.js";
import type { Dhis2Client } from "../client.js";
import type { JsonObject, QueryParamEntry, QueryParamValue, QueryParams } from "../types.js";
import { Resource } from "./resource.js";

export type DimensionValue = string | number | readonly (string | number)[];

export interface AnalyticsParams extends Readonly<Record<string, QueryParamValue>> {
  readonly dx?: DimensionValue | undefined;
  readonly pe?: DimensionValue | undefined;
  readonly ou?: DimensionValue | undefined;
  readonly dimension?: string | readonly string[] | undefined;
  readonly filter?: string | readonly string[] | undefined;
  readonly startDate?: string | undefined;
  readonly endDate?: string | undefined;
}

export interface LatestPeriodResult extends JsonObject {
  readonly meta: JsonObject & {
    readonly dataElement: string;
    readonly level: number;
    readonly periodType: string;
    readonly calendar: string;
    readonly yearsChecked: number;
    readonly years_checked: number;
  };
  readonly existing?: (JsonObject & { readonly id: string; readonly startDate: string; readonly endDate: string }) | null | undefined;
  readonly next?: (JsonObject & { readonly id: string; readonly startDate: string; readonly endDate: string }) | null | undefined;
}

export class AnalyticsResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public aggregate<TResponse = JsonObject>(params: AnalyticsParams): Promise<TResponse> {
    return super.apiGet<TResponse>("/api/analytics", buildAnalyticsQuery(params));
  }

  public rawData<TResponse = JsonObject>(params: QueryParams): Promise<TResponse> {
    return super.apiGet<TResponse>("/api/analytics/rawData", params);
  }

  public debugSql<TResponse = JsonObject>(params: QueryParams): Promise<TResponse> {
    return super.apiGet<TResponse>("/api/analytics/debug/sql", params);
  }

  public get<TResponse = JsonObject>(table = "analytics", params?: QueryParams): Promise<TResponse> {
    return super.apiGet<TResponse>(`/api/${table}`, params);
  }

  public async latestPeriodForLevel(deUid: string, level: number): Promise<LatestPeriodResult> {
    const systemInfo = await super.apiGet<JsonObject>("/api/system/info");
    const calendar = typeof systemInfo.calendar === "string" ? systemInfo.calendar.toLowerCase() : "iso8601";
    const dataElement = await super.apiGet<JsonObject>(`/api/dataElements/${pathSegment(deUid)}.json`, {
      fields: "dataSetElements[dataSet[id,name,periodType]]"
    });
    const dataSetElements = Array.isArray(dataElement.dataSetElements) ? dataElement.dataSetElements.filter(isRecord) : [];
    const periodTypes = dataSetElements
      .map((item) => (isRecord(item.dataSet) ? getString(item.dataSet, "periodType") : undefined))
      .filter((periodType): periodType is string => typeof periodType === "string" && periodType.length > 0)
      .map((periodType) => periodType.toUpperCase());

    if (periodTypes.length === 0) {
      throw new Dhis2ValidationError("Data element is not linked to any dataset, so periodType cannot be inferred.");
    }
    const uniquePeriodTypes = [...new Set(periodTypes)];
    if (uniquePeriodTypes.length > 1) {
      throw new Dhis2ValidationError(`Data element is linked to datasets with inconsistent period types: ${uniquePeriodTypes.join(", ")}.`);
    }
    const periodType = uniquePeriodTypes[0] ?? "UNKNOWN";
    const ous = await super.apiGet<JsonObject>("/api/organisationUnits", {
      level,
      fields: "id",
      paging: false
    });
    const orgUnits = getRecordArray(ous, "organisationUnits")
      .map((orgUnit) => getString(orgUnit, "id"))
      .filter((orgUnit): orgUnit is string => typeof orgUnit === "string");
    if (orgUnits.length === 0) {
      return {
        meta: latestMeta(deUid, level, periodType, calendar, 0),
        existing: null,
        next: null
      };
    }

    const currentCalendarYear = calendarYearBounds(calendar, new Date());
    const maxYears = 30;
    for (let offset = 0; offset <= maxYears; offset += 1) {
      const bounds = offset === 0
        ? currentCalendarYear
        : calendarYearBoundsFor(calendar, currentCalendarYear.yearLabel - offset);
      const periods = await this.fetchPeriodsForWindow(deUid, orgUnits, bounds.startDate, bounds.endDate);
      if (periods.length === 0) {
        continue;
      }
      const latest = [...new Set(periods)].sort(comparePeriods).at(-1);
      if (!latest) {
        continue;
      }
      const existingBounds = periodStartEnd(latest);
      const nextId = nextPeriodId(latest);
      return {
        meta: latestMeta(deUid, level, periodType, calendar, offset + 1),
        existing: { id: latest, ...existingBounds },
        next: { id: nextId, ...periodStartEnd(nextId) }
      };
    }
    return {
      meta: latestMeta(deUid, level, periodType, calendar, maxYears + 1),
      existing: null,
      next: null
    };
  }

  private async fetchPeriodsForWindow(
    deUid: string,
    orgUnits: readonly string[],
    startDate: string,
    endDate: string
  ): Promise<readonly string[]> {
    const periods: string[] = [];
    for (const batch of chunk(orgUnits, 200)) {
      const params: QueryParamEntry[] = [
        ["dataElement", deUid],
        ["children", true],
        ["startDate", startDate],
        ["endDate", endDate],
        ["paging", false]
      ];
      for (const orgUnit of batch) {
        params.push(["orgUnit", orgUnit]);
      }
      const response = await super.apiGet<JsonObject>("/api/dataValueSets", params);
      for (const row of getRecordArray(response, "dataValues")) {
        const period = getString(row, "period");
        const value = row.value;
        if (period && value !== null && value !== undefined && value !== "") {
          periods.push(period);
        }
      }
    }
    return periods;
  }
}

export function buildAnalyticsQuery(params: AnalyticsParams): readonly QueryParamEntry[] {
  const startDate = params.startDate;
  const endDate = params.endDate;
  if ((startDate && !endDate) || (endDate && !startDate)) {
    throw new Dhis2ValidationError("Provide both startDate and endDate, or neither.");
  }
  if (params.pe && (startDate || endDate)) {
    throw new Dhis2ValidationError("Use either pe or startDate/endDate, not both.");
  }
  const query: QueryParamEntry[] = [];
  appendDimension(query, "dx", params.dx);
  appendDimension(query, "pe", params.pe);
  appendDimension(query, "ou", params.ou);
  appendRepeated(query, "dimension", params.dimension);
  appendRepeated(query, "filter", params.filter);
  if (startDate && endDate) {
    query.push(["startDate", startDate], ["endDate", endDate]);
  }
  for (const [key, value] of Object.entries(params)) {
    if (["dx", "pe", "ou", "dimension", "filter", "startDate", "endDate"].includes(key)) {
      continue;
    }
    if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
      continue;
    }
    query.push([key, value]);
  }
  return query;
}

function appendDimension(query: QueryParamEntry[], dimension: "dx" | "pe" | "ou", value: DimensionValue | undefined): void {
  if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
    return;
  }
  const normalized = Array.isArray(value) ? value.join(";") : String(value);
  query.push(["dimension", `${dimension}:${normalized}`]);
}

function appendRepeated(query: QueryParamEntry[], key: "dimension" | "filter", value: string | readonly string[] | undefined): void {
  if (value === undefined || value === "") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (item) {
        query.push([key, item]);
      }
    }
    return;
  }
  query.push([key, value]);
}

function comparePeriods(a: string, b: string): number {
  const [aStart, aEnd] = periodKey(a);
  const [bStart, bEnd] = periodKey(b);
  return aStart === bStart ? aEnd - bEnd : aStart - bStart;
}

function latestMeta(
  dataElement: string,
  level: number,
  periodType: string,
  calendar: string,
  yearsChecked: number
): LatestPeriodResult["meta"] {
  return {
    dataElement,
    level,
    periodType,
    calendar,
    yearsChecked,
    years_checked: yearsChecked
  };
}

function chunk<T>(items: readonly T[], size: number): readonly T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}
