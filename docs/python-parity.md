# Python Parity

This SDK keeps the TypeScript API idiomatic while preserving a clear migration path from the [DHIS2 Python client](https://github.com/dhis2/dhis2-python-client).

## Main Differences

- Python is synchronous; TypeScript methods are async and list methods return `AsyncIterable`.
- Python methods use `snake_case`; TypeScript compatibility aliases use `camelCase`.
- Python accepts raw dictionaries; TypeScript uses `JsonObject`, `JsonValue`, and generics instead of `any`.
- Python can use optional `convertdate` packages for non-Gregorian calendars; TypeScript stays dependency-free and accepts a pluggable `Dhis2CalendarAdapter`.
- Python configures stdlib logging directly; TypeScript uses composable hooks and provides Node-only file writers.

## Compatibility Map

| Python | TypeScript alias | Preferred TypeScript resource |
| --- | --- | --- |
| `get_system_info()` | `getSystemInfo()` | `client.system.info()` |
| `get_current_user(fields=...)` | `getCurrentUser(fields)` | `client.users.current(fields)` |
| `get_users(**params)` | `getUsers(params)` | `client.users.list(params)` |
| `get_user(uid, fields=...)` | `getUser(uid, fields)` | `client.users.get(uid, fields)` |
| `add_user_org_unit_scopes(uid, ...)` | `addUserOrgUnitScopes(uid, options)` | `client.users.addOrgUnitScopes(uid, options)` |
| `replace_user_org_unit_scopes(uid, ...)` | `replaceUserOrgUnitScopes(uid, scopes)` | `client.users.replaceOrgUnitScopes(uid, scopes)` |
| `remove_user_org_unit_scopes(uid, ...)` | `removeUserOrgUnitScopes(uid, scopes)` | `client.users.removeOrgUnitScopes(uid, scopes)` |
| `add_my_org_unit_scopes(...)` | `addMyOrgUnitScopes(options)` | `client.users.addMyOrgUnitScopes(options)` |
| `replace_my_org_unit_scopes(...)` | `replaceMyOrgUnitScopes(scopes)` | `client.users.replaceMyOrgUnitScopes(scopes)` |
| `remove_my_org_unit_scopes(...)` | `removeMyOrgUnitScopes(scopes)` | `client.users.removeMyOrgUnitScopes(scopes)` |
| `get_organisation_units(**params)` | `getOrganisationUnits(params)` | `client.organisationUnits.list(params)` |
| `get_org_unit(uid, fields=...)` | `getOrgUnit(uid, fields)` | `client.organisationUnits.get(uid, fields)` |
| `create_org_unit(payload)` | `createOrgUnit(payload)` | `client.organisationUnits.create(payload)` |
| `update_org_unit(uid, payload)` | `updateOrgUnit(uid, payload)` | `client.organisationUnits.update(uid, payload)` |
| `delete_org_unit(uid)` | `deleteOrgUnit(uid)` | `client.organisationUnits.remove(uid)` |
| `get_org_unit_tree(root_uid, levels)` | `getOrgUnitTree(rootUid, levels)` | `client.organisationUnits.tree(rootUid, levels)` |
| `get_org_units_geojson(**params)` | `getOrgUnitsGeojson(params)` | `client.organisationUnits.geojson(params)` |
| `get_org_unit_geojson(uid, **params)` | `getOrgUnitGeojson(uid, params)` | `client.organisationUnits.geojsonOne(uid, params)` |
| `get_org_units_geojson_by_level(level, **params)` | `getOrgUnitsGeojsonByLevel(level, params)` | `client.organisationUnits.geojsonByLevel(level, params)` |
| `get_org_unit_children_geojson(parent_uid, **params)` | `getOrgUnitChildrenGeojson(parentUid, params)` | `client.organisationUnits.geojsonChildren(parentUid, params)` |
| `get_org_unit_subtree_geojson(root_uid, **params)` | `getOrgUnitSubtreeGeojson(rootUid, params)` | `client.organisationUnits.geojsonSubtree(rootUid, params)` |
| `get_data_elements(**params)` | `getDataElements(params)` | `client.dataElements.list(params)` |
| `get_data_element(uid, fields=...)` | `getDataElement(uid, fields)` | `client.dataElements.get(uid, fields)` |
| `create_data_element(payload)` | `createDataElement(payload)` | `client.dataElements.create(payload)` |
| `update_data_element(uid, payload)` | `updateDataElement(uid, payload)` | `client.dataElements.update(uid, payload)` |
| `delete_data_element(uid)` | `deleteDataElement(uid)` | `client.dataElements.remove(uid)` |
| `get_data_sets(**params)` | `getDataSets(params)` | `client.dataSets.list(params)` |
| `get_data_set(uid, fields=...)` | `getDataSet(uid, fields)` | `client.dataSets.get(uid, fields)` |
| `create_data_set(payload)` | `createDataSet(payload)` | `client.dataSets.create(payload)` |
| `update_data_set(uid, payload)` | `updateDataSet(uid, payload)` | `client.dataSets.update(uid, payload)` |
| `delete_data_set(uid)` | `deleteDataSet(uid)` | `client.dataSets.remove(uid)` |
| `get_data_value(de, pe, ou, ...)` | `getDataValue(de, pe, ou, options)` | `client.dataValues.get({ de, pe, ou, ...options })` |
| `set_data_value(de, pe, ou, value, ...)` | `setDataValue(de, pe, ou, value, options)` | `client.dataValues.set({ de, pe, ou, ...options }, value)` |
| `delete_data_value(de, pe, ou, ...)` | `deleteDataValue(de, pe, ou, options)` | `client.dataValues.remove({ de, pe, ou, ...options })` |
| `get_data_value_set(params)` | `getDataValueSet(params)` | `client.dataValues.getSet(params)` |
| `post_data_value_set(payload)` | `postDataValueSet(payload)` | `client.dataValues.postSet(payload)` |
| `get_analytics_data(**params)` | `getAnalyticsData(params)` | `client.analytics.aggregate(params)` |
| `analytics.get(table=..., **params)` | `getAnalyticsTable(table, params)` | `client.analytics.get(table, params)` |
| `analytics_latest_period_for_level(de_uid, level)` | `analyticsLatestPeriodForLevel(deUid, level)` | `client.analytics.latestPeriodForLevel(deUid, level)` |
| `get_sharing(object_type, object_id)` | `getSharing(objectType, objectId)` | `client.sharing.get(objectType, objectId)` |
| `set_sharing(object_type, object_id, ...)` | `setSharing(objectType, objectId, options)` | `client.sharing.set(objectType, objectId, options)` |
| `grant_self_access(...)` | `grantSelfAccess(objectType, objectId, access)` | `client.sharing.grantSelfAccess(objectType, objectId, access)` |
| `set_public_access(...)` | `setPublicAccess(objectType, objectId, publicAccess)` | `client.sharing.setPublicAccess(objectType, objectId, publicAccess)` |
| `grant_access(...)` | `grantAccess(objectType, objectId, options)` | `client.sharing.grantAccess(objectType, objectId, options)` |
| `grant_self_data_write_on_dataset(dataset_id)` | `grantSelfDataWriteOnDataset(datasetId)` | `client.sharing.grantSelfDataWriteOnDataset(datasetId)` |
| `set_dataset_data_write(dataset_id, ...)` | `setDatasetDataWrite(datasetId, options)` | `client.sharing.setDatasetDataWrite(datasetId, options)` |

## Settings And Logging

| Python | TypeScript |
| --- | --- |
| `ClientSettings(base_url=..., token=...)` | `Dhis2ClientConfig` or `configFromEnv()` |
| `_env.load_dotenv()` in integration helpers | `loadDhis2Env()` from `dhis2-typescript-client/node` |
| `log_level="INFO"` | `withDhis2Logging(config, { level: "INFO" })` |
| `log_format="json"` | `withDhis2Logging(config, { format: "json" })` |
| `log_destination="stdout"` | `withDhis2Logging(config, { destination: "stdout" })` |
| `log_destination="/path/file.log"` | `withDhis2FileLogging(config, "/path/file.log")` from `dhis2-typescript-client/node` |

## Calendar Parity

The TypeScript package includes `periodStartEnd`, `nextPeriodId`, `periodKey`, `calendarYearBounds`, `calendarYearBoundsFor`, `monthBounds`, `quarterBounds`, `sixMonthlyBounds`, and `latestClosedPeriod`.

For non-Gregorian calendars, provide an adapter:

```ts
import { latestClosedPeriod, type Dhis2CalendarAdapter } from "dhis2-typescript-client";

const adapter: Dhis2CalendarAdapter = {
  calendarIds: ["ethiopian"],
  toGregorian: ({ year, month, day }) => convertToGregorian(year, month, day),
  fromGregorian: ({ year, month, day }) => convertFromGregorian(year, month, day)
};

const period = latestClosedPeriod("Monthly", {
  calendarId: "ethiopian",
  calendarAdapter: adapter
});
```

## Enriched Beyond Python

- Metadata CRUD, export, import, and validate helpers.
- Modern tracker `/api/tracker` import, validate, list, job report, and delete helpers.
- Data store and user data store CRUD/query helpers.
- OpenAPI fetching and Node-only type generation CLI.
- Universal Fetch runtime for Node, NestJS, Express, workers, and browsers.
- Retry, timeout, hooks, strict error classes, secret redaction, and `checkConnection()`.
- Type tests with `tsd`, generated API docs with Typedoc, and NestJS provider examples.
