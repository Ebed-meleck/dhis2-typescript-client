import { Inject, Module, Provider, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { Request } from "express";
import { createDhis2Client, type Dhis2Client } from "dhis2-typescript-client";
import { DHIS2_REQUEST_CLIENT } from "./dhis2.constants";

const requestClientProvider: Provider<Dhis2Client> = {
  provide: DHIS2_REQUEST_CLIENT,
  scope: Scope.REQUEST,
  inject: [REQUEST],
  useFactory: (request: Request): Dhis2Client => {
    const authorization = request.header("authorization");

    return createDhis2Client({
      baseUrl: process.env.DHIS2_BASE_URL ?? "",
      headers: authorization ? { Authorization: authorization } : {},
      credentials: "include"
    });
  }
};

@Module({
  providers: [requestClientProvider],
  exports: [DHIS2_REQUEST_CLIENT]
})
export class Dhis2RequestModule {}
