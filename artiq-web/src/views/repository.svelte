<script lang="ts">
  import { onMount } from "svelte";
  import * as sync_struct from "sipyco-js/sync_struct";
  import type { Dict } from "sipyco-js/pyon";
  import { type Experiment, submit } from "artiq-js/experiment";
  import "../table.css";

  let experiments = $state<Array<Experiment & { name: string }>>([]);
  let loading = $state(true);
  let submitting = $state<string | null>(null);
  let msg = $state("");
  let err = $state("");

  onMount(() => {
    let active = true;

    const { store, stop } = sync_struct.from<Dict<string, Experiment>>({
      masterHostname: "localhost",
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
    msg = "";
    err = "";

    try {
      const rid = await submit("localhost", exp);
      msg = `Submitted ${exp.name} — RID ${rid}`;
    } catch (e) {
      err = e instanceof Error ? e.message : String(e);
    } finally {
      submitting = null;
    }
  };
</script>

<section>
  <table class="data-table">
    <thead>
      <tr>
        <th scope="col">Experiment</th>
        <th scope="col">File</th>
        <th scope="col">Action</th>
      </tr>
    </thead>
    <tbody>
      {#each experiments as experiment (experiment.name)}
        <tr>
          <th scope="row">{experiment.name}</th>
          <td>{experiment.file}</td>
          <td>
            <button
              class="button"
              disabled={submitting !== null}
              onclick={() => run(experiment)}
            >
              Run
            </button>
          </td>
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

  {#if msg}
    <p role="status">{msg}</p>
  {/if}

  {#if err}
    <p role="alert">{err}</p>
  {/if}
</section>
