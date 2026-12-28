import { expectAssignable, expectType } from "tsd";
import {
  Dhis2Client,
  latestClosedPeriod,
  type Dhis2CalendarAdapter,
  type Dhis2ClientConfig,
  type JsonObject,
  type JsonValue,
  type PeriodResult,
  createDhis2Client
} from "dhis2-typescript-client";

const config: Dhis2ClientConfig = {
  baseUrl: "https://play.dhis2.org/dev",
  auth: { type: "pat", token: "token" }
};

const client = createDhis2Client(config);

expectType<Dhis2Client>(client);
expectAssignable<JsonValue>({ foo: "bar", nested: { ok: true } });

interface UserShape extends JsonObject {
  readonly id: string;
  readonly username: string;
}

const userPromise = client.users.get<UserShape>("abc", "id,username");
expectType<Promise<UserShape>>(userPromise);
expectType<Promise<UserShape>>(client.getUser<UserShape>("abc", "id,username"));
expectType<AsyncIterable<UserShape>>(client.getUsers<UserShape>({ fields: "id,username" }));
expectType<Promise<JsonObject>>(client.setDataValue("DE", "202501", "OU", 12, { co: "CO" }));

const calendarAdapter: Dhis2CalendarAdapter = {
  calendarIds: ["custom"],
  toGregorian: (date) => date,
  fromGregorian: (date) => date
};

expectType<PeriodResult>(latestClosedPeriod("Monthly", { calendarId: "custom", calendarAdapter }));
