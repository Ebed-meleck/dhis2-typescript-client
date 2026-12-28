# Contributing

Bug reports and pull requests are welcome. For a large change, open an issue first so that we can agree on the approach.

## Set up

You need Node.js 22 or later and pnpm.

```bash
pnpm install
pnpm check
```

`pnpm check` runs everything that CI runs: type checking, lint, unit tests with coverage, build, type tests and package checks.

## Pull requests

- Add a test that fails without your change.
- Keep the runtime free of dependencies.
- Do not use `any`. The lint rules reject it.
- Add a line to `CHANGELOG.md` under "Unreleased".
- Check the DHIS2 documentation or OpenAPI document before you add an endpoint, and say in the pull request which versions support it.

## Integration tests

They only read data, and they are skipped unless you set `DHIS2_BASE_URL` and credentials:

```bash
DHIS2_BASE_URL=https://your-test-server DHIS2_PAT=... pnpm test:integration
```

Use a test server. Never commit credentials or health data.
