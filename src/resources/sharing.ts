import { Dhis2ValidationError } from "../errors.js";
import { getRecord, getRecordArray, getString } from "../guards.js";
import type { Dhis2Client } from "../client.js";
import type { JsonObject } from "../types.js";
import { Resource } from "./resource.js";

export const DATA_READ = "rwr-----";
export const DATA_WRITE = "rwrw----";
export const META_READ = "r-------";
export const META_WRITE = "rw------";
export const NO_ACCESS = "--------";

export type KnownAccessMask =
  | typeof DATA_READ
  | typeof DATA_WRITE
  | typeof META_READ
  | typeof META_WRITE
  | typeof NO_ACCESS;
export type AccessMask = KnownAccessMask | (string & Record<never, never>);

export interface SharingDefaults {
  readonly publicAccess?: AccessMask | undefined;
  readonly allowPublicAccess?: boolean | undefined;
  readonly allowExternalAccess?: boolean | undefined;
}

export interface AccessGrant {
  readonly id: string;
  readonly access: AccessMask;
}

export interface SharingObject extends JsonObject {
  readonly publicAccess?: string | undefined;
  readonly userAccesses?: readonly JsonObject[] | undefined;
  readonly userGroupAccesses?: readonly JsonObject[] | undefined;
}

const DEFAULTS = {
  publicAccess: NO_ACCESS,
  allowPublicAccess: true,
  allowExternalAccess: false,
} as const;

export class SharingResource extends Resource {
  public constructor(client: Dhis2Client) {
    super(client);
  }

  public get<TResponse extends JsonObject = JsonObject>(
    objectType: string,
    objectId: string,
  ): Promise<TResponse> {
    return super.apiGet<TResponse>("/api/sharing", {
      type: objectType,
      id: objectId,
    });
  }

  public set<TResponse = JsonObject>(
    objectType: string,
    objectId: string,
    options: SharingDefaults & {
      readonly userAccesses?: readonly AccessGrant[];
      readonly userGroupAccesses?: readonly AccessGrant[];
    } = {},
  ): Promise<TResponse> {
    const body = buildSharingBody({
      publicAccess: options.publicAccess ?? DEFAULTS.publicAccess,
      userAccesses: grantsToJson(options.userAccesses),
      userGroupAccesses: grantsToJson(options.userGroupAccesses),
      allowPublicAccess:
        options.allowPublicAccess ?? DEFAULTS.allowPublicAccess,
      allowExternalAccess:
        options.allowExternalAccess ?? DEFAULTS.allowExternalAccess,
    });
    return this.postSharing<TResponse>(objectType, objectId, body);
  }

  public async grantSelfAccess<TResponse = JsonObject>(
    objectType: string,
    objectId: string,
    access: AccessMask = DATA_WRITE,
    options: SharingDefaults = {},
  ): Promise<TResponse> {
    const me = await super.apiGet<JsonObject>("/api/me", { fields: "id" });
    const meId = typeof me.id === "string" ? me.id : undefined;
    if (!meId) {
      throw new Dhis2ValidationError(
        "Could not resolve current user id from /api/me.",
      );
    }
    return this.grantAccess<TResponse>(objectType, objectId, {
      userIds: [meId],
      access,
      keepPublic: true,
      ...options,
    });
  }

  public async setPublicAccess<TResponse = JsonObject>(
    objectType: string,
    objectId: string,
    publicAccess: AccessMask,
    defaults: SharingDefaults = {},
  ): Promise<TResponse> {
    const current = await this.currentObject(objectType, objectId);
    const body = buildSharingBody({
      publicAccess,
      userAccesses: jsonObjects(getRecordArray(current, "userAccesses")),
      userGroupAccesses: jsonObjects(
        getRecordArray(current, "userGroupAccesses"),
      ),
      allowPublicAccess:
        defaults.allowPublicAccess ?? DEFAULTS.allowPublicAccess,
      allowExternalAccess:
        defaults.allowExternalAccess ?? DEFAULTS.allowExternalAccess,
    });
    return this.postSharing<TResponse>(objectType, objectId, body);
  }

