# Security

Report vulnerabilities privately with [GitHub security advisories](https://github.com/Ebed-meleck/dhis2-typescript-client/security/advisories/new). Do not open a public issue. Only the latest release receives fixes.

## How the client protects credentials

- Requests to a server other than `baseUrl` are refused, so credentials are not sent elsewhere.
- Basic authentication over plain HTTP is refused unless you turn the check off.
- Identifiers are encoded, so that they cannot change the endpoint of a request.
- The logging helpers do not write headers or request bodies.

Do not put a personal access token in code that runs in a browser. Anyone who opens the page can read it.
