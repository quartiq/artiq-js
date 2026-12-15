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
      <li>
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
  section {
    max-width: 36rem;
    padding: 1rem;
  }

  ul {
    padding: 0;
  }

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.5rem;
    padding-block: 0.5rem;
  }

  li + li {
    border-top: 1px solid var(--color-bg-beta);
  }

  .name {
    color: inherit;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  button {
    color: var(--color-fg-beta);
  }

  button:hover {
    text-decoration: underline;
  }
</style>
