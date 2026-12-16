<script lang="ts">
  import { consoleState } from "./console.svelte";
</script>

<section>
  {#if consoleState.busy}
    <progress aria-label="Starting ARTIQ"></progress>
  {/if}
  <pre>{consoleState.text}</pre>
</section>

<style>
  section {
    height: 100%;
    overflow: auto;
    padding: 1rem;
    box-sizing: border-box;
  }
</style>
