<script lang="ts">
  import { onMount } from "svelte";
  import * as dbio from "./dbio";
  import Import from "./workspaces/Import.svelte";
  import WorkspaceRow from "./workspaces/WorkspaceRow.svelte";

  const target = "/applets";
  let keys: dbio.Key[] = $state([]);

  const refresh = () => {
    keys = dbio.keys(target).sort((a, b) => a.name.localeCompare(b.name));
  };

  onMount(() => {
    refresh();
    return dbio.onChange(target, refresh);
  });
</script>

<section>
  <Import {target} onchange={refresh} />

  <ul>
    {#each keys as key (key.name)}
      <WorkspaceRow {key} onchange={refresh} />
    {/each}
  </ul>
</section>

<style>
  ul {
    margin: var(--space-gamma) 0 0;
    padding: 0;
  }
</style>
