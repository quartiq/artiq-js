<script lang="ts">
  import { onMount, type Snippet } from "svelte";

  let {
    storageKey,
    alpha,
    beta,
    vertical = false,
    collapseBeta = false,
  }: {
    storageKey?: string;
    alpha: Snippet;
    beta: Snippet;
    vertical?: boolean;
    collapseBeta?: boolean;
  } = $props();

  let size = $state(320);
  let width = $state(0);
  let height = $state(0);
  let dragging = $state(false);
  let last = 0;

  const extent = $derived(vertical ? height : width);

  const clamp = (value: number) => {
    const max = Math.max(0, extent - 160);
    return Math.max(Math.min(160, max), Math.min(max, value));
  };

  const visibleSize = $derived(extent > 0 ? clamp(size) : size);

  const pos = (event: PointerEvent) =>
    vertical ? event.clientY : event.clientX;

  onMount(() => {
    const key = storageKey;
    if (!key) return;

    const saved = localStorage.getItem(key);
    if (saved !== null) {
      const value = Number(saved);
      if (Number.isFinite(value) && value > 0) size = value;
    }

    $effect(() => {
      localStorage.setItem(key, String(size));
    });
  });
</script>

<div
  bind:clientWidth={width}
  bind:clientHeight={height}
  class="panels"
  class:vertical
  style:--size={`${visibleSize}px`}
  style:--tracks={collapseBeta
    ? "minmax(0, 1fr) auto"
    : `${visibleSize}px minmax(0, 1fr)`}
>
  <section>
    {@render alpha()}
  </section>

  <button
    class="divider"
    type="button"
    aria-label="Divider"
    hidden={collapseBeta}
    onpointerdown={(ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.currentTarget.setPointerCapture(ev.pointerId);
      last = pos(ev);
      dragging = true;
    }}
    onpointermove={(ev) => {
      if (!dragging) return;
      size = clamp(visibleSize + pos(ev) - last);
      last = pos(ev);
    }}
    onpointerup={(ev) => {
      ev.currentTarget.releasePointerCapture(ev.pointerId);
    }}
    onlostpointercapture={() => (dragging = false)}
  ></button>

  <section>
    {@render beta()}
  </section>
</div>

<style>
  .panels {
    position: relative;
    display: grid;
    grid-template-columns: var(--tracks);
    grid-template-rows: minmax(0, 1fr);
    height: 100%;
  }

  .panels.vertical {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: var(--tracks);
  }

  section {
    min-width: 0;
    min-height: 0;
    overflow: auto;
  }

  button + section {
    border-left: 1px solid var(--color-bg-beta);
  }

  .vertical > button + section {
    border-left: 0;
    border-top: 1px solid var(--color-bg-beta);
  }

  .divider {
    touch-action: none;
    position: absolute;
    z-index: 1;
    top: 0;
    bottom: 0;
    left: calc(var(--size) + 0.5px);
    width: 4px;
    padding: 0;
    transform: translateX(-50%);
    cursor: col-resize;
  }

  .vertical > .divider {
    top: calc(var(--size) + 0.5px);
    right: 0;
    bottom: auto;
    left: 0;
    width: auto;
    height: 4px;
    transform: translateY(-50%);
    cursor: row-resize;
  }

  .divider:hover,
  .divider:focus-visible {
    background: Highlight;
  }
</style>
