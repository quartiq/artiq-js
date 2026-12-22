<script lang="ts">
  import { onMount } from "svelte";
  import * as sync_struct from "sipyco-js/sync_struct";
  import type { Dict } from "sipyco-js/pyon";
  import { type Experiment, submit } from "artiq-js/experiment";
  import { connection } from "../connection";
  import { status } from "../status.svelte";
  import "../table.css";
  import Icon from "../Icon.svelte";

  let experiments = $state<Array<Experiment & { name: string }>>([]);
  let loading = $state(true);
  let submitting = $state<string | null>(null);

  onMount(() => {
    let active = true;

    const { store, stop } = sync_struct.from<Dict<string, Experiment>>({
      masterHostname: connection.master,
      notifierName: "explist",
      onReceive: async () => {
        const { struct } = await store;
        if (!active) return;

        experiments = Array.from(struct, ([name, experiment]) => ({
          name,
          ...experiment,
          scheduler_defaults: { ...experiment.scheduler_defaults },
        })).sort((a, b) => a.name.localeCompare(b.name));

        loading = false;
      },
    });

    return () => {
      active = false;
      stop();
    };
  });

  const run = async (exp: Experiment & { name: string }) => {
    submitting = exp.name;

    try {
      const rid = await submit(connection.master, exp);
      status.show(`Submitted ${exp.name} — RID ${rid}`);
    } catch (e) {
      status.fail(e);
    } finally {
      submitting = null;
    }
  };
</script>

<section>
  <table class="data-table">
    <thead>
      <tr>
        <th scope="col">Run</th>
        <th scope="col">Experiment</th>
        <th scope="col">File</th>
      </tr>
    </thead>
    <tbody>
      {#each experiments as experiment (experiment.name)}
        <tr>
          <td>
            <button
              title="Run experiment"
              aria-label={`Run ${experiment.name}`}
              disabled={submitting !== null}
              onclick={() => run(experiment)}
            >
              <Icon name="play" />
            </button>
          </td>
          <th scope="row">{experiment.name}</th>
          <td>{experiment.file}</td>
        </tr>
      {:else}
        <tr>
          <td colspan="3">
            {loading
              ? "Loading experiments…"
              : "No experiments discovered yet."}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</section>
