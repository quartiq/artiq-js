export type Key = {
  appName: "artiq";
  viewType: string;
  name: string;
};

type KeyString = string;

const curr = (): Key => ({
  appName: "artiq",
  viewType: document.location.pathname,
  name: document.location.hash,
});

const isKey = (v: unknown): v is Key => {
  if (typeof v !== "object" || v === null) return false;

  const k = v as Record<string, unknown>;
  return (
    k.appName === "artiq" &&
    typeof k.viewType === "string" &&
    typeof k.name === "string"
  );
};

const parse = (str: KeyString): Key | undefined => {
  try {
    const v: unknown = JSON.parse(str);
    return isKey(v) ? v : undefined;
  } catch {
    return undefined;
  }
};

// dependencies may pollute localStorage, so let's filter
export const keys = (viewtype?: string): Key[] =>
  Object.keys(window.localStorage)
    .map(parse)
    .filter((k): k is Key => k !== undefined)
    .filter((k) => viewtype === undefined || viewtype === k.viewType);

export const write = <T>(value: T, key: Key = curr()): void =>
  window.localStorage.setItem(JSON.stringify(key), JSON.stringify(value));

export const read = <T>(key: Key = curr()): T | undefined => {
  const value = window.localStorage.getItem(JSON.stringify(key));
  return value === null ? undefined : JSON.parse(value);
};

export const remove = (k: Key) =>
  window.localStorage.removeItem(JSON.stringify(k));

export const onChange = (
  viewType: string,
  handler: (name: string) => void,
): (() => void) => {
  const listener = (ev: StorageEvent) => {
    if (ev.storageArea !== window.localStorage) return;
    if (ev.key === null) return; // ignore localStorage.clear()

    const k = parse(ev.key);
    if (k?.viewType !== viewType) return;

    handler(k.name);
  };

  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
};
