<script module lang="ts">
  import * as ccb from "artiq-js/ccb";
  import { leafFrom, newLeaf } from "./applets/tree.svelte";
  import { write } from "./applets/workspaces/workspace.svelte";
  import * as permission from "./applets/permission";
  import { connection } from "../connection";

  const create_applet = (args: ccb.CreateArgs) => {
    if (!permission.granted("allowCreation", args)) return;

    const { group, ...props } = args;
    const leaf = Object.assign(leafFrom(args) ?? newLeaf(args), props);
    if (!permission.granted("allowVisCtrl", args)) return;

    leaf.visible = true;
  };

  const restart_applet = (key: ccb.TargetKey) => {
    permission.leavesByPolicy("allowVisCtrl", key).forEach((applet) => {
      applet.visible = true;
    });
  };

  const disable_applet = (key: ccb.TargetKey) => {
    permission.leavesByPolicy("allowVisCtrl", key).forEach((applet) => {
      applet.visible = false;
    });
  };

  export const init = () => {
    $effect(() => write());

    return ccb.listen(connection.master, {
      create_applet,
      restart_applet,
      disable_applet,

      // TODO: remove legacy alias from ARTIQ, see: https://git.m-labs.hk/M-Labs/artiq/issues/1871
      disable_applet_group: ({ group }) =>
        disable_applet({ group, name: null }),
    });
  };
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import * as datasets from "./applets/datasets.svelte";
  import SplitPane from "../SplitPane.svelte";
  import Grid from "./applets/Grid.svelte";
  import Manager from "./applets/Manager.svelte";

  const readOnly = new URLSearchParams(window.location.search).has("readonly");

  onMount(datasets.listen);
</script>

{#if readOnly}
  <section class="readonly">
    <Grid {readOnly} />
  </section>
{:else}
  <SplitPane>
    {#snippet alpha()}
      <Manager />
    {/snippet}
    {#snippet beta()}
      <Grid />
    {/snippet}
  </SplitPane>
{/if}

<style>
  .readonly {
    height: 100%;
    overflow: auto;
  }
</style>
