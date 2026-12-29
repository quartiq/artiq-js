<script lang="ts">
  import { onMount } from "svelte";
  import * as net from "sipyco-js/net";
  import { status } from "./status.svelte";

  let disconnected = $state(false);

  onMount(() =>
    net.onChange((state) => {
      disconnected = state === "failed";
    }),
  );

  const message = $derived(
    disconnected
      ? "Connection error. Are ARTIQ master and the WebSocket proxy running?"
      : status.message,
  );

  const error = $derived(disconnected || status.error);
</script>

{#if message}
  <footer class:error>
    <span role="status" aria-live={error ? "assertive" : "polite"}>
      {message}
    </span>
    {#if !disconnected}
      <button type="button" aria-label="Dismiss message" onclick={status.clear}
        >×</button
      >
    {/if}
  </footer>
{/if}

<style>
  footer {
    display: flex;
    align-items: center;
    gap: var(--status-gap);
    padding: var(--status-padding-block) var(--status-padding-inline);
    background: var(--color-bg-beta);
  }

  footer.error {
    background: var(--color-error-bg);
  }

  span {
    flex: 1;
    overflow-wrap: anywhere;
  }
</style>
