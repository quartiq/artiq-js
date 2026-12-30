<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import Navigation from "./Navigation.svelte";
  import { routing } from "./routing.svelte";

  let {
    views,
    children,
  }: {
    views: Record<
      string,
      {
        init?: () => () => void;
        standalone?: boolean;
      }
    >;
    children: Snippet;
  } = $props();

  const names = $derived(
    Object.keys(views)
      .filter((path) => !views[path].standalone)
      .map((path) => path.slice("./views/".length, -".svelte".length)),
  );

  onMount(() => {
    const stops = Object.values(views)
      .filter((view) => !view.standalone)
      .flatMap(({ init }) => (init ? [init()] : []));

    return () => stops.forEach((stop) => stop());
  });
</script>

<div class="shell">
  <Navigation {names} path={routing.path} navigate={routing.to} />

  <main>
    {@render children()}
  </main>
</div>

<style>
  .shell {
    min-height: 0;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
  }

  main {
    min-height: 0;
    overflow: auto;
  }
</style>
