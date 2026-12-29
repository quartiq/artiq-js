<script lang="ts">
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();

  let left = $state(0);
  let top = $state(0);

  let menu: HTMLDivElement;

  const show = () => {
    if (!menu.isConnected) return;

    menu.showPopover();

    if (top + menu.offsetHeight > window.innerHeight) {
      top -= menu.offsetHeight;
    }
  };

  export const open = (ev: MouseEvent) => {
    ev.preventDefault();
    left = ev.clientX;
    top = ev.clientY;

    // Opening before mouse release causes native popover dismissal.
    if (ev.buttons) {
      window.addEventListener("mouseup", show, { once: true });
      return;
    }

    show();
  };
</script>

<div
  bind:this={menu}
  popover
  style:left={`${left}px`}
  style:top={`${top}px`}
  onclickcapture={(ev) => {
    if (!(ev.target instanceof Element)) return;

    const button = ev.target.closest("button");
    if (button?.parentElement !== ev.currentTarget) return;

    ev.currentTarget.hidePopover();
  }}
>
  {@render children()}
</div>

<style>
  div {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: var(--menu-padding);
    background: var(--color-bg-alpha);
    color: inherit;
    border: 1px solid var(--color-border);
    border-radius: var(--control-radius);
    box-shadow: var(--shadow-menu);
  }

  div:popover-open {
    display: flex;
    flex-direction: column;
    gap: var(--menu-gap);
  }

  div[popover] :global(button) {
    border-radius: var(--control-radius);
    padding: var(--control-padding-block) var(--control-padding-inline);
  }

  div[popover] :global(label) {
    display: flex;
    align-items: center;
    gap: var(--control-label-gap);
    padding: var(--control-padding-block) var(--control-padding-inline);
    border-radius: var(--control-radius);
    cursor: pointer;
  }

  div[popover] :global(input[type="checkbox"]) {
    margin-inline: 0;
  }

  div[popover] :global(button:hover),
  div[popover] :global(label:hover) {
    background: var(--color-bg-beta);
  }
</style>
