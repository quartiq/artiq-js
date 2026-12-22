<script module lang="ts">
  import * as broadcast from "sipyco-js/broadcast";
  import { connection } from "../connection";

  type LogRecord = [
    level: number,
    source: string,
    time: number,
    message: string,
  ];

  let records: LogRecord[] = $state([]);

  export const init = () =>
    broadcast.subscribe<LogRecord>({
      masterHostname: connection.master,
      targetName: "log",
      onReceive: (record) => records.push(record),
    });
</script>

<script lang="ts">
  import { tick } from "svelte";
  import "../table.css";

  let table: HTMLTableElement;

  $effect.pre(() => {
    // Track incoming records before the table updates.
    records.length;

    const container = table?.closest("main");
    if (!container) return;

    const atBottom =
      container.scrollTop + container.clientHeight >=
      container.scrollHeight - 1;

    if (atBottom) {
      tick().then(() => (container.scrollTop = container.scrollHeight));
    }
  });
</script>

<table class="data-table" bind:this={table}>
  <thead>
    <tr>
      <th scope="col">Level</th>
      <th scope="col">Source</th>
      <th scope="col">Time</th>
      <th scope="col">Message</th>
    </tr>
  </thead>
  <tbody>
    {#each records as r}
      <tr>
        {#each r as v}
          <td>{v}</td>
        {/each}
      </tr>
    {/each}
  </tbody>
</table>
