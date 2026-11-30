<script lang="ts">
  import { onMount } from "svelte";
  import type { RootNode } from "./applets/tree.svelte";
  import * as dbio from "./applets/dbio";
  import Import from "./workspaces/Import.svelte";

  const target = "/applets";
  let keys: dbio.Key[] = $state([]);

  const refresh = () => {
    keys = dbio.keys(target).sort((a, b) => a.name.localeCompare(b.name));
  };

  const dl = (filename: string, blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const out = (key: dbio.Key) => {
    const root = dbio.read<RootNode>(key);
    const json = JSON.stringify(root, null, 2);
    const data = new Blob([json], { type: "application/json" });
    const name = `${key.name.slice(1) || "default"}.json`;
    dl(name, data);
  };

  onMount(() => {
    refresh();
    return dbio.onChange(target, refresh);
  });
</script>

<ul>
  <li>
    <Import {target} onimport={refresh} />
  </li>
  {#each keys as k (k.name)}
    <li>
      <a href={target + k.name}>
        {#if k.name}<span>{k.name}</span>{:else}<i>(default)</i>{/if}
      </a>
      <button
        onclick={() => {
          dbio.remove(k);
          refresh();
        }}>❌</button
      >
      <button onclick={() => out(k)}>Export</button>
    </li>
  {/each}
</ul>
