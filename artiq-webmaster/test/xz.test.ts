import assert from "node:assert/strict";
import { mock, test, type TestContext } from "node:test";
import { decompress } from "../src/xz.ts";

const setup = (t: TestContext) => {
  class WorkerStub {
    onmessage:
      | ((event: { data: { bytes?: number; error?: string | null } }) => void)
      | null = null;

    onerror:
      | ((event: { message: string; preventDefault: () => void }) => void)
      | null = null;

    postMessage = mock.fn();
    terminate = mock.fn();
  }

  const worker = new WorkerStub();
  const original = Object.getOwnPropertyDescriptor(globalThis, "Worker");

  Object.defineProperty(globalThis, "Worker", {
    configurable: true,
    value: class {
      constructor() {
        return worker;
      }
    },
  });

  t.after(() => {
    if (original) Object.defineProperty(globalThis, "Worker", original);
    else Reflect.deleteProperty(globalThis, "Worker");
  });

  const progress: number[] = [];

  const done = decompress(
    new ReadableStream<Uint8Array>({
      start: (controller) => controller.close(),
    }),
    new WritableStream<Uint8Array>(),
    (bytes) => progress.push(bytes),
  );

  return { worker, done, progress };
};

test("forwards progress and terminates the worker after success", async (t) => {
  const { worker, done, progress } = setup(t);

  worker.onmessage?.({ data: { bytes: 42 } });

  assert.deepEqual(progress, [42]);
  assert.equal(worker.terminate.mock.callCount(), 0);

  worker.onmessage?.({ data: { error: null } });
  await done;

  assert.equal(worker.terminate.mock.callCount(), 1);
});

test("rejects reported errors and terminates the worker", async (t) => {
  const { worker, done } = setup(t);

  worker.onmessage?.({ data: { error: "Invalid archive" } });

  await assert.rejects(done, /Invalid archive/);
  assert.equal(worker.terminate.mock.callCount(), 1);
});

test("rejects worker crashes and terminates the worker", async (t) => {
  const { worker, done } = setup(t);
  const preventDefault = mock.fn();

  worker.onerror?.({
    message: "Worker failed to load",
    preventDefault,
  });

  await assert.rejects(done, /Worker failed to load/);
  assert.equal(preventDefault.mock.callCount(), 1);
  assert.equal(worker.terminate.mock.callCount(), 1);
});
