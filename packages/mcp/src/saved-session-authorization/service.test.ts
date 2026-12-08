import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { NonNegativeInteger } from "@dnd/shared/types";
import { ManagedRuntime, Schema } from "effect";
import { describe, expect, it } from "vitest";

import {
  SavedSessionAuthorization,
  savedSessionAuthorizationLayer,
} from "./service.ts";
import { AuthorizationServerOriginSchema } from "../public-origin.ts";
import { applySavedSessionAuthorizationBackpressure } from "./capacity.ts";

describe("credential-free Better Auth database admission", () => {
  it("preserves an existing vault session across the 1.7.2 issuer cleanup and repeat startup", async () => {
    const scratchDirectory = await mkdtemp(
      join(tmpdir(), "dnd-better-auth-upgrade-"),
    );
    const origin = Schema.decodeUnknownSync(AuthorizationServerOriginSchema)(
      "http://127.0.0.1:9878",
    );
    const configuration = {
      authorizationServerOrigin: origin,
      databasePath: join(scratchDirectory, "auth.sqlite"),
      resource: new URL("/mcp", origin),
      secret: "saved-session-upgrade-secret-32-characters",
    };
    const sessionIdentity = Schema.Struct({
      user: Schema.Struct({ id: Schema.String }),
    });
    const creatingRuntime = ManagedRuntime.make(
      savedSessionAuthorizationLayer(configuration),
    );
    try {
      const service = await creatingRuntime.runPromise(
        SavedSessionAuthorization,
      );
      const created = await creatingRuntime.runPromise(
        service.handle(
          new Request(new URL("/api/auth/sign-in/anonymous", origin), {
            method: "POST",
            headers: {
              "content-type": "application/json",
              origin: origin.origin,
            },
            body: "{}",
          }),
        ),
      );
      expect(created.status).toBe(200);
      const original = Schema.decodeUnknownSync(sessionIdentity)(
        await created.json(),
      );
      const cookie = created.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");
      await creatingRuntime.dispose();
      const legacyDatabase = new DatabaseSync(configuration.databasePath);
      try {
        expect(
          legacyDatabase.prepare("SELECT 1 FROM account LIMIT 1").get(),
        ).toBeUndefined();
        legacyDatabase.exec(`
          DROP TABLE account;
          CREATE TABLE account (
            id TEXT NOT NULL PRIMARY KEY, issuer TEXT NOT NULL,
            accountId TEXT NOT NULL, providerId TEXT NOT NULL,
            userId TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
            accessToken TEXT, refreshToken TEXT, idToken TEXT,
            accessTokenExpiresAt DATE, refreshTokenExpiresAt DATE,
            scope TEXT, password TEXT, createdAt DATE NOT NULL, updatedAt DATE NOT NULL
          );
          CREATE INDEX account_userId_idx ON account(userId);
          CREATE UNIQUE INDEX account_issuer_accountId_uidx ON account(issuer, accountId);
        `);
      } finally {
        legacyDatabase.close();
      }
      for (const startup of [1, 2]) {
        const reopenedRuntime = ManagedRuntime.make(
          savedSessionAuthorizationLayer(configuration),
        );
        try {
          const reopened = await reopenedRuntime.runPromise(
            SavedSessionAuthorization,
          );
          const response = await reopenedRuntime.runPromise(
            reopened.handle(
              new Request(new URL("/api/auth/get-session", origin), {
                headers: { cookie },
              }),
            ),
          );
          expect(response.status, `startup ${startup}`).toBe(200);
          expect(
            Schema.decodeUnknownSync(sessionIdentity)(await response.json()),
          ).toEqual(original);
        } finally {
          await reopenedRuntime.dispose();
        }
      }
    } finally {
      await creatingRuntime.dispose();
      await rm(scratchDirectory, { recursive: true });
    }
  }, 20_000);

  it("reopens anonymous-only data and rejects a non-anonymous user", async () => {
    const scratchDirectory = await mkdtemp(
      join(tmpdir(), "dnd-better-auth-admission-"),
    );
    const databasePath = join(scratchDirectory, "auth.sqlite");
    const origin = Schema.decodeUnknownSync(AuthorizationServerOriginSchema)(
      "http://127.0.0.1:9878",
    );
    const configuration = {
      authorizationServerOrigin: origin,
      databasePath,
      resource: new URL("/mcp", origin),
      secret: "saved-session-admission-secret-32-characters",
    } as const;

    try {
      const creatingRuntime = ManagedRuntime.make(
        savedSessionAuthorizationLayer(configuration),
      );
      const service = await creatingRuntime.runPromise(
        SavedSessionAuthorization,
      );
      const created = await creatingRuntime.runPromise(
        service.handle(
          new Request(new URL("/api/auth/sign-in/anonymous", origin), {
            method: "POST",
            headers: {
              "content-type": "application/json",
              origin: origin.origin,
            },
            body: JSON.stringify({}),
          }),
        ),
      );
      expect(created.status).toBe(200);

      const capacityDatabase = new DatabaseSync(databasePath);
      const capacityResponse = applySavedSessionAuthorizationBackpressure(
        capacityDatabase,
        new Request(new URL("/api/auth/sign-in/anonymous", origin), {
          method: "POST",
        }),
        {
          anonymousVaults: NonNegativeInteger(1),
          oauthClients: NonNegativeInteger(10),
          retainedRecords: NonNegativeInteger(100),
        },
      );
      expect(capacityResponse?.status).toBe(503);
      expect(capacityResponse?.headers.get("retry-after")).toBe("60");
      for (const path of [
        "/api/auth/oauth2/consent",
        "/api/auth/oauth2/token",
      ]) {
        expect(
          applySavedSessionAuthorizationBackpressure(
            capacityDatabase,
            new Request(new URL(path, origin), { method: "POST" }),
            {
              anonymousVaults: NonNegativeInteger(1),
              oauthClients: NonNegativeInteger(10),
              retainedRecords: NonNegativeInteger(1),
            },
          ),
          `${path} must remain available to an existing vault at admission capacity`,
        ).toBeUndefined();
      }
      capacityDatabase.close();
      await creatingRuntime.dispose();

      const legacyDatabase = new DatabaseSync(databasePath);
      legacyDatabase
        .prepare(
          `UPDATE "user" SET "email" = 'temp-legacy-vault@anonymous.invalid'`,
        )
        .run();
      legacyDatabase.close();

      const anonymousOnlyRuntime = ManagedRuntime.make(
        savedSessionAuthorizationLayer(configuration),
      );
      await expect(
        anonymousOnlyRuntime.runPromise(SavedSessionAuthorization),
      ).resolves.toBeDefined();
      await anonymousOnlyRuntime.dispose();

      const database = new DatabaseSync(databasePath);
      const migrated = database.prepare('SELECT "email" FROM "user"').get();
      expect(migrated?.email).toBe(
        "saved-session-vault-legacy-vault@vault.dnd-oracle.apps.loskutoff.com",
      );
      database
        .prepare(
          `UPDATE "user" SET "email" = 'saved-session-vault-existing@anonymous.invalid'`,
        )
        .run();
      database.close();

      const existingLabelRuntime = ManagedRuntime.make(
        savedSessionAuthorizationLayer(configuration),
      );
      await expect(
        existingLabelRuntime.runPromise(SavedSessionAuthorization),
      ).resolves.toBeDefined();
      await existingLabelRuntime.dispose();

      const normalizedDatabase = new DatabaseSync(databasePath);
      const normalized = normalizedDatabase
        .prepare('SELECT "email" FROM "user"')
        .get();
      expect(normalized?.email).toBe(
        "saved-session-vault-existing@vault.dnd-oracle.apps.loskutoff.com",
      );
      normalizedDatabase.prepare('UPDATE "user" SET "isAnonymous" = 0').run();
      normalizedDatabase.close();

      const rejectingRuntime = ManagedRuntime.make(
        savedSessionAuthorizationLayer(configuration),
      );
      await expect(
        rejectingRuntime.runPromise(SavedSessionAuthorization),
      ).rejects.toThrow("requires a database containing only anonymous users");
      await rejectingRuntime.dispose();
    } finally {
      await rm(scratchDirectory, { recursive: true });
    }
  }, 20_000);
});
