<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";

  let {
    title,
    open = $bindable(false),
    children,
  }: {
    title: string;
    open?: boolean;
    children: Snippet;
  } = $props();
</script>

<details bind:open>
  <summary>
    <span class="symbol">
      <Icon name="chevron-right" rotate={open ? 90 : 0} />
    </span>
    {title}
  </summary>
  {@render children()}
</details>

<style>
  summary {
    display: flex;
    align-items: center;
    padding-block: var(--row-padding-block);
    cursor: pointer;
  }

  summary:hover {
    background: var(--color-bg-beta);
  }

  .symbol {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 var(--symbol-width);
    color: var(--color-fg-beta);
  }
</style>
