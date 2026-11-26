<script lang="ts">
  import type { Flag } from '../lib/model';
  let { flags }: { flags: Flag[] } = $props();
</script>

{#if flags.length}
  <ul class="notes">
    {#each flags as f}<li>{f.text}</li>{/each}
  </ul>
{/if}
