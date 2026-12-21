<script lang="ts">
  import { onMount } from "svelte";
  import * as schedule from "artiq-js/schedule";
  import "../table.css";
  import Icon from "../Icon.svelte";

  let records = $state<Array<schedule.Run & { rid: number }>>([]);
  let terminating = $state<number | null>(null);
  let feedback = $state("");
  let error = $state("");

  const terminate = async (rid: number, force = false) => {
    terminating = rid;
    feedback = "";
    error = "";

    try {
      if (force) {
        await schedule.del("localhost", rid);
        feedback = `Deletion requested for RID ${rid}`;
      } else {
        await schedule.terminate("localhost", rid);
        feedback = `Termination requested for RID ${rid}`;
      }
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      terminating = null;
    }
  };

  onMount(() => {
    const { store, stop } = schedule.from({
      masterHostname: "localhost",
      onReceive: async () => {
        records = Array.from((await store).struct, ([rid, run]) => ({
          rid,
          ...run,
          expid: { ...run.expid },
        }));
      },
    });

    return stop;
  });
</script>

{#if feedback}
  <p role="status">{feedback}</p>
{/if}
{#if error}
  <p role="alert">{error}</p>
{/if}

<table class="data-table">
  <thead>
    <tr>
      <th scope="col">Actions</th>
      <th scope="col">RID</th>
      <th scope="col">Pipeline</th>
      <th scope="col">Status</th>
      <th scope="col">Priority</th>
      <th scope="col">Due date</th>
      <th scope="col">Revision</th>
      <th scope="col">File</th>
      <th scope="col">Class</th>
    </tr>
  </thead>
  <tbody>
    {#each records as run (run.rid)}
      <tr>
        <td>
          <button
            title="Request graceful termination"
            aria-label={`Request termination of RID ${run.rid}`}
            disabled={terminating !== null}
            onclick={() => terminate(run.rid)}
          >
            <Icon name="stop" />
          </button>
          <button
            title="Force-stop and delete run"
            aria-label={`Force-stop and delete RID ${run.rid}`}
            disabled={terminating !== null}
            onclick={() => terminate(run.rid, true)}
          >
            <Icon name="trash" />
          </button>
        </td>
        <th scope="row">{run.rid}</th>
        <td>{run.pipeline}</td>
        <td>{run.status}</td>
        <td>{run.priority}</td>
        <td>
          {run.due_date === null
            ? "—"
            : new Date(run.due_date * 1000).toLocaleString("en-EN")}
        </td>
        <td>{run.expid.repo_rev ?? "—"}</td>
        <td>{run.expid.file}</td>
        <td>{run.expid.class_name}</td>
      </tr>
    {:else}
      <tr>
        <td colspan="9">No scheduled experiments.</td>
      </tr>
    {/each}
  </tbody>
</table>
