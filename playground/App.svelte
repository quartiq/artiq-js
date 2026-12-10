<script>
  import Views from "artiq-web/src/views.svelte";
  import Console from "./Console.svelte";
  import { consoleState } from "./console.svelte.js";
  import Session from "artiq-web/src/views/applets/Session.svelte";

  function currentRoute() {
    const url = new URL(location.href);

    if (url.pathname === "/") {
      url.pathname = "/applets";
      history.replaceState(null, "", url);
    }

    return url.pathname + url.search + url.hash;
  }

  let route = $state(currentRoute());
  let path = $derived(new URL(route, location.origin).pathname);

  function navigate(next) {
    history.pushState(null, "", next);
    route = currentRoute();
  }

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
    if (url.origin !== location.origin) return;

    event.preventDefault();
    navigate(url.href);
  }
</script>

<svelte:window
  onclick={follow}
  onpopstate={() => (route = currentRoute())}
  onhashchange={() => (route = currentRoute())}
/>

{#if consoleState.ready}
  <Session />

  {#key route}
    <Views {navigate} {path} />
  {/key}
{:else}
  <Console />
{/if}
