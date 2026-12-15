<script lang="ts">
  import * as dbio from "../dbio";
  import { selectWorkspace } from "./workspace.svelte";

  let {
    target,
    onchange,
  }: {
    target: string;
    onchange: () => void;
  } = $props();

  let name = $state("");
  let error = $state("");
  let fileInput: HTMLInputElement;

  const dest = () => {
    if (!name.trim()) throw new Error("Enter a workspace name.");

    const key: dbio.Key = {
      appName: "artiq",
      viewType: target,
      name: name.trim(),
    };

    if (dbio.keys(target).some((existing) => existing.name === key.name)) {
      throw new Error("A workspace with this name already exists.");
    }

    return key;
  };

  const submit = (ev: SubmitEvent) => {
    ev.preventDefault();
    error = "";

    try {
      const key = dest();

      if ((ev.submitter as HTMLButtonElement)?.value === "import") {
        fileInput.click();
      } else {
        selectWorkspace(key.name);
        name = "";
        onchange();
      }
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  };

  const read = async (file: File) => {
    error = "";

    try {
      const key = dest();
      const root = JSON.parse(await file.text());

      // FIXME: validation could be stronger than this
      if (root?.name !== "root") throw new Error("Not an applet workspace.");

      dbio.write(root, key);
      name = "";
      onchange();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  };
</script>

<form onsubmit={submit}>
  <input
    type="text"
    placeholder="New/import workspace name"
    bind:value={name}
    required
  />
  <button class="button" type="submit">New</button>
  <button class="button" type="submit" value="import">Import</button>
</form>

<input
  bind:this={fileInput}
  type="file"
  accept=".json,application/json"
  hidden
  onchange={(event) => {
    const file = event.currentTarget.files?.[0];
    if (file) void read(file);
    event.currentTarget.value = "";
  }}
/>

{#if error}
  <p>{error}</p>
{/if}

<style>
  form {
    margin: 0.5rem;
    display: flex;
    gap: 0.5rem;
  }

  input[type="text"] {
    flex: 1;
    min-width: 0;
  }
</style>
