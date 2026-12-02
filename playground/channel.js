export function channel(vm, port) {
  const events = new EventTarget();
  const encoder = new TextEncoder();
  let socket;
  let writer;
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
    socket = await vm.connect(port);
    if (closed) {
      socket.close();
      return;
    }

    writer = socket.writable.getWriter();
    events.dispatchEvent(new Event("open"));

    // TCP chunks can contain partial lines or several messages.
    let pending = "";

    for await (const text of socket.readable.pipeThrough(new TextDecoderStream())) {
      if (closed) break;
      pending += text;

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
