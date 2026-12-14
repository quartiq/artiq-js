<script>
  import { useRepository } from "artiq-webmaster";
  import { directoryFs } from "artiq-webmaster/directory";
  import * as pc_rpc from "sipyco-js/pc_rpc";
  import { repository } from "./repository.svelte.js";

  const supported = typeof window.showDirectoryPicker === "function";

  const select = async (local) => {
    repository.busy = true;
    repository.error = "";

    try {
      const directory = local
        ? await window.showDirectoryPicker({ mode: "read" })
        : undefined;

      console.time("Mount repository");
      await useRepository(directory ? directoryFs(directory) : undefined);
      console.timeEnd("Mount repository");

      repository.name = directory?.name ?? "Master repository";
      repository.local = local;

      console.time("Scan repository");
      const response = await pc_rpc.from({
        masterHostname: "localhost",
        targetName: "experiment_db",
        methodName: "scan_repository",
        kwargs: {},
        onError: (reason) => {
          repository.error = reason;
        },
      });
      console.timeEnd("Scan repository");

      if (!response) {
        repository.error ||= "Repository scan failed.";
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        repository.error =
          error instanceof Error ? error.message : String(error);
      }
    } finally {
      repository.busy = false;
    }
  };
</script>

<div>
  <span>Repository: {repository.name}</span>

  <button
    class="button"
    disabled={!supported || repository.busy}
    onclick={() => select(true)}
    title={supported ? undefined : "Folder selection is unavailable in this browser"}
  >
    Choose local folder…
  </button>

  {#if repository.local}
    <button
      class="button"
      disabled={repository.busy}
      onclick={() => select(false)}
    >
      Use master repository
    </button>
  {/if}

  {#if repository.busy}
    <span role="status">Changing repository…</span>
  {/if}
</div>

{#if repository.error}
  <p role="alert">{repository.error}</p>
{/if}

<style>
  div {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
</style>
