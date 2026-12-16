<script>
  import Views from "artiq-web/src/views.svelte";
  import Console from "./Console.svelte";
  import { consoleState } from "./console.svelte.js";
</script>

{#if consoleState.ready}
  <Views />
{:else}
  <Console />
{/if}
