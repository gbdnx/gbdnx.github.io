<script lang="ts">
  import { S } from '../lib/strings';

  interface Props {
    /** One row per prefilled value, label in lower case. Rows with the same text are shown once, their labels joined. */
    rows: { label: string; text: string }[];
  }
  let { rows }: Props = $props();
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

  const merged = $derived.by(() => {
    const out: { labels: string[]; text: string }[] = [];
    for (const r of rows) {
      if (!r.text) continue;
      const hit = out.find((o) => o.text === r.text);
      if (hit) {
        if (!hit.labels.includes(r.label)) hit.labels.push(r.label);
      } else out.push({ labels: [r.label], text: r.text });
    }
    return out;
  });
</script>

{#if merged.length}
  <details class="sub fsrc">
    <summary>{S.sourcesFor}</summary>
    <dl>
      {#each merged as m (m.text)}
        <dt>{cap(S.list(m.labels))}</dt>
        <dd>{m.text}</dd>
      {/each}
    </dl>
  </details>
{/if}

<style>
  .fsrc {
    grid-column: 1 / -1;
  }
  .fsrc summary {
    color: var(--muted);
  }
  dl {
    margin: 0 0 0.5rem;
    font-size: 0.85rem;
  }
  dt {
    font-weight: 600;
  }
  dd {
    margin: 0 0 0.4rem;
    color: var(--muted);
  }
</style>
