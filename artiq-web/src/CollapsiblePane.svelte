<script lang="ts">
  import type { Snippet } from "svelte";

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
  <summary>{title}</summary>
  {@render children()}
</details>
