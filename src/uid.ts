import { Dhis2ValidationError } from "./errors.js";

const DHIS2_UID_PATTERN = /^[A-Za-z][A-Za-z0-9]{10}$/u;

export function isDhis2Uid(value: string): boolean {
  return DHIS2_UID_PATTERN.test(value);
}

export function assertDhis2Uid(value: string, label = "DHIS2 UID"): void {
  if (!isDhis2Uid(value)) {
    throw new Dhis2ValidationError(`${label} must be an 11-character DHIS2 UID starting with a letter.`);
  }
}

export function assertDhis2UidList(values: readonly string[], label = "DHIS2 UID list"): void {
  for (const value of values) {
    assertDhis2Uid(value, label);
  }
}
