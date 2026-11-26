<script lang="ts">
  import type { Flag } from '../lib/model';
  import { S } from '../lib/strings';
  let { flags, only }: { flags: Flag[]; only?: Flag['level'][] } = $props();
  const shown = $derived(only ? flags.filter((f) => only.includes(f.level)) : flags);
</script>

{#if shown.length}
  <ul class="flags">
    {#each shown as f}
      <li>
        {#if f.level === 'unverified'}<span class="chip warn">{S.unverified}</span>{:else if f.level === 'placeholder'}<span class="chip warn">{S.placeholder}</span>{:else}<span class="chip">{S.note}</span>{/if}
        <span>{f.text}</span>
      </li>
    {/each}
  </ul>
{/if}
