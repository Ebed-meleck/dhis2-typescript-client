# NestJS Integration

This recipe shows how to use `dhis2-typescript-client` in a NestJS backend without creating a new DHIS2 client in every service.

## Recommended Shape

Use one singleton provider for backend-to-DHIS2 operations:

```ts
Controller -> Business service -> Dhis2Service -> Dhis2Client
```

This keeps controllers thin, keeps DHIS2 errors in one place, and makes tests easy because the client is injectable.

## Module Setup

Create a NestJS module that exports both the raw `Dhis2Client` token and a small `Dhis2Service` facade.

```ts
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { Dhis2Module } from "./dhis2/dhis2.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    Dhis2Module.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        baseUrl: config.getOrThrow<string>("DHIS2_BASE_URL"),
        auth: { type: "pat", token: config.getOrThrow<string>("DHIS2_PAT") }
      })
    })
  ]
})
export class AppModule {}
```

For scripts, jobs, imports and internal APIs, use a DHIS2 personal access token on the server. Do not expose that token to a browser client.

For smaller NestJS apps, you can also use the Node-only env factory:

```ts
import { Module } from "@nestjs/common";
import { configFromEnv } from "dhis2-typescript-client/node";
import { Dhis2Module } from "./dhis2/dhis2.module";

@Module({
  imports: [Dhis2Module.forRoot(configFromEnv())]
})
export class AppModule {}
```

## Service Usage

Inject `Dhis2Service` when you want shared error handling:

```ts
@Injectable()
export class OrganisationUnitsService {
  public constructor(private readonly dhis2: Dhis2Service) {}

  public async findByLevel(level: number) {
    return this.dhis2.run(async (client) => {
      const items = [];
      for await (const ou of client.organisationUnits.list({ level, fields: "id,displayName,path" })) {
        items.push(ou);
      }
      return items;
    });
  }
}
```

Inject the `DHIS2_CLIENT` token when a service needs direct low-level control:

```ts
@Injectable()
export class SystemProbeService {
  public constructor(@Inject(DHIS2_CLIENT) private readonly client: Dhis2Client) {}

  public info() {
    return this.client.system.info();
  }
}
```

The compatibility aliases are useful when migrating Python workflows into NestJS services:

```ts
@Injectable()
export class DataValuesService {
  public constructor(@Inject(DHIS2_CLIENT) private readonly client: Dhis2Client) {}

  public saveMonthlyValue(input: { de: string; pe: string; ou: string; co: string; value: number }) {
    return this.client.setDataValue(input.de, input.pe, input.ou, input.value, { co: input.co });
  }

  public async importMetadata(payload: JsonObject) {
    await this.client.validateMetadata(payload, { importStrategy: "CREATE_AND_UPDATE" });
    return this.client.importMetadata(payload, {
      importMode: "COMMIT",
      importStrategy: "CREATE_AND_UPDATE"
    });
  }
}
```

## Error Handling

Use `Dhis2ExceptionFilter` globally or at controller level to convert `Dhis2HttpError` into Nest HTTP responses with conflict details preserved.

```ts
app.useGlobalFilters(new Dhis2ExceptionFilter());
```

## Health Checks And Metrics

`checkConnection()` is non-throwing and works well in health endpoints:

```ts
@Get("health/dhis2")
public dhis2Health() {
  return this.dhis2.client.checkConnection();
}
```

Use client hooks for NestJS `Logger`, metrics, tracing, or retry audit:

```ts
Dhis2Module.forRoot({
  baseUrl: process.env.DHIS2_BASE_URL ?? "",
  auth: { type: "pat", token: process.env.DHIS2_PAT ?? "" },
  hooks: {
    onResponse: ({ method, path, status, durationMs }) => {
      Logger.log(`${method} ${path} -> ${status} in ${durationMs.toFixed(1)}ms`, "DHIS2");
    }
  }
});
```

## Request-Scoped Variant

Most backend apps should use one server-side PAT. If you must relay request-specific DHIS2 credentials, create a request-scoped provider that builds the client from trusted request headers. Only do this when your auth model is clear, because each request gets a separate client configuration.

See `examples/nestjs-provider/src/dhis2/dhis2-request.module.ts`.
