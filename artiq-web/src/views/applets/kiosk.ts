import type { leaves } from "./tree.svelte";

type Entry = [
  path: string[],
  command: string,
  geometry?: [x: number, y: number, w: number, h: number],
];

export const encode = (items: ReturnType<typeof leaves>): string => {
  const entries = items
    .filter(({ leaf }) => leaf.visible)
    .map(({ leaf, group }): Entry => {
      const entry: Entry = [[...group, leaf.name], leaf.command];

      if (leaf.geometry) {
        const { x, y, w, h } = leaf.geometry;
        entry[2] = [x, y, w, h];
      }

      return entry;
    });

  const bytes = new TextEncoder().encode(JSON.stringify(entries));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join(
    "",
  );

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
};

export const decode = (data: string): ReturnType<typeof leaves> => {
  const binary = atob(data.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const entries: unknown = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  );

  if (!Array.isArray(entries)) {
    throw new Error("Invalid kiosk configuration.");
  }

  return entries.map(([path, command, geometry]: Entry) => ({
    group: path.slice(0, -1),
    leaf: {
      name: path.at(-1)!,
      command,
      code: "",
      visible: true,
      children: [],
      policy: {
        allowCreation: false,
        allowVisCtrl: false,
      },
      geometry: geometry
        ? {
            x: geometry[0],
            y: geometry[1],
            w: geometry[2],
            h: geometry[3],
          }
        : undefined,
    },
  }));
};
