import { expectType } from "tsd";
import {
  authFromEnv,
  configFromEnv,
  createDhis2FileLogWriter,
  createDhis2ClientFromEnv,
  loadDhis2Env,
  withDhis2FileLogging,
  type Dhis2EnvConfigOptions,
  type Dhis2LoadEnvResult
} from "dhis2-typescript-client/node";
import { type AuthConfig, type Dhis2Client, type Dhis2ClientConfig, type Dhis2LogWriter } from "dhis2-typescript-client";

const options: Dhis2EnvConfigOptions = {
  env: {
    DHIS2_BASE_URL: "https://example.org",
    DHIS2_PAT: "secret"
  }
};

expectType<AuthConfig>(authFromEnv(options.env));
expectType<Dhis2ClientConfig>(configFromEnv(options));
expectType<Dhis2Client>(createDhis2ClientFromEnv(options));
expectType<Dhis2LoadEnvResult>(loadDhis2Env({ env: {} }));
expectType<Dhis2LogWriter>(createDhis2FileLogWriter("dhis2.log"));
expectType<Dhis2ClientConfig>(withDhis2FileLogging(configFromEnv(options), "dhis2.log"));
