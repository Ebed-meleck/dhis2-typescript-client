import { Dhis2ValidationError } from "../errors.js";
import { getRecordArray, getString } from "../guards.js";
import { pathSegment } from "../params.js";
import type { Dhis2Client } from "../client.js";
import type { IdentifiableObject, JsonObject, QueryParams } from "../types.js";
import { Resource } from "./resource.js";

export interface UserOrgUnitScopes {
  readonly capture?: readonly string[] | undefined;
  readonly view?: readonly string[] | undefined;
  readonly tei?: readonly string[] | undefined;
}

export interface AddUserOrgUnitScopesOptions extends UserOrgUnitScopes {
  readonly dedupe?: boolean | undefined;
}

interface JsonPatchOperation extends JsonObject {
  readonly op: "add" | "replace" | "remove";
  readonly path: string;
  readonly value?: JsonObject | readonly JsonObject[] | undefined;
}

const SCOPE_PATHS = {
  capture: "/organisationUnits",
  view: "/dataViewOrganisationUnits",
  tei: "/teiSearchOrganisationUnits"
} as const;

export class UsersResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public current<TUser extends JsonObject = JsonObject>(fields?: string): Promise<TUser> {
    return super.apiGet<TUser>("/api/me", fields ? { fields } : undefined);
  }

  public list<TUser extends IdentifiableObject = IdentifiableObject>(params?: QueryParams): AsyncIterable<TUser> {
    return super.apiList<TUser>("/api/users", { params, itemKey: "users" });
  }

  public get<TUser extends JsonObject = JsonObject>(uid: string, fields?: string): Promise<TUser> {
    return super.apiGet<TUser>(`/api/users/${pathSegment(uid)}`, fields ? { fields } : undefined);
  }

  public async addOrgUnitScopes<TResponse = JsonObject>(
    uid: string,
    options: AddUserOrgUnitScopesOptions
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    const dedupe = options.dedupe ?? true;
    const operations: JsonPatchOperation[] = [];
    const existing = dedupe
      ? await this.get<JsonObject>(uid, "organisationUnits[id],dataViewOrganisationUnits[id],teiSearchOrganisationUnits[id]")
      : {};

    appendAddOperations(operations, SCOPE_PATHS.capture, options.capture, dedupe ? ids(existing, "organisationUnits") : new Set());
    appendAddOperations(operations, SCOPE_PATHS.view, options.view, dedupe ? ids(existing, "dataViewOrganisationUnits") : new Set());
    appendAddOperations(operations, SCOPE_PATHS.tei, options.tei, dedupe ? ids(existing, "teiSearchOrganisationUnits") : new Set());

    if (operations.length === 0) {
      return { status: "NOOP" };
    }
    return super.apiPatch<TResponse, readonly JsonPatchOperation[]>(`/api/users/${pathSegment(uid)}`, operations, undefined, {
      "Content-Type": "application/json-patch+json"
    });
  }

  public replaceOrgUnitScopes<TResponse = JsonObject>(
    uid: string,
    scopes: UserOrgUnitScopes
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    const operations: JsonPatchOperation[] = [];
    if (scopes.capture !== undefined) {
      operations.push({ op: "replace", path: SCOPE_PATHS.capture, value: idsToObjects(scopes.capture) });
    }
    if (scopes.view !== undefined) {
      operations.push({ op: "replace", path: SCOPE_PATHS.view, value: idsToObjects(scopes.view) });
    }
    if (scopes.tei !== undefined) {
      operations.push({ op: "replace", path: SCOPE_PATHS.tei, value: idsToObjects(scopes.tei) });
    }
    if (operations.length === 0) {
      return Promise.resolve({ status: "NOOP" });
    }
    return super.apiPatch<TResponse, readonly JsonPatchOperation[]>(`/api/users/${pathSegment(uid)}`, operations, undefined, {
      "Content-Type": "application/json-patch+json"
    });
  }

  public async removeOrgUnitScopes<TResponse = JsonObject>(
    uid: string,
    scopes: UserOrgUnitScopes
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    const current = await this.get<JsonObject>(uid, "organisationUnits[id],dataViewOrganisationUnits[id],teiSearchOrganisationUnits[id]");
    const operations: JsonPatchOperation[] = [];
    if (scopes.capture && scopes.capture.length > 0) {
      operations.push({ op: "replace", path: SCOPE_PATHS.capture, value: withoutIds(current, "organisationUnits", scopes.capture) });
    }
    if (scopes.view && scopes.view.length > 0) {
      operations.push({ op: "replace", path: SCOPE_PATHS.view, value: withoutIds(current, "dataViewOrganisationUnits", scopes.view) });
    }
    if (scopes.tei && scopes.tei.length > 0) {
      operations.push({ op: "replace", path: SCOPE_PATHS.tei, value: withoutIds(current, "teiSearchOrganisationUnits", scopes.tei) });
    }
    if (operations.length === 0) {
      return { status: "NOOP" };
    }
    return super.apiPatch<TResponse, readonly JsonPatchOperation[]>(`/api/users/${pathSegment(uid)}`, operations, undefined, {
      "Content-Type": "application/json-patch+json"
    });
  }

  public async addMyOrgUnitScopes<TResponse = JsonObject>(
    options: AddUserOrgUnitScopesOptions
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    return this.addOrgUnitScopes<TResponse>(await this.meId(), options);
  }

  public async replaceMyOrgUnitScopes<TResponse = JsonObject>(
    scopes: UserOrgUnitScopes
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    return this.replaceOrgUnitScopes<TResponse>(await this.meId(), scopes);
  }

  public async removeMyOrgUnitScopes<TResponse = JsonObject>(
    scopes: UserOrgUnitScopes
  ): Promise<TResponse | { readonly status: "NOOP" }> {
    return this.removeOrgUnitScopes<TResponse>(await this.meId(), scopes);
  }

  private async meId(): Promise<string> {
    const me = await this.current<JsonObject>("id");
    const id = typeof me.id === "string" ? me.id : undefined;
    if (!id) {
      throw new Dhis2ValidationError("Could not resolve current user id from /api/me.");
    }
    return id;
  }
}

function ids(record: JsonObject, key: string): Set<string> {
  return new Set(
    getRecordArray(record, key)
      .map((item) => getString(item, "id"))
      .filter((id): id is string => typeof id === "string")
  );
}

function idsToObjects(values: readonly string[]): readonly JsonObject[] {
  return values.map((id) => ({ id }));
}

function appendAddOperations(
  operations: JsonPatchOperation[],
  path: string,
  values: readonly string[] | undefined,
  existing: Set<string>
): void {
  for (const id of values ?? []) {
    if (existing.has(id)) {
      continue;
    }
    operations.push({ op: "add", path: `${path}/-`, value: { id } });
  }
}

function withoutIds(record: JsonObject, key: string, removeIds: readonly string[]): readonly JsonObject[] {
  const remove = new Set(removeIds);
  const seen = new Set<string>();
  const kept: JsonObject[] = [];
  for (const item of getRecordArray(record, key)) {
    const id = getString(item, "id");
    if (!id || remove.has(id) || seen.has(id)) {
      continue;
    }
    kept.push({ id });
    seen.add(id);
  }
  return kept;
}
