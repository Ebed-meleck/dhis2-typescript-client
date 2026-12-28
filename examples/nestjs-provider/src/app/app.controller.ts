import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseFilters } from "@nestjs/common";
import { type DataValueKey, type Dhis2ConnectionStatus, type JsonObject, type TrackerPayload } from "dhis2-typescript-client";
import { DataValuesService, type ImportDataValueSetDto } from "../data-values/data-values.service";
import { Dhis2ExceptionFilter } from "../dhis2/dhis2-exception.filter";
import { Dhis2Service } from "../dhis2/dhis2.service";
import { MetadataService } from "../metadata/metadata.service";
import { OrganisationUnitsService, type CreateOrganisationUnitDto } from "../organisation-units/organisation-units.service";
import { TrackerService } from "../tracker/tracker.service";

@Controller()
@UseFilters(Dhis2ExceptionFilter)
export class AppController {
  public constructor(
    private readonly dhis2: Dhis2Service,
    private readonly organisationUnits: OrganisationUnitsService,
    private readonly dataValues: DataValuesService,
    private readonly metadata: MetadataService,
    private readonly tracker: TrackerService
  ) {}

  @Get("health/dhis2")
  public dhis2Health(): Promise<Dhis2ConnectionStatus> {
    return this.dhis2.client.checkConnection();
  }

  @Get("organisation-units")
  public findOrganisationUnits(@Query("level") level = "2"): Promise<readonly JsonObject[]> {
    return this.organisationUnits.findByLevel(Number(level));
  }

  @Post("organisation-units")
  public createOrganisationUnit(@Body() payload: CreateOrganisationUnitDto): Promise<JsonObject> {
    return this.organisationUnits.create(payload);
  }

  @Put("organisation-units/:uid")
  public updateOrganisationUnit(@Param("uid") uid: string, @Body() payload: JsonObject): Promise<JsonObject> {
    return this.organisationUnits.update(uid, payload);
  }

  @Delete("organisation-units/:uid")
  public deleteOrganisationUnit(@Param("uid") uid: string): Promise<JsonObject> {
    return this.organisationUnits.remove(uid);
  }

  @Post("data-values")
  public setDataValue(@Body() payload: DataValueKey & { readonly value: string | number | boolean }): Promise<JsonObject> {
    return this.dataValues.setValue(payload, payload.value);
  }

  @Post("data-value-sets")
  public importDataValueSet(@Body() payload: ImportDataValueSetDto): Promise<JsonObject> {
    return this.dataValues.importSet(payload);
  }

  @Post("metadata/validate")
  public validateMetadata(@Body() payload: JsonObject): Promise<JsonObject> {
    return this.metadata.validate(payload);
  }

  @Post("metadata/import")
  public importMetadata(@Body() payload: JsonObject): Promise<JsonObject> {
    return this.metadata.validateAndCommit(payload);
  }

  @Post("tracker/import")
  public importTracker(@Body() payload: TrackerPayload): Promise<JsonObject> {
    return this.tracker.validateAndImport(payload);
  }
}
