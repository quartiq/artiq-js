<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import Icon from "./Icon.svelte";

  let {
    title,
    open = $bindable(false),
    storageKey,
    children,
  }: {
    title: string;
    open?: boolean;
    storageKey?: string;
    children: Snippet;
  } = $props();

  onMount(() => {
    const key = storageKey;
    if (!key) return;

    const saved = localStorage.getItem(key);
    if (saved !== null) open = saved === "true";

    $effect(() => {
      localStorage.setItem(key, String(open));
    });
  });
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
    padding-block: var(--padding-block-beta);
    cursor: pointer;
  }

  summary:hover {
    background: var(--color-bg-beta);
  }

  .symbol {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 var(--space-alpha);
    color: var(--color-fg-beta);
  }
</style>
