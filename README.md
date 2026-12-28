# dhis2-typescript-client

[![CI](https://github.com/Ebed-meleck/dhis2-typescript-client/actions/workflows/ci.yml/badge.svg)](https://github.com/Ebed-meleck/dhis2-typescript-client/actions/workflows/ci.yml)
[![License: BSD-3-Clause](https://img.shields.io/badge/license-BSD--3--Clause-blue.svg)](LICENSE)

A typed TypeScript client for the [DHIS2](https://dhis2.org) Web API. It works in Node.js and in browsers, and has no runtime dependency.

- **Typed**: strict types, generics for your own fields, and no `any`.
- **Paging without loops**: `for await` over any list, including tracker lists.
- **Safe by default**: credentials stay on the configured server, and only reads are retried.
- **Clear errors**: DHIS2 conflicts are available as data, not only as text.
- **Code generation**: a command-line tool turns the OpenAPI document of your server into TypeScript types.

> This is an independent community project. It is not an official DHIS2 product. Its design is based on the [DHIS2 Python client](https://github.com/dhis2/dhis2-python-client) by HISP UiO.

If you build an app that runs inside DHIS2, use [`@dhis2/app-runtime`](https://developers.dhis2.org/docs/app-runtime/getting-started/) instead. This client is meant for servers, scripts, integrations and standalone apps.

## Install

The package is not on npm yet. Install it from the GitHub release:

```bash
npm install https://github.com/Ebed-meleck/dhis2-typescript-client/releases/download/v0.1.0/dhis2-typescript-client-0.1.0.tgz
```

It needs Node.js 22 or later, or a modern browser.

## Quickstart

```ts
import { createDhis2Client } from "dhis2-typescript-client";

const client = createDhis2Client({
  baseUrl: "https://play.im.dhis2.org/dev",
  auth: { type: "pat", token: process.env.DHIS2_PAT ?? "" }
});

const info = await client.system.info();
console.log(info.version);

for await (const user of client.users.list({ fields: "id,username", order: "username:asc" })) {
  console.log(user.id, user.username);
}
```

## Authentication

Supported strategies:

- `pat`: sends `Authorization: ApiToken <token>` by default.
- `bearer`: sends `Authorization: Bearer <token>`.
- `basic`: available for local scripts and secured private environments; HTTPS is enforced by default.
- `none` plus `credentials`: useful for browser/session-cookie flows.
- `headers`: static or async custom headers.

Do not embed PAT, Bearer, or Basic credentials in public browser bundles. For browser apps, prefer an authenticated backend proxy or DHIS2 session-cookie integration where appropriate.

Node backends can build configuration directly from environment variables:

```ts
import { createDhis2ClientFromEnv, loadDhis2Env } from "dhis2-typescript-client/node";

loadDhis2Env();
const client = createDhis2ClientFromEnv();
```

Recognized names are `DHIS2_BASE_URL`, `DHIS2_PAT`, `DHIS2_TOKEN`, `DHIS2_BEARER_TOKEN`, `DHIS2_USERNAME`, `DHIS2_PASSWORD`, `DHIS2_DEFAULT_PAGE_SIZE`, `DHIS2_TIMEOUT_MS`, `DHIS2_RETRIES`, and `DHIS2_RETRY_DELAY_MS`.

## Core API

```ts
await client.get("/api/system/info");
await client.post("/api/dataValueSets", { body: payload });
await client.put("/api/dataElements/abc123", { body: payload });
await client.patch("/api/users/abc123", {
  body: [{ op: "replace", path: "/organisationUnits", value: [{ id: "OU_1" }] }],
  headers: { "Content-Type": "application/json-patch+json" }
});
await client.delete("/api/dataValues", { params: { de, pe, ou, co } });
```

DHIS2 query parameters are serialized with repeated keys for arrays and lowercase boolean values:

```ts
await client.analytics.aggregate({
  dx: ["DE_A", "DE_B"],
  pe: "202501",
  ou: "OU_1",
  tableLayout: true
});
```

For health checks and observability:

```ts
const status = await client.checkConnection();

const observed = createDhis2Client({
  baseUrl: process.env.DHIS2_BASE_URL ?? "",
  auth: { type: "pat", token: process.env.DHIS2_PAT ?? "" },
  hooks: {
    onResponse: ({ method, path, status, durationMs }) => {
      console.log(`${method} ${path} -> ${status} in ${durationMs.toFixed(1)}ms`);
    },
    onRetry: ({ path, nextAttempt, delayMs }) => {
      console.warn(`Retrying ${path}; attempt ${nextAttempt} after ${delayMs}ms`);
    }
  }
});
```

Python-style logging can be enabled through composable hooks:

```ts
import { createDhis2Client, withDhis2Logging } from "dhis2-typescript-client";
import { withDhis2FileLogging } from "dhis2-typescript-client/node";

const logged = createDhis2Client(withDhis2Logging({
  baseUrl: process.env.DHIS2_BASE_URL ?? "",
  auth: { type: "pat", token: process.env.DHIS2_PAT ?? "" }
}, {
  level: "INFO",
  format: "json",
  destination: "stdout"
}));

const fileLogged = createDhis2Client(withDhis2FileLogging({
  baseUrl: process.env.DHIS2_BASE_URL ?? "",
  auth: { type: "pat", token: process.env.DHIS2_PAT ?? "" }
}, "dhis2-client.log", {
  level: "INFO",
  format: "text"
}));
```

UID helpers are available for validation before constructing mutation payloads:

```ts
import { assertDhis2Uid, isDhis2Uid } from "dhis2-typescript-client";

if (isDhis2Uid(orgUnitId)) {
  assertDhis2Uid(orgUnitId, "orgUnit");
}
```

## Resources

The v1 SDK includes:

- `system`: `/api/system/info`, system settings.
- `users`: current user, user list/read, safe org-unit scope JSON Patch helpers.
- `organisationUnits`: list/get/create/update/delete, tree helpers, GeoJSON helpers.
- `dataElements` and `dataSets`: metadata CRUD wrappers.
- `dataValues`: single data value and data value set helpers.
- `analytics`: aggregate, raw data, debug SQL, latest-period helper.
- `sharing`: read/set sharing, merge grants, dataset data-write helpers.
- `metadata`: generic CRUD, metadata export/import/validate, schemas, gist, dependency export.
- `tracker`: `/api/tracker` import, validate, list, job status, and delete (sent as an import with the `DELETE` strategy).
- `dataStore` and `userDataStore`: namespaces, keys, values, metadata and query API.
- `openapi`: fetch `/api/openapi.json`.

All methods avoid `any`; unknown or version-specific shapes are represented with `JsonObject`, `JsonValue`, and user-provided generics.

## Python Parity Aliases

The resource API is the preferred TypeScript style, but `Dhis2Client` also exposes migration-friendly aliases that mirror the Python client with camelCase names:

```ts
await client.getSystemInfo();
await client.getUser("USER_UID", "id,username");
await client.createDataElement({ name: "Cases", shortName: "Cases", aggregationType: "SUM", domainType: "AGGREGATE", valueType: "INTEGER" });

for await (const orgUnit of client.getOrganisationUnits({ fields: "id,displayName", level: 2 })) {
  console.log(orgUnit.id);
}

await client.setDataValue("DATA_ELEMENT", "202501", "ORG_UNIT", 42, { co: "CATEGORY_OPTION_COMBO" });
await client.validateMetadata({ dataElements: [] }, { importStrategy: "CREATE_AND_UPDATE" });
await client.validateTracker({ events: [] }, { async: false });
```

See [docs/python-parity.md](docs/python-parity.md) for the migration map.

## Calendar And Period Helpers

DHIS2 period helpers are available without adding date libraries:

```ts
import { latestClosedPeriod, nextPeriodId, periodStartEnd } from "dhis2-typescript-client";

periodStartEnd("2025Q1");
nextPeriodId("202512");

const period = latestClosedPeriod("FinancialApril", {
  today: new Date("2025-05-10T00:00:00Z")
});

console.log(period.periodId); // 2024April
console.log(period.periodRange); // 20240401_20250331
```

The built-in implementation is strict for Gregorian/ISO DHIS2 periods and rejects invalid ids such as `20250230`. Non-Gregorian calendars can be supported by passing a `Dhis2CalendarAdapter` to `calendarYearBounds`, `monthBounds`, or `latestClosedPeriod`; without an adapter, unknown calendars intentionally fall back to Gregorian-style bounds.

## Paging

```ts
for await (const de of client.dataElements.list({ fields: "id,displayName" })) {
  console.log(de.id);
}

const allUsers = await client.fetchAll("/api/users", {
  itemKey: "users",
  maxPages: 20
});
```

`listPaged` streams page by page. `fetchAll` materializes results and accepts `maxPages` as a guard for large DHIS2 instances.

## Metadata And Tracker

Validate before committing when importing metadata or tracker payloads:

```ts
await client.metadata.validate({ dataElements: [] }, { importStrategy: "CREATE_AND_UPDATE" });

await client.tracker.validate(
  { events: [] },
  { reportMode: "FULL", async: false }
);
```

Tracker uses the modern endpoints introduced after the tracker rewrite, including `POST /api/tracker` and `GET /api/tracker/events`.

## Node OpenAPI Codegen

The runtime SDK can fetch the OpenAPI document:

```ts
const openapi = await client.openapi.fetch();
```

Node-only generation is exposed through `dhis2-typescript-client/node` and the CLI:

```bash
DHIS2_BASE_URL=https://play.im.dhis2.org/dev DHIS2_PAT=... \
  pnpm dhis2-ts-client generate-openapi-types --out generated/dhis2-openapi.ts
```

Optional filters:

```bash
dhis2-ts-client generate-openapi-types --path /api/tracker --tag tracker
```

## NestJS

The recommended NestJS pattern is to register one injectable DHIS2 provider, then use it from business services. A complete recipe is available in [docs/nestjs.md](docs/nestjs.md), with runnable-style examples under `examples/nestjs-provider`.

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

Then inject the facade from any service:

```ts
@Injectable()
export class OrganisationUnitsService {
  public constructor(private readonly dhis2: Dhis2Service) {}

  public async findLevel2() {
    return this.dhis2.run(async (client) => {
      const items = [];
      for await (const ou of client.organisationUnits.list({
        level: 2,
        fields: "id,displayName,path"
      })) {
        items.push(ou);
      }
      return items;
    });
  }
}
```

For direct low-level access, inject the token:

```ts
import { Inject, Injectable } from "@nestjs/common";
import { type Dhis2Client } from "dhis2-typescript-client";
import { DHIS2_CLIENT } from "./dhis2/dhis2.constants";

@Injectable()
export class SystemProbeService {
  public constructor(@Inject(DHIS2_CLIENT) private readonly client: Dhis2Client) {}

  public info() {
    return this.client.system.info();
  }
}
```

For mutation workflows, validate before committing:

```ts
@Injectable()
export class MetadataImportService {
  public constructor(private readonly dhis2: Dhis2Service) {}

  public async importMetadata(payload: JsonObject) {
    await this.dhis2.run((client) =>
      client.metadata.validate(payload, {
        importStrategy: "CREATE_AND_UPDATE"
      })
    );

    return this.dhis2.run((client) =>
      client.metadata.import(payload, {
        importMode: "COMMIT",
        importStrategy: "CREATE_AND_UPDATE"
      })
    );
  }
}
```

Register `Dhis2ExceptionFilter` globally or on controllers to map DHIS2 errors into HTTP responses:

```ts
app.useGlobalFilters(new Dhis2ExceptionFilter());
```

Use a singleton server-side PAT for most backend APIs and jobs. Use request-scoped clients only when you intentionally relay trusted per-request DHIS2 credentials.

## Express

```ts
import express from "express";
import { createDhis2Client } from "dhis2-typescript-client";

const app = express();
const dhis2 = createDhis2Client({
  baseUrl: process.env.DHIS2_BASE_URL ?? "",
  auth: { type: "pat", token: process.env.DHIS2_PAT ?? "" }
});

app.get("/system", async (_req, res, next) => {
  try {
    res.json(await dhis2.system.info());
  } catch (error) {
    next(error);
  }
});
```

## Development

```bash
pnpm install
pnpm check      # everything that CI runs
pnpm run docs   # API reference in docs/api
```

See [CONTRIBUTING.md](CONTRIBUTING.md) to propose a change and [SECURITY.md](SECURITY.md) to report a vulnerability.

Integration tests are skipped unless you give them a server:

```bash
DHIS2_BASE_URL=https://play.im.dhis2.org/dev DHIS2_PAT=... pnpm test:integration
```

`pnpm test:integration` also loads `tests/integration/.env`, `tests/.env`, or `.env` when present. Basic auth over HTTP is blocked unless `DHIS2_ALLOW_INSECURE_BASIC=true` is set for a local non-production instance.

The integration tests only read data.

## License

[BSD-3-Clause](LICENSE)
