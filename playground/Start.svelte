<script>
  let Dashboard = $state();
  let status = $state("Starting Linux…");
  let kernelLog = $state("");

  async function start() {
    const { run, vm } = await import("artiq-webmaster");
    vm.exec("dmesg").then(({ exitCode, stdout }) => {
      if (exitCode === 0) kernelLog = stdout.trimEnd();
    }).catch(console.debug);
    const sources = import.meta.glob("./**/*.py", {
      query: "?raw",
      import: "default",
      eager: true,
      base: "./repository",
    });
    const repository = Object.fromEntries(
      Object.entries(sources).map(([path, source]) => [path.slice(2), source]),
    );
    await run("./runtime.bin", console.debug, repository, (message) => (status = message));
    return (await import("./App.svelte")).default;
  }

  const ready = start();
</script>

{#if Dashboard}
  <Dashboard />
{:else}
  <main>
    <h1>ARTIQ playground</h1>
    <p>Linux, Python, and ARTIQ run in this tab.</p>
    {#await ready}
      <p role="status">{status}</p>
      <progress aria-label={status}></progress>
    {:then app}
      <p role="status">ARTIQ master is ready.</p>
      <button class="button primary" onclick={() => (Dashboard = app)}>Launch ARTIQ web</button>
    {:catch error}
      <p role="alert">{String(error)}</p>
    {/await}
    {#if kernelLog}
      <details>
        <summary>Linux boot log</summary>
        <pre>{kernelLog}</pre>
      </details>
    {/if}
  </main>
{/if}

<style>
  main {
    max-width: 32rem;
    margin: 15vh auto;
    padding: 1rem;
    font: 1rem/1.5 system-ui, sans-serif;
  }

  button {
    margin-top: 0.75rem;
    font: inherit;
    cursor: pointer;
  }

  details {
    margin-top: 1rem;
  }

  pre {
    max-height: 14rem;
    overflow: auto;
  }
</style>
