import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from "@nestjs/common";
import { Response } from "express";
import { Dhis2HttpError, Dhis2TimeoutError, Dhis2ValidationError } from "dhis2-typescript-client";

@Catch(Dhis2HttpError, Dhis2TimeoutError, Dhis2ValidationError)
export class Dhis2ExceptionFilter implements ExceptionFilter {
  public catch(error: Dhis2HttpError | Dhis2TimeoutError | Dhis2ValidationError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (error instanceof Dhis2HttpError) {
      response.status(HttpStatus.BAD_GATEWAY).json({
        message: error.message,
        statusCode: error.statusCode,
        method: error.method,
        path: error.path,
        conflicts: error.conflicts
      });
      return;
    }

    response.status(HttpStatus.BAD_GATEWAY).json({
      message: error.message
    });
  }
}
