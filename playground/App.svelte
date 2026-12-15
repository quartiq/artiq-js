<script>
  import Views from "artiq-web/src/views.svelte";
  import Console from "./Console.svelte";
  import { consoleState } from "./console.svelte.js";
  import Session from "artiq-web/src/views/applets/Session.svelte";
</script>

{#if consoleState.ready}
  <Session />
  <Views />
{:else}
  <Console />
{/if}
