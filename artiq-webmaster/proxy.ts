import { kernel } from "./kernel.js";

type Guest = Awaited<typeof kernel>;

export type Channel = Pick<WebSocket, "addEventListener" | "close"> & {
  send(text: string): void;
};

export function connect(port: number): Channel {
  const events = new EventTarget() as EventTarget & Channel;
  const encoder = new TextEncoder();

  let socket: Awaited<ReturnType<Guest["connect"]>> | undefined;
  let writer: WritableStreamDefaultWriter<Uint8Array> | undefined;
  let closed = false;

  function close(reason = "") {
    if (closed) return;
    closed = true;
    socket?.close();
    events.dispatchEvent(new CloseEvent("close", { reason }));
  }

  events.send = text => {
    if (closed || !writer) throw new Error("Channel is not open");
    writer.write(encoder.encode(text)).catch(error => close(String(error)));
  };

  events.close = () => close();

  async function run() {
    const vm = await kernel;
    socket = await vm.connect(port);
    if (closed) {
      socket.close();
      return;
    }

    writer = socket.writable.getWriter();
    events.dispatchEvent(new Event("open"));

    // TCP chunks can contain partial lines or several messages.
    const decoder = new TextDecoder();
    let pending = "";

    for await (const chunk of socket.readable) {
      if (closed) break;
      pending += decoder.decode(chunk, { stream: true });

      let end;
      while (!closed && (end = pending.indexOf("\n")) !== -1) {
        const data = pending.slice(0, end);
        pending = pending.slice(end + 1);
        events.dispatchEvent(new MessageEvent("message", { data }));
      }
    }

    close();
  }

  run().catch(error => close(String(error)));
  return events;
}
