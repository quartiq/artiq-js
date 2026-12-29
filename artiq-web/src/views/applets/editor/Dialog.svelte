<script lang="ts">
  import { onMount, type Snippet } from "svelte";

  let {
    title,
    children,
    onsave,
    disabled = false,
  }: {
    title: string;
    children: Snippet;
    onsave: () => string | void;
    disabled?: boolean;
  } = $props();

  let dialog: HTMLDialogElement;
  let error = $state<string>();

  export const open = () => {
    error = undefined;
    dialog.showModal();
  };

  let save = (ev: SubmitEvent) => {
    ev.preventDefault();
    if (disabled) return;

    error = onsave() || undefined;
    if (!error) dialog.close();
  };

  onMount(() => {
    document.body.append(dialog);
    return () => dialog.remove();
  });
</script>

<dialog bind:this={dialog}>
  <form onsubmit={save}>
    <h2>{title}</h2>
    {@render children()}

    {#if error}<p>{error}</p>{/if}

    <footer>
      <button class="button" type="button" onclick={() => dialog.close()}
        >Cancel</button
      >
      <button class="button primary" type="submit" {disabled}>Save</button>
    </footer>
  </form>
</dialog>

<style>
  dialog {
    width: min(36rem, calc(100% - 2 * var(--dialog-viewport-gap)));
    padding: var(--dialog-padding);
    border: none;
    border-radius: var(--dialog-radius);
    background: var(--color-bg-alpha);
    box-shadow: var(--shadow-dialog);
  }

  dialog::backdrop {
    background: var(--color-backdrop);
  }

  form {
    display: grid;
    gap: var(--form-gap);
  }

  form :global(label) {
    display: grid;
    gap: var(--field-gap);
  }

  footer {
    display: flex;
    justify-content: flex-end;
    gap: var(--control-gap);
  }
</style>
