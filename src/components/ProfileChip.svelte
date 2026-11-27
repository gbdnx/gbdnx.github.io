<script lang="ts">
  // A filled label in an obstacle side view, sized to its text. The fill carries the check's state and the
  // text sits on it in the matching ink, like the GO / NO-GO badges.
  import type { ProfileStatus } from '../lib/profile';

  interface Props {
    /** Anchor point: the chip's left edge (start) or right edge (end), and its vertical centre. */
    x: number;
    y: number;
    anchor: 'start' | 'end';
    text: string;
    status: ProfileStatus;
  }
  let { x, y, anchor, text, status }: Props = $props();

  const PAD = 4;
  const H = 15;
  let el: SVGTextElement | undefined = $state();
  // Monospace digits and a 10px face: a fair first guess until the browser measures the text.
  let tw = $state(0);
  const textW = $derived(tw || text.length * 6);
  $effect(() => {
    void text;
    if (el) tw = el.getComputedTextLength();
  });
  const left = $derived(anchor === 'start' ? x : x - textW - 2 * PAD);
</script>

<g class="chip {status}">
  <rect x={left} y={y - H / 2} width={textW + 2 * PAD} height={H} rx="3" />
  <text bind:this={el} x={left + PAD} y={y + 3.5}>{text}</text>
</g>

<style>
  .chip rect {
    fill: var(--surface);
    stroke: var(--control);
    stroke-width: 1;
  }
  .chip text {
    fill: var(--ink);
    font-family: var(--mono);
    font-variant-numeric: tabular-nums;
    font-size: 10px;
    font-weight: 600;
  }
  .chip.pos rect {
    fill: var(--pos);
    stroke: var(--pos);
  }
  .chip.pos text {
    fill: var(--on-pos);
  }
  .chip.neg rect {
    fill: var(--neg);
    stroke: var(--neg);
  }
  .chip.neg text {
    fill: var(--on-neg);
  }
  .chip.warn rect {
    fill: var(--warn);
    stroke: var(--warn);
  }
  .chip.warn text {
    fill: var(--on-warn);
  }
</style>
