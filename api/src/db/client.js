import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { AsyncLocalStorage } from "node:async_hooks";
import { sql } from "drizzle-orm";
import * as schema from "./schema.js";

const databaseContext = new AsyncLocalStorage();
let database;
let pool;
let mocked = false;

function createMockQueryBuilder(resolvedValue = []) {
  const proxy = new Proxy(() => proxy, {
    get(_target, prop) {
      if (prop === "then") {
        return (onFulfilled, onRejected) =>
          Promise.resolve(resolvedValue).then(onFulfilled, onRejected);
      }
      if (prop === "catch") {
        return (onRejected) => Promise.resolve(resolvedValue).catch(onRejected);
      }
      if (prop === "finally") {
        return (onFinally) => Promise.resolve(resolvedValue).finally(onFinally);
      }
      return () => proxy;
    },
    apply() {
      return proxy;
    },
  });
  return proxy;
}

function createMockDatabase() {
  const noOpModel = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    create: async (d) => d?.data ?? {},
    update: async (d) => d?.data ?? {},
    delete: async () => ({}),
  };
  const mockDb = {
    execute: async () => ({ rows: [] }),
    transaction: async (callback) => callback(mockDb),
    query: new Proxy({}, { get: () => noOpModel }),
    select: () => createMockQueryBuilder([]),
    selectDistinct: () => createMockQueryBuilder([]),
    insert: () => createMockQueryBuilder([]),
    update: () => createMockQueryBuilder([]),
    delete: () => createMockQueryBuilder([]),
    with: () => createMockQueryBuilder([]),
  };
  return mockDb;
}

export function isDatabaseMocked() {
  return mocked;
}

export function summarizeDatabaseError(error) {
  const code = error?.code || error?.cause?.code;
  if (code) return `database error (${code})`;
  const message = String(error?.cause?.message || error?.message || "").trim();
  if (!message || message.startsWith("Failed query:")) {
    return "database endpoint unreachable";
  }
  return message.split("\n")[0].slice(0, 120);
}

export function activateMockDatabase(reason, { silent = false } = {}) {
  if (!mocked && !silent) {
    console.info(
      `[AI Studio] Database mock active (${reason || "mock active"})`,
    );
  }
  mocked = true;
  database = createMockDatabase();
  return database;
}

export function getDatabase() {
  const requestDatabase = databaseContext.getStore()?.database;
  if (requestDatabase) return requestDatabase;

  if (database) return database;

  if (!process.env.DATABASE_URL) {
    return activateMockDatabase("DATABASE_URL not configured");
  }

  try {
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    database = drizzle({ client: pool, schema });
    return database;
  } catch (error) {
    return activateMockDatabase(summarizeDatabaseError(error));
  }
}

export function withDatabaseContext(requestDatabase, callback) {
  const parentContext = databaseContext.getStore();
  return databaseContext.run(
    {
      database: requestDatabase,
      rls: parentContext?.rls ?? {},
    },
    callback,
  );
}

export async function setDatabaseRlsContext(update) {
  if (mocked) return;
  const context = databaseContext.getStore();
  if (!context) {
    throw new Error(
      "RLS context can only be set within a request transaction.",
    );
  }

  context.rls = { ...context.rls, ...update };
  const {
    schoolId,
    userId,
    isSuperAdmin,
    authOperation,
    onboardingOperation,
    schoolLookup,
  } = context.rls;
  await context.database.execute(
    sql`select
      set_config('app.current_school_id', ${schoolId ?? ""}, true),
      set_config('app.current_user_id', ${userId ?? ""}, true),
      set_config('app.is_super_admin', ${isSuperAdmin ? "true" : "false"}, true),
      set_config('app.auth_operation', ${authOperation ? "true" : "false"}, true),
      set_config('app.onboarding_operation', ${onboardingOperation ? "true" : "false"}, true),
      set_config('app.school_lookup', ${schoolLookup ? "true" : "false"}, true)`,
  );
}

export async function closeDatabase() {
  if (pool) {
    try {
      await pool.end();
    } finally {
      pool = undefined;
      database = undefined;
    }
  }
}
