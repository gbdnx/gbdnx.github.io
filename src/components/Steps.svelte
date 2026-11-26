<script lang="ts">
  import { S } from '../lib/strings';

  interface Props {
    labels: string[];
    /** Index of the current step. */
    current: number;
  }
  let { labels, current }: Props = $props();
</script>

<!-- Progress is a fill on each step, never a bar along an edge. -->
<ol class="steps" aria-label={S.setupSteps} style="--n: {labels.length}">
  {#each labels as label, i (label)}
    <li class:done={i < current} class:now={i === current} aria-current={i === current ? 'step' : undefined}>
      <span class="n num" aria-hidden="true">{i + 1}</span>
      <span class="l">{label}</span>
      {#if i < current}<span class="visually-hidden">, {S.stepDone}</span>{/if}
    </li>
  {/each}
</ol>

<style>
  .steps {
    list-style: none;
    margin: 0 0 0.75rem;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: 0.3rem;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0.45rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    color: var(--muted);
    font-size: 0.78rem;
    line-height: 1.15;
    min-height: 2.6rem;
  }
  li.done {
    background: var(--surface);
    color: var(--ink);
  }
  li.now {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
    font-weight: 700;
  }
  .n {
    font-weight: 700;
  }
</style>
