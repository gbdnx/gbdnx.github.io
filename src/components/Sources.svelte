<script lang="ts">
  import type { SourceNote } from '../lib/model';
  let { sources }: { sources: SourceNote[] } = $props();
</script>

{#if sources.length}
  <ul class="sources">
    {#each sources as s}
      <li>
        {#if s.url}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.text}</a>{:else}{s.text}{/if}
      </li>
    {/each}
  </ul>
{/if}
