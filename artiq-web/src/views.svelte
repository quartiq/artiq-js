<script lang="ts">
  import "@fontsource/atkinson-hyperlegible-next/400.css";
  import "@fontsource/atkinson-hyperlegible-next/700.css";

  import type { Component } from "svelte";
  import { untrack } from "svelte";

  import { routing } from "./routing.svelte";
  import Navigation from "./Navigation.svelte";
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

  const names = Object.keys(views)
    .filter((path) => !views[path].standalone)
    .map((path) => path.slice("./views/".length, -".svelte".length));

  const current = $derived(views[`./views/${routing.path.slice(1)}.svelte`]);
  const View = $derived(current?.default);
  const standalone = $derived(current?.standalone === true);

  $effect(() => {
    if (standalone) return;

    const stops = untrack(() =>
      Object.values(views).flatMap(({ init }) => (init ? [init()] : [])),
    );

    return () => stops.forEach((stop) => stop());
  });
</script>

<svelte:window onpopstate={routing.sync} />

{#if !standalone}
  <Navigation {names} path={routing.path} navigate={routing.to} />
{/if}

<main class:standalone>
  {#if View}
    <View />
  {/if}
</main>

<StatusBar />

<style>
  :global(.hidden) {
    display: none !important;
  }

  :global(body) {
    height: 100dvh;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    grid-template-columns: minmax(0, 1fr);
    background: var(--color-bg-alpha);
    color: CanvasText;
  }

  :global(body:has(main.standalone)) {
    grid-template-rows: minmax(0, 1fr) auto;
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
