import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import { migrateLegacyAccountIssuer } from "./legacy-account-migration.ts";

const legacySchema = `
  CREATE TABLE "user" (id TEXT PRIMARY KEY, name TEXT NOT NULL);
  CREATE TABLE session (id TEXT PRIMARY KEY, userId TEXT REFERENCES "user"(id));
  CREATE TABLE account (
    id TEXT PRIMARY KEY,
    issuer TEXT NOT NULL,
    accountId TEXT NOT NULL,
    providerId TEXT NOT NULL,
    userId TEXT REFERENCES "user"(id)
  );
  CREATE UNIQUE INDEX account_issuer_accountId_uidx ON account(issuer, accountId);
  CREATE INDEX account_userId_idx ON account(userId);
  INSERT INTO "user" VALUES ('vault', 'Saved Session Vault');
  INSERT INTO session VALUES ('browser-session', 'vault');
`;

function schema(database: DatabaseSync) {
  return database
    .prepare("SELECT name, sql FROM sqlite_master ORDER BY name")
    .all();
}

describe("legacy Better Auth account issuer migration", () => {
  it("leaves a fresh database and the current account schema unchanged", () => {
    const database = new DatabaseSync(":memory:");
    try {
      migrateLegacyAccountIssuer(database);
      expect(schema(database)).toEqual([]);
      database.exec("CREATE TABLE account (id TEXT PRIMARY KEY)");
      const before = schema(database);
      migrateLegacyAccountIssuer(database);
      expect(schema(database)).toEqual(before);
    } finally {
      database.close();
    }
  });

  it("removes the obsolete constraint once and preserves vaults and sessions", () => {
    const database = new DatabaseSync(":memory:");
    try {
      database.exec(legacySchema);
      migrateLegacyAccountIssuer(database);
      expect(database.prepare("SELECT * FROM session").all()).toEqual([
        { id: "browser-session", userId: "vault" },
      ]);
      expect(database.prepare('SELECT * FROM "user"').all()).toEqual([
        { id: "vault", name: "Saved Session Vault" },
      ]);
      expect(
        database
          .prepare(
            "SELECT 1 FROM pragma_table_info('account') WHERE name = 'issuer'",
          )
          .get(),
      ).toBeUndefined();
      expect(
        database
          .prepare(
            "SELECT 1 FROM sqlite_master WHERE name = 'account_userId_idx'",
          )
          .get(),
      ).toBeDefined();
      const migrated = schema(database);
      migrateLegacyAccountIssuer(database);
      expect(schema(database)).toEqual(migrated);
      database.exec(
        "INSERT INTO account VALUES ('new-account', 'subject', 'provider', 'vault')",
      );
    } finally {
      database.close();
    }
  });

  it("refuses populated legacy accounts without changing their schema or rows", () => {
    const database = new DatabaseSync(":memory:");
    try {
      database.exec(legacySchema);
      database.exec(
        "INSERT INTO account VALUES ('account', 'issuer', 'subject', 'provider', 'vault')",
      );
      const before = schema(database);
      const rows = database.prepare("SELECT * FROM account").all();
      expect(() => migrateLegacyAccountIssuer(database)).toThrow(
        "account records exist",
      );
      expect(schema(database)).toEqual(before);
      expect(database.prepare("SELECT * FROM account").all()).toEqual(rows);
      expect(database.isTransaction).toBe(false);
    } finally {
      database.close();
    }
  });

  it("rolls back index removal when an unexpected schema dependency prevents migration", () => {
    const database = new DatabaseSync(":memory:");
    try {
      database.exec(legacySchema);
      database.exec("CREATE INDEX custom_issuer_idx ON account(issuer)");
      const before = schema(database);
      expect(() => migrateLegacyAccountIssuer(database)).toThrow();
      expect(schema(database)).toEqual(before);
      expect(database.isTransaction).toBe(false);
    } finally {
      database.close();
    }
  });
});
