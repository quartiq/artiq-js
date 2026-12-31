<script lang="ts">
  import Grid, { GridItem } from "@appulsauce/svelte-grid";
  import shellQuote from "shell-quote";
  import { modules } from "./modules";
  import type { leaves } from "./tree.svelte";
  import AppletHeader from "./AppletHeader.svelte";

  let {
    items,
    kiosk = false,
  }: {
    items: ReturnType<typeof leaves>;
    kiosk?: boolean;
  } = $props();

  let gap = $state(0);
  let rowHeight = $state(0);
</script>

<span
  class="grid-metrics"
  aria-hidden="true"
  bind:clientWidth={gap}
  bind:clientHeight={rowHeight}
></span>

{#if gap && rowHeight}
  <Grid
    cols={12}
    itemSize={{ height: rowHeight }}
    {gap}
    collision="shift"
    readOnly={kiosk}
  >
    {#each items as { leaf: applet, group } (applet)}
      {#if applet.visible}
        {@const [name, ...argv] = shellQuote.parse(applet.command) as string[]}
        {@const module = modules[name]}

        <GridItem
          x={applet.geometry?.x ?? 0}
          y={applet.geometry?.y ?? 0}
          w={applet.geometry?.w ?? module?.size?.w ?? 3}
          h={applet.geometry?.h ?? module?.size?.h ?? 10}
          min={{ w: 2, h: 3 }}
          onchange={({ item }) => {
            const { x, y, w, h } = item;
            applet.geometry = { x, y, w, h };
          }}
          previewClass="applet-preview"
        >
          {#snippet moveHandle({ moveStart })}
            <AppletHeader
              {applet}
              {group}
              {moveStart}
              onhide={() => (applet.visible = false)}
            />
          {/snippet}

          {#if kiosk}
            <AppletHeader {applet} {group} {kiosk} />
          {/if}

          <div class="body">
            {#key applet.command}
              <svelte:boundary>
                {#if module}
                  {@const View = module.default}
                  <View {argv} />
                {:else}
                  <p>Unknown applet module: "{name}"</p>
                {/if}

                {#snippet failed(error, reset)}
                  <div class="error">
                    <p>
                      {error instanceof Error ? error.message : String(error)}
                    </p>
                    <button class="button" type="button" onclick={reset}
                      >Retry</button
                    >
                  </div>
                {/snippet}
              </svelte:boundary>
            {/key}
          </div>
        </GridItem>
      {/if}
    {/each}
  </Grid>
{/if}

<style>
  .grid-metrics {
    position: absolute;
    visibility: hidden;
    pointer-events: none;
    width: var(--space-gamma);
    height: var(--space-alpha);
  }

  :global(.item-default) {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--color-bg-beta);
    border-radius: var(--radius-beta);
    background: var(--color-bg-alpha);
  }

  :global(.svelte-grid-extended .item-default.active-default) {
    z-index: 1;
  }

  :global(.svelte-grid-extended .item-default.non-active-default) {
    transition: none;
  }

  .body {
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    user-select: text;
  }

  :global(.applet-preview) {
    border-radius: var(--radius-beta);
    background: var(--color-drop-target);
    border: 1px solid Highlight;
  }

  .error {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-gamma);
    padding: var(--space-gamma);
  }
</style>
