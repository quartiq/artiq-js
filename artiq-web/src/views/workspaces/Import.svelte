<script lang="ts">
  import type { RootNode } from "../applets/tree.svelte";
  import * as dbio from "../applets/dbio";

  let {
    target,
    onimport,
  }: {
    target: string;
    onimport: () => void;
  } = $props();

  let imported = $state<{ name: string; root: RootNode }>();
  let error = $state("");

  const read = async (file: File) => {
    imported = undefined;
    error = "";

    try {
      const root = JSON.parse(await file.text());
      // FIXME: validation could be stronger than this
      if (root.name !== "root") throw new Error("Not an applet workspace.");

      imported = {
        name: file.name.replace(/\.json$/i, ""),
        root,
      };
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  };

  const create = () => {
    if (!imported) return;

    const name = imported.name.trim();
    if (!name) {
      error = "Enter a workspace name.";
      return;
    }

    const url = new URL(target, location.origin);
    url.hash = name;

    const key: dbio.Key = {
      appName: "artiq",
      viewType: target,
      name: url.hash,
    };

    try {
      if (dbio.keys(target).some((existing) => existing.name === key.name)) {
        error = "A workspace with this name already exists.";
        return;
      }

      dbio.write(imported.root, key);
      imported = undefined;
      error = "";
      onimport();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  };
</script>

{#if imported}
  <form
    onsubmit={(ev) => {
      ev.preventDefault();
      create();
    }}
  >
    <input
      type="text"
      placeholder="Import as"
      bind:value={imported.name}
      required
    />
  </form>
{:else}
  <input
    type="file"
    accept=".json,application/json"
    onchange={(ev) => {
      const file = ev.currentTarget.files?.[0];
      if (file) void read(file);
      ev.currentTarget.value = "";
    }}
  />
{/if}

{#if error}
  <p>{error}</p>
{/if}
