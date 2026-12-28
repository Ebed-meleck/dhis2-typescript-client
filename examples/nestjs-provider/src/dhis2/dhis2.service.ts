import { BadGatewayException, Inject, Injectable } from "@nestjs/common";
import { Dhis2HttpError, Dhis2TimeoutError, type Dhis2Client } from "dhis2-typescript-client";
import { DHIS2_CLIENT } from "./dhis2.constants";

@Injectable()
export class Dhis2Service {
  public constructor(@Inject(DHIS2_CLIENT) public readonly client: Dhis2Client) {}

  public async run<TResult>(operation: (client: Dhis2Client) => Promise<TResult>): Promise<TResult> {
    try {
      return await operation(this.client);
    } catch (error) {
      if (error instanceof Dhis2HttpError) {
        throw new BadGatewayException({
          message: error.message,
          statusCode: error.statusCode,
          method: error.method,
          path: error.path,
          conflicts: error.conflicts
        });
      }
      if (error instanceof Dhis2TimeoutError) {
        throw new BadGatewayException({
          message: error.message,
          method: error.method,
          path: error.path
        });
      }
      throw error;
    }
  }
}
