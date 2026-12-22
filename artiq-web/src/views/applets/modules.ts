import type { Component } from "svelte";
import type { LayoutItem } from "@appulsauce/svelte-grid";

type AppletModule = {
  default: Component<{ argv: string[] }>;
  template: string;
  size?: Pick<LayoutItem, "w" | "h">;
};

export const modules = Object.fromEntries(
  Object.entries(
    import.meta.glob<AppletModule>("./modules/*.svelte", {
      eager: true,
    }),
  ).map(([path, module]) => [
    path.slice("./modules/".length, -".svelte".length),
    module,
  ]),
);
