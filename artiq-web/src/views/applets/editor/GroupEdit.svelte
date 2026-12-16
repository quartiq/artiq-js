<script lang="ts">
  import type { Group } from "artiq-js/ccb";
  import { branchFrom } from "../tree.svelte";
  import type { BranchNode } from "../tree.svelte";
  import type { GroupDraft } from "./GroupEditor.svelte";
  import GroupEditor from "./GroupEditor.svelte";

  let {
    branch,
    group,
  }: {
    branch: BranchNode;
    group: Group;
  } = $props();

  let editor: ReturnType<typeof GroupEditor>;

  const update = (draft: GroupDraft) => {
    const existing = branchFrom([...group, draft.name]);
    if (existing && existing !== branch) return "Name already exists.";

    Object.assign(branch, draft);
  };
</script>

<button type="button" onclick={() => editor.open(branch)}> Edit </button>
<GroupEditor bind:this={editor} title="Edit group" onsave={update} />
