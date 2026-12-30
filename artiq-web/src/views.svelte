<script lang="ts">
  import "@fontsource/atkinson-hyperlegible-next/400.css";
  import "@fontsource/atkinson-hyperlegible-next/700.css";

  import type { Component } from "svelte";

  import { routing } from "./routing.svelte";
  import AppShell from "./AppShell.svelte";
  import StatusBar from "./StatusBar.svelte";
  import "./reset.css";
  import "./tokens.css";
  import "./typo.css";
  import "./inputs.css";
  import "./buttons.css";

  const views = import.meta.glob<{
    default: Component;
    init?: () => () => void;
    standalone?: boolean;
  }>("./views/*.svelte", { eager: true });

  const { default: View, standalone = false } = $derived(
    views[`./views/${routing.path.slice(1)}.svelte`] ?? {},
  );
</script>

<svelte:window onpopstate={routing.sync} />

{#if View}
  {#if standalone}
    <main>
      <View />
    </main>
  {:else}
    <AppShell {views}>
      <View />
    </AppShell>
  {/if}
{/if}

<StatusBar />

<style>
  :global(.hidden) {
    display: none !important;
  }

  :global(body) {
    height: 100dvh;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    grid-template-columns: minmax(0, 1fr);
    background: var(--color-bg-alpha);
    color: CanvasText;
  }

  :global(button) {
    color: inherit;
    background: transparent;
    border: 0;
    cursor: pointer;
    text-align: left;
  }

  :global(input[type="checkbox"]) {
    cursor: pointer;
  }

  main {
    min-height: 0;
    overflow: auto;
  }
</style>
