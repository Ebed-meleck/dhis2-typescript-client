# NestJS Provider Example

This example shows the recommended NestJS shape for `dhis2-typescript-client`.

## Files

- `src/dhis2/dhis2.module.ts`: dynamic module with `forRoot` and `forRootAsync`.
- `src/dhis2/dhis2.service.ts`: facade around `Dhis2Client` with shared error handling.
- `src/dhis2/dhis2-exception.filter.ts`: maps DHIS2 errors to Nest HTTP responses.
- `src/dhis2/dhis2-request.module.ts`: optional request-scoped variant for trusted per-request credentials.
- `src/organisation-units/organisation-units.service.ts`: paged reads and metadata create/update/delete.
- `src/data-values/data-values.service.ts`: single values and data value set import.
- `src/metadata/metadata.service.ts`: validate-before-commit metadata import.
- `src/tracker/tracker.service.ts`: tracker validate/import and event listing.
- `src/app/app.controller.ts`: controller examples.

## Environment

```bash
DHIS2_BASE_URL=https://play.im.dhis2.org/dev
DHIS2_PAT=...
```

Use a server-side PAT for backend jobs and APIs. Do not forward that PAT to public browser code.

## Before production

These controllers have no authentication, to keep the example short. They can change metadata and data values with the rights of the server's token, so protect every route with a guard.
