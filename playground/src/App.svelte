<script lang="ts">
  import Views from "artiq-web/src/views.svelte";
  import Console from "./Console.svelte";
  import { consoleState } from "./console.svelte";
</script>

{#if consoleState.ready && !consoleState.details}
  <Views />
{:else}
  <Console />
{/if}
