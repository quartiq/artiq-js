<script module lang="ts">
  import type { LeafNode } from "../tree.svelte";
  export type AppletDraft = Pick<LeafNode, "name" | "command">;
</script>

<script lang="ts">
  import Select from "../../../Select.svelte";
  import { modules } from "../modules";
  import Dialog from "./Dialog.svelte";

  let {
    title,
    onsave,
  }: {
    title: string;
    onsave: (draft: AppletDraft) => string | void;
  } = $props();

  const modtype = $props.id();
  const templates = Object.entries(modules).sort(([a], [b]) =>
    a.localeCompare(b),
  );

  let dialog: ReturnType<typeof Dialog>;
  let draft = $state<AppletDraft>({ name: "", command: "" });

  export const open = (init: Partial<AppletDraft> = {}) => {
    draft = {
      name: init.name ?? "",
      command: init.command ?? "",
    };
    dialog.open();
  };

  const save = () =>
    onsave({
      name: draft.name.trim(),
      command: draft.command.trim(),
    });
</script>

<Dialog
  bind:this={dialog}
  {title}
  onsave={save}
  disabled={!draft.name.trim() || !draft.command.trim()}
>
  <label>Name <input bind:value={draft.name} required /></label>
  <div class="command">
    <div class="heading">
      <label for={modtype}>Command</label>

      <Select
        aria-label="Use applet command template"
        onchange={(event) => {
          draft.command = event.currentTarget.value;
          event.currentTarget.value = "";
        }}
      >
        <option value="" disabled>Use template…</option>
        {#each templates as [name, module]}
          <option value={`${name} ${module.template}`}>{name}</option>
        {/each}
      </Select>
    </div>

    <input id={modtype} bind:value={draft.command} required />
  </div>
</Dialog>

<style>
  .command {
    display: grid;
    gap: var(--space-delta);
  }

  .heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-gamma);
  }
</style>
