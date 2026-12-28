import { Injectable } from "@nestjs/common";
import { type JsonObject } from "dhis2-typescript-client";
import { Dhis2Service } from "../dhis2/dhis2.service";

export interface CreateOrganisationUnitDto extends JsonObject {
  readonly name: string;
  readonly shortName: string;
  readonly openingDate: string;
  readonly parent: { readonly id: string };
}

@Injectable()
export class OrganisationUnitsService {
  public constructor(private readonly dhis2: Dhis2Service) {}

  public findByLevel(level: number): Promise<readonly JsonObject[]> {
    return this.dhis2.run(async (client) => {
      const organisationUnits: JsonObject[] = [];

      for await (const orgUnit of client.organisationUnits.list({
        level,
        fields: "id,displayName,path,level,parent[id,displayName]",
        order: "displayName:asc"
      })) {
        organisationUnits.push(orgUnit);
      }

      return organisationUnits;
    });
  }

  public findTree(rootUid?: string): Promise<JsonObject> {
    return this.dhis2.run((client) => client.organisationUnits.tree(rootUid, 3));
  }

  public create(payload: CreateOrganisationUnitDto): Promise<JsonObject> {
    return this.dhis2.run((client) => client.organisationUnits.create(payload));
  }

  public update(uid: string, payload: JsonObject): Promise<JsonObject> {
    return this.dhis2.run((client) => client.organisationUnits.update(uid, payload));
  }

  public remove(uid: string): Promise<JsonObject> {
    return this.dhis2.run((client) => client.organisationUnits.remove(uid));
  }
}
