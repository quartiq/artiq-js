<script lang="ts">
  import { tick } from "svelte";
  import { consoleState } from "./console.svelte";
  import BootLogo from "./BootLogo.svelte";

  let panel: HTMLElement;

  $effect(() => {
    consoleState.lines.length;
    consoleState.ready;
    consoleState.details;

    tick().then(() => {
      panel.scrollTop = panel.scrollHeight;
    });
  });
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === "Escape") consoleState.details = true;
    if (event.key === "Enter" && consoleState.ready)
      consoleState.details = false;
  }}
/>

<section bind:this={panel}>
  {#if !consoleState.details}
    <BootLogo />
  {/if}

  {#if consoleState.busy}
    <progress
      value={consoleState.phase}
      max={5}
      aria-label="Startup steps completed"
    ></progress>
  {/if}

  {#if consoleState.details}
    <pre>{#each consoleState.lines as line}<span class={line.source}
          >{line.text}{"\n"}</span
        >{/each}{#if consoleState.ready}{"\n"}<strong
          >Press Enter to open artiq-web</strong
        >{/if}</pre>
  {:else}
    <p>{consoleState.status}</p>
    <small>Press Esc to show boot details</small>
  {/if}
</section>

<style>
  section {
    height: 100%;
    overflow: auto;
    padding: 1rem;
    box-sizing: border-box;
  }

  .kernel {
    background: mistyrose;
  }

  .runtime {
    background: aliceblue;
  }

  @media (prefers-color-scheme: dark) {
    .kernel {
      background: #38272a;
    }

    .runtime {
      background: #24313d;
    }
  }
</style>
