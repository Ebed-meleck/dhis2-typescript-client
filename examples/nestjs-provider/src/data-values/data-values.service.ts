import { Injectable } from "@nestjs/common";
import { type DataValueKey, type JsonObject } from "dhis2-typescript-client";
import { Dhis2Service } from "../dhis2/dhis2.service";

export interface ImportDataValueSetDto extends JsonObject {
  readonly dataSet: string;
  readonly orgUnit: string;
  readonly period: string;
  readonly dataValues: readonly JsonObject[];
}

@Injectable()
export class DataValuesService {
  public constructor(private readonly dhis2: Dhis2Service) {}

  public getValue(key: DataValueKey): Promise<JsonObject> {
    return this.dhis2.run((client) => client.dataValues.get(key));
  }

  public setValue(key: DataValueKey, value: string | number | boolean): Promise<JsonObject> {
    return this.dhis2.run((client) => client.dataValues.set(key, value));
  }

  public deleteValue(key: DataValueKey): Promise<JsonObject> {
    return this.dhis2.run((client) => client.dataValues.remove(key));
  }

  public importSet(payload: ImportDataValueSetDto): Promise<JsonObject> {
    return this.dhis2.run((client) => client.dataValues.postSet(payload));
  }
}
