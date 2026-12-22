<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLSelectAttributes } from "svelte/elements";
  import Icon from "./Icon.svelte";

  let {
    value = $bindable(""),
    children,
    ...attributes
  }: Omit<HTMLSelectAttributes, "value" | "multiple"> & {
    value?: string;
    children: Snippet;
  } = $props();
</script>

<span class="select">
  <select {...attributes} bind:value>
    {@render children()}
  </select>
  <span class="arrow" aria-hidden="true">
    <Icon name="chevron-right" rotate={90} />
  </span>
</span>

<style>
  .select {
    display: inline-grid;
    position: relative;
  }

  select {
    appearance: none;
    padding-right: 2rem;
  }

  .arrow {
    position: absolute;
    right: 0.6rem;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    pointer-events: none;
    color: var(--color-fg-beta);
  }

  select:disabled + .arrow {
    opacity: 0.5;
  }
</style>
