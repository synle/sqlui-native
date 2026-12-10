import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, test, expect, beforeEach, afterAll, vi } from "vitest";
import { clearCachedColumns, clearCachedDatabase } from "src/common/adapters/DataAdapterFactory";
import { getCachedDatabasesStorage, getCachedTablesStorage, getCachedColumnsStorage } from "src/common/PersistentStorage";

// Each worker owns its cache files; other metadata specs run concurrently.
const storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "sqlui-cache-clear-"));
vi.stubEnv("SQLUI_HOME_DIR", storageDir);

afterAll(() => {
  vi.unstubAllEnvs();
  fs.rmSync(storageDir, { recursive: true, force: true });
});

const databases = getCachedDatabasesStorage();
const tables = getCachedTablesStorage();
const columns = getCachedColumnsStorage();
const retained = { id: "other:acme:products", data: [{ name: "id", type: "int" }], timestamp: 123, createdAt: 456, updatedAt: 789 };

beforeEach(() => {
  databases.set([]);
  tables.set([]);
  columns.set([]);
});

describe("metadata cache clearing", () => {
  test("clears a connection while preserving unrelated cached data and timestamps on disk", () => {
    databases.set([
      { id: "databases:target", data: [], timestamp: 123 },
      { id: "databases:other", data: [], timestamp: 123 },
    ]);
    tables.set([
      { id: "tables:target:acme", data: [], timestamp: 123 },
      { id: "tables:other:acme", data: [], timestamp: 123 },
    ]);
    columns.set([
      { id: "target:acme:products", data: [], timestamp: 123 },
      { id: "target:acme:orders", data: [], timestamp: 123 },
      retained,
    ]);
    clearCachedColumns("target");
    expect(databases.list()).toMatchInlineSnapshot(`
      [
        {
          "data": [],
          "id": "databases:other",
          "timestamp": 123,
        },
      ]
    `);
    expect(tables.list()).toMatchInlineSnapshot(`
      [
        {
          "data": [],
          "id": "tables:other:acme",
          "timestamp": 123,
        },
      ]
    `);
    expect(columns.list()).toEqual([retained]);
    expect(JSON.parse(fs.readFileSync(columns.storageLocation, "utf8"))).toEqual({ [retained.id]: retained });
  });

  test("clears only a database's tables and columns, retaining other databases and the database cache", () => {
    const otherDatabase = { id: "target:globex:products", data: [], timestamp: 123 };
    databases.set([{ id: "databases:target", data: [], timestamp: 123 }]);
    tables.set([
      { id: "tables:target:acme", data: [], timestamp: 123 },
      { id: "tables:target:globex", data: [], timestamp: 123 },
    ]);
    columns.set([
      { id: "target:acme:products", data: [], timestamp: 123 },
      { id: "target:acme:orders", data: [], timestamp: 123 },
      otherDatabase,
      retained,
    ]);
    clearCachedDatabase("target", "acme");
    expect(databases.get("databases:target")).toEqual({ id: "databases:target", data: [], timestamp: 123 });
    expect(tables.get("tables:target:acme")).toBeUndefined();
    expect(tables.get("tables:target:globex")).toEqual({ id: "tables:target:globex", data: [], timestamp: 123 });
    expect(columns.list()).toEqual([otherDatabase, retained]);
    expect(JSON.parse(fs.readFileSync(columns.storageLocation, "utf8"))).toEqual({
      [otherDatabase.id]: otherDatabase,
      [retained.id]: retained,
    });
  });

  test("preserves the existing table substring and column prefix matching rules", () => {
    tables.set([{ id: "tables:pre-target:acme", data: [], timestamp: 123 }]);
    columns.set([{ id: "pre-target:acme:products", data: [], timestamp: 123 }]);
    clearCachedColumns("target");
    expect(tables.list()).toEqual([]);
    expect(columns.list()).toEqual([{ id: "pre-target:acme:products", data: [], timestamp: 123 }]);
  });

  test("does not rewrite existing table or column cache files when nothing matches", () => {
    tables.set([{ id: "tables:other:acme", data: [], timestamp: 123 }]);
    columns.set([retained]);
    const fixedTime = new Date("2000-01-01T00:00:00Z");
    fs.utimesSync(tables.storageLocation, fixedTime, fixedTime);
    fs.utimesSync(columns.storageLocation, fixedTime, fixedTime);
    clearCachedColumns("absent");
    expect(fs.statSync(tables.storageLocation).mtimeMs).toBe(fixedTime.getTime());
    clearCachedDatabase("absent", "acme");
    expect(fs.statSync(columns.storageLocation).mtimeMs).toBe(fixedTime.getTime());
    expect(columns.list()).toEqual([retained]);
    // clearCachedDatabase still deletes its single table key, preserving the existing contract.
  });
});
