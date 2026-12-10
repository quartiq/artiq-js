<script>
  import { setContext } from "svelte";
  import Views from "artiq-web/src/views.svelte";
  import Console from "./Console.svelte";
  import { consoleState } from "./console.svelte.js";
  import Session from "artiq-web/src/views/applets/Session.svelte";

  let route = $state(location.href);
  let path = $derived("/" + (new URL(route).searchParams.get("view") || "applets"));

  function navigate(next) {
    history.pushState(null, "", next);
    route = location.href;
  }

  setContext("playground.navigate", navigate);

  function follow(event) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) return;

    const link = event.target instanceof Element
      ? event.target.closest("a[href]")
      : null;

    if (!link || link.hasAttribute("download") || link.target) return;

    const url = new URL(link.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname ||
        !url.searchParams.has("view")) return;

    event.preventDefault();
    navigate(url.href);
  }
</script>

<svelte:window
  onclick={follow}
  onpopstate={() => (route = location.href)}
  onhashchange={() => (route = location.href)}
/>

{#if consoleState.ready}
  <Session />

  {#key route}
    <Views {path} />
  {/key}
{:else}
  <Console />
{/if}
