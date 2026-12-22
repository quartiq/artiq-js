<script lang="ts">
  import "@fontsource/atkinson-hyperlegible-next/400.css";
  import "@fontsource/atkinson-hyperlegible-next/700.css";

  import type { Component } from "svelte";
  import { onDestroy } from "svelte";

  import { routing } from "./routing.svelte";
  import Navigation from "./Navigation.svelte";
  import StatusBar from "./StatusBar.svelte";
  import "./reset.css";
  import "./typo.css";
  import "./colors.css";
  import "./inputs.css";
  import "./buttons.css";

  const views = import.meta.glob<{
    default: Component;
    init?: () => () => void;
  }>("./views/*.svelte", { eager: true });

  Object.values(views).forEach(({ init }) => {
    if (init) onDestroy(init());
  });

  const names = Object.keys(views).map((path) =>
    path.slice("./views/".length, -".svelte".length),
  );

  const View = $derived(
    views[`./views/${routing.path.slice(1)}.svelte`]?.default,
  );
</script>

<svelte:window onpopstate={routing.sync} />

<Navigation {names} path={routing.path} navigate={routing.to} />

<main>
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
