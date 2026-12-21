import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { after, beforeEach, mock, test } from "node:test";
import type { Channel } from "../dist/proxy.js";

type Socket = {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  close: () => void;
};

const encoder = new TextEncoder();

let input: ReadableStreamDefaultController<Uint8Array>;
let output: WritableStreamDefaultController;
let writes: Uint8Array[];
let socket: Socket;

const closeSocket = mock.fn();
const dial = mock.fn(async (port: number) => {
  assert.equal(port, 3250);
  return socket;
});

mock.module(new URL("../dist/artiq_master.js", import.meta.url), {
  exports: {
    vm: { connect: dial },
  },
});

const { connect } = await import("../dist/proxy.js");

beforeEach(() => {
  writes = [];
  dial.mock.resetCalls();
  closeSocket.mock.resetCalls();

  socket = {
    readable: new ReadableStream<Uint8Array>({
      start: (controller) => {
        input = controller;
      },
    }),
    writable: new WritableStream<Uint8Array>({
      start: (controller) => {
        output = controller;
      },
      write: (bytes) => {
        writes.push(bytes);
      },
    }),
    close: closeSocket,
  };
});

after(() => mock.restoreAll());

const observe = (channel: Channel) => {
  const messages: string[] = [];
  const closes: string[] = [];
  let opens = 0;

  const opened = new Promise<void>((resolve) => {
    channel.addEventListener("open", () => {
      opens++;
      resolve();
    });
  });

  const closed = new Promise<void>((resolve) => {
    channel.addEventListener("close", ({ reason }) => {
      closes.push(reason);
      resolve();
    });
  });

  channel.addEventListener("message", ({ data }) => messages.push(data));

  return {
    channel,
    messages,
    closes,
    opened,
    closed,
    get opens() {
      return opens;
    },
  };
};

test("reassembles partial lines and separates messages in one chunk", async () => {
  const observed = observe(connect(3250));
  await observed.opened;

  input.enqueue(encoder.encode("fir"));
  await setImmediate();
  assert.deepEqual(observed.messages, []);

  input.enqueue(encoder.encode("st\nsecond\nthi"));
  await setImmediate();
  assert.deepEqual(observed.messages, ["first", "second"]);

  input.enqueue(encoder.encode("rd\n"));
  input.close();
  await observed.closed;

  assert.deepEqual(observed.messages, ["first", "second", "third"]);
  assert.equal(closeSocket.mock.callCount(), 1);
});

test("decodes UTF-8 characters split between chunks", async () => {
  const observed = observe(connect(3250));
  await observed.opened;

  const bytes = encoder.encode("µ 🌡\n");
  for (const byte of bytes) {
    input.enqueue(new Uint8Array([byte]));
  }
  input.close();
  await observed.closed;

  assert.deepEqual(observed.messages, ["µ 🌡"]);
});

test("sends UTF-8 bytes in order without adding framing", async () => {
  const observed = observe(connect(3250));

  assert.throws(
    () => observed.channel.send("too early"),
    /Channel is not open/,
  );

  await observed.opened;
  observed.channel.send("ARTIQ sync_struct\n");
  observed.channel.send("µ\n");
  await setImmediate();

  assert.deepEqual(writes, [
    encoder.encode("ARTIQ sync_struct\n"),
    encoder.encode("µ\n"),
  ]);

  observed.channel.close();
  observed.channel.close();
  input.close();
  await setImmediate();

  assert.throws(() => observed.channel.send("too late"), /Channel is not open/);
  assert.equal(observed.closes.length, 1);
  assert.equal(closeSocket.mock.callCount(), 1);
});

test("closing while connecting closes the eventual socket without opening", async () => {
  const pending = Promise.withResolvers<Socket>();
  dial.mock.mockImplementationOnce(() => pending.promise);

  const observed = observe(connect(3250));
  observed.channel.close();
  await observed.closed;

  pending.resolve(socket);
  await setImmediate();

  assert.equal(observed.opens, 0);
  assert.equal(observed.closes.length, 1);
  assert.equal(closeSocket.mock.callCount(), 1);
  input.close();
});

test("connection failure emits a close event with the reason", async () => {
  dial.mock.mockImplementationOnce(async () => {
    throw new Error("Connection refused");
  });

  const observed = observe(connect(3250));
  await observed.closed;

  assert.equal(observed.opens, 0);
  assert.deepEqual(observed.closes, ["Error: Connection refused"]);
  assert.equal(closeSocket.mock.callCount(), 0);
  input.close();
});

test("read failure closes the channel exactly once", async () => {
  const observed = observe(connect(3250));
  await observed.opened;

  input.error(new Error("Read failed"));
  await observed.closed;
  observed.channel.close();

  assert.deepEqual(observed.closes, ["Error: Read failed"]);
  assert.equal(closeSocket.mock.callCount(), 1);
});

test("write failure closes the channel exactly once", async () => {
  const observed = observe(connect(3250));
  await observed.opened;

  output.error(new Error("Write failed"));
  observed.channel.send("message\n");
  await observed.closed;

  observed.channel.close();
  input.close();
  await setImmediate();

  assert.deepEqual(observed.closes, ["Error: Write failed"]);
  assert.equal(closeSocket.mock.callCount(), 1);
});

test("closing from a message listener suppresses remaining messages", async () => {
  const observed = observe(connect(3250));
  await observed.opened;

  observed.channel.addEventListener("message", () => {
    observed.channel.close();
  });

  input.enqueue(encoder.encode("first\nsecond\n"));
  await observed.closed;
  input.close();
  await setImmediate();

  assert.deepEqual(observed.messages, ["first"]);
  assert.equal(observed.closes.length, 1);
  assert.equal(closeSocket.mock.callCount(), 1);
});
