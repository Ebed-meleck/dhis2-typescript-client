import { Injectable } from "@nestjs/common";
import { type JsonObject, type TrackerPayload } from "dhis2-typescript-client";
import { Dhis2Service } from "../dhis2/dhis2.service";

@Injectable()
export class TrackerService {
  public constructor(private readonly dhis2: Dhis2Service) {}

  public validate(payload: TrackerPayload): Promise<JsonObject> {
    return this.dhis2.run((client) =>
      client.tracker.validate(payload, {
        reportMode: "FULL",
        async: false
      })
    );
  }

  public async validateAndImport(payload: TrackerPayload): Promise<JsonObject> {
    await this.validate(payload);

    return this.dhis2.run((client) =>
      client.tracker.import(payload, {
        reportMode: "FULL",
        async: false
      })
    );
  }

  public listEvents(program: string, orgUnit: string): Promise<readonly JsonObject[]> {
    return this.dhis2.run(async (client) => {
      const events: JsonObject[] = [];

      for await (const event of client.tracker.getEvents({
        program,
        orgUnit,
        fields: "event,program,orgUnit,occurredAt,status,dataValues[dataElement,value]"
      })) {
        events.push(event);
      }

      return events;
    });
  }
}
