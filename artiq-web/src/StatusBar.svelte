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
    gap: 0.5rem;
    padding: 0.35rem 0.6rem;
    background: var(--color-bg-beta);
  }

  footer.error {
    background: color-mix(in srgb, red 15%, var(--color-bg-alpha));
  }

  span {
    flex: 1;
    overflow-wrap: anywhere;
  }
</style>
