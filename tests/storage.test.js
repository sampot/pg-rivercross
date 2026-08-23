import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadBest, saveBest } from "../storage.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BEST_KEY = "pg-frogcross-best";

function fakeKv() {
  const store = new Map();
  return {
    get: async (key) => (store.has(key) ? store.get(key) : null),
    put: async (key, value) => {
      store.set(key, String(value));
    },
  };
}

describe("storage (PG.kv authority, localStorage transient cache)", () => {
  it("round-trips the best record through kv as JSON", async () => {
    const kv = fakeKv();
    await saveBest(BEST_KEY, { score: 120, level: 2 }, kv);
    expect(await loadBest(BEST_KEY, kv)).toEqual({ score: 120, level: 2 });
  });

  it("defaults to {score:0, level:1} when nothing is stored", async () => {
    expect(await loadBest(BEST_KEY, fakeKv())).toEqual({ score: 0, level: 1 });
  });

  it("falls back to localStorage when kv fails", async () => {
    const brokenKv = {
      get: async () => {
        throw new Error("kv down");
      },
      put: async () => {
        throw new Error("kv down");
      },
    };
    const lsStore = new Map([[BEST_KEY, JSON.stringify({ score: 80, level: 1 })]]);
    globalThis.localStorage = {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => {
        lsStore.set(k, String(v));
      },
    };
    try {
      expect(await loadBest(BEST_KEY, brokenKv)).toEqual({ score: 80, level: 1 });
      await saveBest(BEST_KEY, { score: 90, level: 2 }, brokenKv);
      expect(JSON.parse(lsStore.get(BEST_KEY))).toEqual({ score: 90, level: 2 });
    } finally {
      delete globalThis.localStorage;
    }
  });
});

describe("sam-manifest.json (guide §2.5)", () => {
  const manifest = JSON.parse(readFileSync(path.join(root, "sam-manifest.json"), "utf8"));

  it("declares version 1 with a non-empty rev", () => {
    expect(manifest.version).toBe(1);
    expect(typeof manifest.rev).toBe("string");
    expect(manifest.rev.length).toBeGreaterThan(0);
  });

  it("no longer lists the functions.js stub", () => {
    expect(manifest.files).not.toContain("functions.js");
  });

  it("only lists files that exist on disk", () => {
    for (const f of manifest.files) {
      expect(existsSync(path.join(root, f)), `missing: ${f}`).toBe(true);
    }
  });
});
