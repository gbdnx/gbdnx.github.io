<script lang="ts">
  import { S } from '../lib/strings';
  import type { WizardStep } from '../lib/setup';

  interface Props {
    steps: (WizardStep & { label: string })[];
    /** Opens a step. Only called for enabled steps. */
    onselect: (s: WizardStep) => void;
  }
  let { steps, onselect }: Props = $props();
  const currentIndex = $derived(steps.findIndex((s) => s.current));
</script>

<!-- Progress is a fill on each step, never a bar along an edge. Each step reached so far is a button. -->
<ol class="steps" aria-label={S.setupSteps} style="--n: {steps.length}">
  {#each steps as s, i (s.label)}
    <li>
      <button
        type="button"
        class:done={i < currentIndex}
        class:now={s.current}
        aria-current={s.current ? 'step' : undefined}
        disabled={!s.enabled}
        onclick={() => onselect(s)}
      >
        <span class="n num" aria-hidden="true">{i + 1}</span>
        <span class="l">{s.label}</span>
        {#if i < currentIndex}<span class="visually-hidden">, {S.stepDone}</span>{/if}
      </button>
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
  }
  button {
    flex: 1;
    min-width: 0;
    justify-content: flex-start;
    gap: 0.35rem;
    padding: 0.35rem 0.45rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: transparent;
    color: var(--muted);
    font-size: 0.78rem;
    line-height: 1.15;
    min-height: 44px;
    text-align: left;
  }
  button:disabled {
    opacity: 1;
    cursor: default;
  }
  /* A step ahead that can open (Check, once something is chosen) reads as a button. */
  button:not(:disabled):not(.now):not(.done) {
    border-color: var(--control);
    color: var(--ink);
  }
  button:not(:disabled):not(.now):hover {
    border-color: var(--ink);
  }
  button.done {
    background: var(--surface);
    color: var(--ink);
  }
  button.now {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
    font-weight: 700;
  }
  .n {
    font-weight: 700;
  }
</style>
