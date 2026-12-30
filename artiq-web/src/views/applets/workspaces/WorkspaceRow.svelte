<script lang="ts">
  import { routing } from "../../../routing.svelte";
  import { status } from "../../../status.svelte";
  import { encode } from "../kiosk";
  import ActionMenu from "../ActionMenu.svelte";
  import { root, leaves, type RootNode } from "../tree.svelte";
  import * as dbio from "../dbio";
  import { workspace, selectWorkspace } from "./workspace.svelte";

  let {
    key,
    onchange,
  }: {
    key: dbio.Key;
    onchange: () => void;
  } = $props();

  let menu: ActionMenu;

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

  const kioskUrl = (): string => {
    const source =
      key.name === workspace.name ? root : dbio.read<RootNode>(key);

    if (!source) throw new Error("Workspace no longer exists.");

    const url = routing.url("/kiosk");
    url.searchParams.set("from", encode(source.children.flatMap(leaves)));
    return url.href;
  };

  const kioskCopy = async () => {
    try {
      await navigator.clipboard.writeText(kioskUrl());
      status.show("Kiosk link copied.");
    } catch (e) {
      status.fail(e);
    }
  };
</script>

<li class:selected={workspace.name === key.name}>
  <button
    class="name"
    type="button"
    onclick={() => selectWorkspace(key.name)}
    oncontextmenu={(event) => menu.open(event)}
    aria-pressed={workspace.name === key.name}
  >
    {#if key.name}
      <span>{key.name}</span>
    {:else}
      <i>(default)</i>
    {/if}
  </button>

  <ActionMenu bind:this={menu}>
    <button
      type="button"
      onclick={() => window.open(kioskUrl(), "_blank", "noopener")}
    >
      Open kiosk
    </button>

    <button type="button" onclick={kioskCopy}>Copy kiosk link</button>
    <button type="button" onclick={() => out(key)}>Export</button>

    <button
      type="button"
      disabled={workspace.name === key.name}
      onclick={() => {
        dbio.remove(key);
        onchange();
      }}
    >
      Delete
    </button>
  </ActionMenu>
</li>

<style>
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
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
</style>
