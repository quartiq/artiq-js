<script lang="ts">
  import { onDestroy } from "svelte";
  import type { Group } from "artiq-js/ccb";
  import { root, isLeaf, type Node } from "./tree.svelte";
  import SplitPane from "../../SplitPane.svelte";
  import CollapsiblePane from "../../CollapsiblePane.svelte";

  import * as drag from "./manager/drag.svelte";
  import TreeFilter from "./manager/TreeFilter.svelte";
  import LeafRow from "./manager/LeafRow.svelte";
  import BranchRow from "./manager/BranchRow.svelte";
  import RootRow from "./manager/RootRow.svelte";
  import Workspaces from "./Workspaces.svelte";

  let workspacesOpen = $state(false);
  onDestroy(drag.end);
</script>

{#snippet siblings(
  nodes: Node[],
  group: Group,
  depth: number,
  matches: Set<Node> | undefined,
)}
  {#each nodes as node, i (node)}
    {#if matches === undefined || matches.has(node)}
      {#if isLeaf(nodes[i])}
        <LeafRow bind:leaf={nodes[i]} {depth} />
      {:else}
        <BranchRow
          bind:branch={nodes[i]}
          {group}
          {depth}
          filtering={matches !== undefined}
        />
        {#if matches !== undefined || nodes[i].expanded}
          {@render siblings(
            nodes[i].children,
            [...group, nodes[i].name],
            depth + 1,
            matches,
          )}
        {/if}
      {/if}
    {/if}
  {/each}
{/snippet}

<SplitPane
  vertical
  collapseBeta={!workspacesOpen}
  storageKey="artiq-web:manager-height"
>
  {#snippet alpha()}
    <TreeFilter {root}>
      {#snippet children(matches)}
        <table>
          <tbody>
            <RootRow filtering={matches !== undefined} />
            {#if matches !== undefined || root.expanded}
              {@render siblings(root.children, [], 1, matches)}
            {/if}
          </tbody>
        </table>
      {/snippet}
    </TreeFilter>
  {/snippet}

  {#snippet beta()}
    <CollapsiblePane
      title="Workspaces"
      storageKey="artiq-web:workspaces-open"
      bind:open={workspacesOpen}
    >
      <Workspaces />
    </CollapsiblePane>
  {/snippet}
</SplitPane>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
  }

  table :global(.invisible) {
    opacity: 0.5;
  }

  table :global(td) {
    white-space: nowrap;
  }

  table :global(td.name) {
    padding: 0;
  }

  table :global(td:not(:last-child)) {
    width: 1%;
  }

  table :global(tr:hover) {
    background: var(--color-bg-beta);
  }

  table :global(tr.selected) {
    background: var(--color-selected);
  }

  table :global(tr.dropTarget) {
    background: var(--color-drop-target);
  }
</style>
