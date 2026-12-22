const proxyPort = 1071;
export const config: { proxy?: string } = {};

export const chan = (
  host: string,
  port: number,
  banner: string,
  target: string,
) => {
  const endpoint = config.proxy ?? `ws://${host}:${proxyPort}`;
  const ws = new WebSocket(
    `${endpoint.replace(/\/$/, "")}/proxy/${host}:${port}`,
  );

  ws.addEventListener("open", () => {
    // see: https://git.m-labs.hk/M-Labs/sipyco/src/branch/master/sipyco/sync_struct.py
    // and: https://git.m-labs.hk/M-Labs/sipyco/src/branch/master/sipyco/pc_rpc.py
    ws.send(`ARTIQ ${banner}\n`);
    ws.send(`${target}\n`);
  });

  return ws;
};

export type Stop = () => void;
type ConnectionState = "connecting" | "connected" | "failed";

interface Events extends EventTarget {
  addEventListener(
    type: "change",
    listener: (ev: CustomEvent<ConnectionState>) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;

  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ): void;
}

const delayMin = 1000;
const delayMax = 30_000;
const connections = new Map<symbol, ConnectionState>();

const events = new EventTarget() as Events;

const writeSingleState = (id: symbol, state?: ConnectionState) =>
  state === undefined ? connections.delete(id) : connections.set(id, state);

const readGlobalState = (): ConnectionState => {
  const states = [...connections.values()];
  if (states.some((s) => s === "failed")) return "failed";
  if (states.length > 0 && states.every((s) => s === "connected"))
    return "connected";
  return "connecting";
};

let previous: ConnectionState | undefined;

const status = (id: symbol, state?: ConnectionState): void => {
  writeSingleState(id, state);
  const current = readGlobalState();
  if (current === previous) return;

  previous = current;
  events.dispatchEvent(
    new CustomEvent<ConnectionState>("change", { detail: current }),
  );
};

export const onChange = (handler: (state: ConnectionState) => void): Stop => {
  const listener = (ev: Event) =>
    handler((ev as CustomEvent<ConnectionState>).detail);

  events.addEventListener("change", listener);
  return () => events.removeEventListener("change", listener);
};

export const reconnect = (params: {
  open: () => WebSocket;
  // proxy protocol must use WebSocket text frames
  onReceive: (msg: string) => void;
  onClose?: (err: string) => void;
}): Stop => {
  const id = Symbol();
  let active = true;
  let delay = delayMin;
  let timeoutID: ReturnType<typeof setTimeout> | undefined;
  let ch: WebSocket;

  const connect = (): void => {
    ch = params.open();

    ch.addEventListener("open", () => active && status(id, "connected"));

    ch.addEventListener("message", (ev) => {
      params.onReceive(ev.data);
      delay = delayMin;
    });

    ch.addEventListener("close", (ev) => {
      if (!active) return;

      status(id, "failed");
      params.onClose?.(ev.reason);
      timeoutID = globalThis.setTimeout(connect, delay);
      delay = Math.min(delay * 2, delayMax);
    });
  };

  status(id, "connecting");
  connect();

  return () => {
    active = false;
    if (timeoutID !== undefined) globalThis.clearTimeout(timeoutID);
    status(id);
    ch.close();
  };
};
