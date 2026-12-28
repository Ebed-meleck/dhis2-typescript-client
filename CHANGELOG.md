# Changelog

This project follows [Semantic Versioning](https://semver.org). Before version 1.0, a minor version can contain breaking changes.

## 0.1.0 - 2026-12-28

First public release.

- Typed client for metadata, organisation units, data values, analytics, tracker, data store, sharing and users.
- Paging with async iterators, including tracker responses without a page count and the DHIS2 2.40 format.
- Retries for reads, timeouts, cancellation, request hooks and structured errors.
- DHIS2 period helpers.
- Command-line tool that turns the DHIS2 OpenAPI document into TypeScript types.
- Safe defaults: credentials stay on the configured server, and sharing gives no public access unless asked.
