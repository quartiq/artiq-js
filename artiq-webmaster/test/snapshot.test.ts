import assert from "node:assert/strict";
import { after, afterEach, beforeEach, mock, test } from "node:test";
import type { KernelHandle } from "unkernel/web";

const version = { version: "test-1" };
const encoded = new Uint8Array([1, 2, 3]);
const snapshot = { ready: true };
const vm = {
  snapshot: mock.fn(async () => snapshot),
};
const createKernel = mock.fn(async () => vm);

mock.module("unkernel/package.json", {
  defaultExport: version,
});

mock.module("unkernel/web", {
  namedExports: {
    createKernel,
    encodeSnapshot: () => encoded,
    decodeSnapshot: (bytes: Uint8Array) => {
      assert.deepEqual(bytes, encoded);
      return snapshot;
    },
  },
});

const { open } = await import("../src/snapshot.ts");

const runtime = "https://example.test/playground/runtime.bin";
const entries = new Map<string, Response>();
let digest: string;
let logs: string[];

const cache = {
  match: async (key: URL) => entries.get(key.href)?.clone(),
  keys: async () => [...entries.keys()].map((url) => new Request(url)),
  delete: async (key: URL | Request) =>
    entries.delete(key instanceof URL ? key.href : key.url),
  put: mock.fn(async (key: URL, response: Response) => {
    entries.set(key.href, response.clone());
  }),
};

const originalGlobals = new Map(
  ["location", "fetch", "caches"].map((name) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ]),
);

beforeEach(() => {
  entries.clear();
  digest = "a".repeat(64);
  version.version = "test-1";
  logs = [];

  createKernel.mock.resetCalls();
  vm.snapshot.mock.resetCalls();
  cache.put.mock.resetCalls();

  Object.defineProperties(globalThis, {
    location: {
      configurable: true,
      value: { href: runtime },
    },
    fetch: {
      configurable: true,
      value: async () => new Response(`${digest}  public/runtime.bin\n`),
    },
    caches: {
      configurable: true,
      value: { open: async () => cache },
    },
  });
});

afterEach(() => {
  for (const [name, descriptor] of originalGlobals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

after(() => mock.restoreAll());

const connect = async () => {
  const result = await open(runtime, (message) => logs.push(message));
  assert.ok(result);
  return result;
};

const save = async () => {
  const connection = await connect();
  await connection.save(vm as unknown as KernelHandle);
  return connection;
};

test("cache miss leaves kernel creation to normal startup", async () => {
  const connection = await connect();

  assert.equal(await connection.restore({}), undefined);
  assert.equal(createKernel.mock.callCount(), 0);
});

test("saved snapshot restores the prepared runtime", async () => {
  const connection = await save();

  assert.equal(await connection.restore({}), vm);
  assert.equal(entries.size, 1);
  assert.deepEqual(vm.snapshot.mock.calls[0].arguments, [{ dropCaches: true }]);
  assert.deepEqual(createKernel.mock.calls[0].arguments, [
    { restore: snapshot },
  ]);
});

test("runtime checksum changes invalidate the cached snapshot", async () => {
  await save();
  digest = "b".repeat(64);

  const connection = await connect();
  assert.equal(await connection.restore({}), undefined);
  assert.equal(createKernel.mock.callCount(), 0);
});

test("unkernel upgrades invalidate the cached snapshot", async () => {
  await save();
  version.version = "test-2";

  const connection = await connect();
  assert.equal(await connection.restore({}), undefined);
  assert.equal(createKernel.mock.callCount(), 0);
});

test("corrupt snapshots are removed and can be replaced", async () => {
  const connection = await save();
  const [key] = entries.keys();
  entries.set(key, new Response("corrupt"));

  assert.equal(await connection.restore({}), undefined);
  assert.equal(entries.size, 0);
  assert.ok(logs.some((line) => line.includes("Snapshot restore failed")));

  await connection.save(vm as unknown as KernelHandle);
  assert.equal(await connection.restore({}), vm);
});

test("unavailable cache permits normal startup", async () => {
  Object.defineProperty(globalThis, "caches", {
    configurable: true,
    value: {
      open: async () => {
        throw new Error("Storage unavailable");
      },
    },
  });

  assert.equal(await open(runtime, (message) => logs.push(message)), undefined);
  assert.ok(logs.some((line) => line.includes("Snapshot cache unavailable")));
});

test("saving removes obsolete snapshots but preserves other runtime paths", async () => {
  await save();
  const [obsolete] = entries.keys();
  const unrelated = "https://example.test/other/runtime.bin?snapshot=old";
  entries.set(unrelated, new Response("another runtime"));

  digest = "b".repeat(64);
  await save();

  assert.equal(entries.has(obsolete), false);
  assert.equal(entries.has(unrelated), true);
  assert.equal(entries.size, 2);
});

test("failed save preserves the previous snapshot and permits startup", async () => {
  await save();
  const previous = [...entries.keys()];

  digest = "b".repeat(64);
  cache.put.mock.mockImplementationOnce(async () => {
    throw new Error("Quota exceeded");
  });

  await save();

  assert.deepEqual([...entries.keys()], previous);
  assert.ok(logs.some((line) => line.includes("Snapshot not saved")));
});
