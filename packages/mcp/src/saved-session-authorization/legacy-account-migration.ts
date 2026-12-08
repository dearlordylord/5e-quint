import type { DatabaseSync } from "node:sqlite";

export function migrateLegacyAccountIssuer(database: DatabaseSync): void {
  database.exec("BEGIN IMMEDIATE");
  try {
    const requiredIssuer = database
      .prepare(
        `SELECT 1 FROM pragma_table_info('account') WHERE name = 'issuer' AND "notnull" = 1`,
      )
      .get();
    if (requiredIssuer !== undefined) {
      if (
        database.prepare('SELECT 1 FROM "account" LIMIT 1').get() !== undefined
      ) {
        throw new Error(
          "Cannot migrate legacy account issuer while account records exist; review provider identities before upgrading",
        );
      }
      database.exec(`
        DROP INDEX IF EXISTS "account_issuer_accountId_uidx";
        ALTER TABLE "account" DROP COLUMN "issuer";
      `);
    }
    database.exec("COMMIT");
  } catch (cause) {
    database.exec("ROLLBACK");
    throw cause;
  }
}
