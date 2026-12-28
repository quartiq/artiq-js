<script lang="ts">
  import { MediaQuery } from "svelte/reactivity";
  import video from "./assets/artiq-loop.webm";
  import poster from "./assets/artiq-loop.png";

  const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)");
</script>

{#if !reducedMotion.current}
  <video src={video} {poster} autoplay muted loop playsinline aria-hidden="true"
  ></video>
{/if}

<style>
  video {
    display: block;
    width: min(8rem, 100%);
    aspect-ratio: 1;
  }

  @media (prefers-color-scheme: dark) {
    video {
      filter: invert(1);
    }
  }
</style>