  public async grantAccess<TResponse = JsonObject>(
    objectType: string,
    objectId: string,
    options: SharingDefaults & {
      readonly userIds?: readonly string[];
      readonly userGroupIds?: readonly string[];
      readonly access?: AccessMask;
      readonly keepPublic?: boolean;
    },
  ): Promise<TResponse> {
    const access = options.access ?? DATA_WRITE;
    const current = await this.currentObject(objectType, objectId);
    const publicAccess =
      options.keepPublic === false
        ? NO_ACCESS
        : (options.publicAccess ??
          getString(current, "publicAccess") ??
          DEFAULTS.publicAccess);
    const body = buildSharingBody({
      publicAccess,
      userAccesses: mergeAccesses(
        getRecordArray(current, "userAccesses"),
        mapIds(options.userIds, access),
      ),
      userGroupAccesses: mergeAccesses(
        getRecordArray(current, "userGroupAccesses"),
        mapIds(options.userGroupIds, access),
      ),
      allowPublicAccess:
        options.allowPublicAccess ?? DEFAULTS.allowPublicAccess,
      allowExternalAccess:
        options.allowExternalAccess ?? DEFAULTS.allowExternalAccess,
    });
    return this.postSharing<TResponse>(objectType, objectId, body);
  }

  public grantSelfDataWriteOnDataset<TResponse = JsonObject>(
    datasetId: string,
    access: AccessMask = DATA_WRITE,
  ): Promise<TResponse> {
    return this.grantSelfAccess<TResponse>("dataSet", datasetId, access);
  }

  public async setDatasetDataWrite<TResponse = JsonObject>(
    datasetId: string,
    options: SharingDefaults & {
      readonly userIds?: readonly string[];
      readonly userGroupIds?: readonly string[];
    } = {},
  ): Promise<TResponse> {
    const current = await this.currentObject("dataSet", datasetId);
    const body = buildSharingBody({
      publicAccess:
        options.publicAccess ??
        getString(current, "publicAccess") ??
        DEFAULTS.publicAccess,
      userAccesses: mergeAccesses(
        getRecordArray(current, "userAccesses"),
        mapIds(options.userIds, DATA_WRITE),
      ),
      userGroupAccesses: mergeAccesses(
        getRecordArray(current, "userGroupAccesses"),
        mapIds(options.userGroupIds, DATA_WRITE),
      ),
      allowPublicAccess:
        options.allowPublicAccess ?? DEFAULTS.allowPublicAccess,
      allowExternalAccess:
        options.allowExternalAccess ?? DEFAULTS.allowExternalAccess,
    });
    return this.postSharing<TResponse>("dataSet", datasetId, body);
  }

  private async currentObject(
    objectType: string,
    objectId: string,
  ): Promise<Record<string, unknown>> {
    const response = await this.get<JsonObject>(objectType, objectId);
    const object = getRecord(response, "object");
    return object ?? {};
  }

  private postSharing<TResponse>(
    objectType: string,
    objectId: string,
    body: JsonObject,
  ): Promise<TResponse> {
    return super.apiPost<TResponse>("/api/sharing", body, {
      type: objectType,
      id: objectId,
    });
  }
}

function buildSharingBody(options: {
  readonly publicAccess: AccessMask;
  readonly userAccesses: readonly JsonObject[];
  readonly userGroupAccesses: readonly JsonObject[];
  readonly allowPublicAccess: boolean;
  readonly allowExternalAccess: boolean;
}): JsonObject {
  return {
    meta: {
      allowPublicAccess: options.allowPublicAccess,
      allowExternalAccess: options.allowExternalAccess,
    },
    object: {
      publicAccess: options.publicAccess,
      userAccesses: options.userAccesses,
      userGroupAccesses: options.userGroupAccesses,
    },
  };
}

function grantsToJson(
  grants: readonly AccessGrant[] | undefined,
): readonly JsonObject[] {
  return (grants ?? []).map((grant) => ({
    id: grant.id,
    access: grant.access,
  }));
}

function mapIds(
  ids: readonly string[] | undefined,
  access: AccessMask,
): Readonly<Record<string, AccessMask>> {
  const result: Record<string, AccessMask> = {};
  for (const id of ids ?? []) {
    result[id] = access;
  }
  return result;
}

function mergeAccesses(
  current: readonly Record<string, unknown>[],
  updates: Readonly<Record<string, AccessMask>>,
): readonly JsonObject[] {
  const merged: Record<string, AccessMask> = {};
  for (const access of current) {
    const id = getString(access, "id");
    if (!id) {
      continue;
    }
    merged[id] = getString(access, "access") ?? DATA_READ;
  }
  for (const [id, access] of Object.entries(updates)) {
    merged[id] = access;
  }
  return Object.entries(merged).map(([id, access]) => ({ id, access }));
}

function jsonObjects(
  records: readonly Record<string, unknown>[],
): readonly JsonObject[] {
  return records.map((record) => record as JsonObject);
}
