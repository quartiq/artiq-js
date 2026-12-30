<script module lang="ts">
  export const standalone = true;
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import Grid from "./applets/Grid.svelte";
  import { decode } from "./applets/kiosk";
  import * as datasets from "./applets/datasets.svelte";

  let items = $state<ReturnType<typeof decode>>([]);
  let error = $state("");

  onMount(() => {
    try {
      const data = new URLSearchParams(location.search).get("from");
      if (!data) throw new Error("No kiosk configuration supplied.");

      items = decode(data);
      return datasets.listen();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  });
</script>

{#if error}
  <p role="alert">{error}</p>
{:else}
  <Grid {items} kiosk />
{/if}
