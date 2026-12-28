import { Injectable } from "@nestjs/common";
import { type ImportStrategy, type JsonObject } from "dhis2-typescript-client";
import { Dhis2Service } from "../dhis2/dhis2.service";

@Injectable()
export class MetadataService {
  public constructor(private readonly dhis2: Dhis2Service) {}

  public validate(payload: JsonObject, importStrategy: ImportStrategy = "CREATE_AND_UPDATE"): Promise<JsonObject> {
    return this.dhis2.run((client) =>
      client.metadata.validate(payload, {
        importStrategy
      })
    );
  }

  public async validateAndCommit(payload: JsonObject): Promise<JsonObject> {
    await this.validate(payload);

    return this.dhis2.run((client) =>
      client.metadata.import(payload, {
        importMode: "COMMIT",
        importStrategy: "CREATE_AND_UPDATE"
      })
    );
  }

  public schemas(): Promise<JsonObject> {
    return this.dhis2.run((client) => client.metadata.schemas());
  }
}
