<script lang="ts">
  import { onMount } from "svelte";
  import type { RootNode } from "./tree.svelte";
  import * as dbio from "./dbio";
  import Import from "./workspaces/Import.svelte";

  import { workspace, selectWorkspace } from "./workspaces/workspace.svelte";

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
    const name = `${key.name || "default"}.json`;
    dl(name, data);
  };

  onMount(() => {
    refresh();
    return dbio.onChange(target, refresh);
  });
</script>

<section>
  <Import {target} onchange={refresh} />

  <ul>
    {#each keys as k (k.name)}
      <li class:selected={workspace.name === k.name}>
        <button
          class="name"
          aria-pressed={workspace.name === k.name}
          onclick={() => selectWorkspace(k.name)}
        >
          {#if k.name}
            <span>{k.name}</span>
          {:else}
            <i>(default)</i>
          {/if}
        </button>
        <button onclick={() => out(k)}>Export</button>
        <button
          disabled={workspace.name === k.name}
          onclick={() => {
            dbio.remove(k);
            refresh();
          }}>Delete</button
        >
      </li>
    {/each}
  </ul>
</section>

<style>
  ul {
    margin: var(--space-gamma) 0 0;
    padding: 0;
  }

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: var(--space-gamma);
    padding-inline: var(--space-gamma);
  }

  li:hover {
    background: var(--color-bg-beta);
  }

  li.selected {
    background: var(--color-selected);
  }

  .name {
    padding-block: var(--padding-block-beta);
    text-align: left;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  button:not(.name) {
    color: var(--color-fg-beta);
  }

  button:enabled {
    cursor: pointer;
  }
</style>
