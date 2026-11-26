<script lang="ts">
  import type { WbPoint } from '../lib/wb';
  import { S } from '../lib/strings';
  import { num } from '../lib/format';

  interface Props {
    vertices: [number, number][]; // [weight, arm]
    loaded: WbPoint;
    zeroFuel: WbPoint;
    loadedOk: boolean;
    zeroFuelOk: boolean;
    description: string;
    /** Legend name for `vertices` (for example Utility). Empty: no legend entry. */
    envelopeLabel?: string;
    /** A second envelope drawn as an outline inside the first (the utility envelope). */
    utility?: [number, number][] | null;
  }
  let { vertices, loaded, zeroFuel, loadedOk, zeroFuelOk, description, envelopeLabel = '', utility = null }: Props = $props();

  const W = 360;
  const H = 280;
  const pad = { l: 52, r: 14, t: 12, b: 40 };

  function niceStep(range: number, target = 6): number {
    const raw = range / target;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const n = raw / mag;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
  }

  const dom = $derived.by(() => {
    const ws = vertices.map((v) => v[0]);
    const as = vertices.map((v) => v[1]);
    const wMin0 = Math.min(...ws);
    const wMax0 = Math.max(...ws);
    const aMin0 = Math.min(...as);
    const aMax0 = Math.max(...as);
    // Include the points, but never let one wild point squash the envelope to nothing.
    const span = Math.max(aMax0 - aMin0, 1);
    const clampA = (a: number) => Math.min(Math.max(a, aMin0 - span), aMax0 + span);
    const wSpan = Math.max(wMax0 - wMin0, 100);
    const clampW = (w: number) => Math.min(Math.max(w, wMin0 - wSpan), wMax0 + wSpan);
    const pts = [loaded, zeroFuel].filter((p) => p.weightLb > 0);
    const aMin = Math.min(aMin0, ...pts.map((p) => clampA(p.armIn))) - span * 0.08;
    const aMax = Math.max(aMax0, ...pts.map((p) => clampA(p.armIn))) + span * 0.08;
    const wMin = Math.min(wMin0, ...pts.map((p) => clampW(p.weightLb))) - wSpan * 0.06;
    const wMax = Math.max(wMax0, ...pts.map((p) => clampW(p.weightLb))) + wSpan * 0.06;
    return { aMin, aMax, wMin, wMax, clampA, clampW };
  });

  const x = (a: number) => pad.l + ((dom.clampA(a) - dom.aMin) / (dom.aMax - dom.aMin)) * (W - pad.l - pad.r);
  const y = (w: number) => H - pad.b - ((dom.clampW(w) - dom.wMin) / (dom.wMax - dom.wMin)) * (H - pad.t - pad.b);

  const xTicks = $derived.by(() => {
    const s = niceStep(dom.aMax - dom.aMin);
    const out: number[] = [];
    for (let v = Math.ceil(dom.aMin / s) * s; v <= dom.aMax; v += s) out.push(Math.round(v * 100) / 100);
    return out;
  });
  const yTicks = $derived.by(() => {
    const s = niceStep(dom.wMax - dom.wMin, 5);
    const out: number[] = [];
    for (let v = Math.ceil(dom.wMin / s) * s; v <= dom.wMax; v += s) out.push(Math.round(v));
    return out;
  });

  const pts = (vs: [number, number][]) => vs.map((v) => `${x(v[1])},${y(v[0])}`).join(' ');
  const poly = $derived(pts(vertices));
  const utilPoly = $derived(utility ? pts(utility) : '');
</script>

<figure class="chart">
  <svg viewBox="0 0 {W} {H}" role="img" aria-label="{S.envelopeTitle}. {description}">
    <g class="grid">
      {#each xTicks as t}
        <line x1={x(t)} x2={x(t)} y1={pad.t} y2={H - pad.b} />
        <text x={x(t)} y={H - pad.b + 16} text-anchor="middle">{num(t, Number.isInteger(t) ? 0 : 1)}</text>
      {/each}
      {#each yTicks as t}
        <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
        <text x={pad.l - 6} y={y(t) + 4} text-anchor="end">{num(t, 0)}</text>
      {/each}
    </g>
    <text class="axis" x={(pad.l + W - pad.r) / 2} y={H - 6} text-anchor="middle">{S.axisArm}</text>
    <text class="axis" transform="translate(12 {(pad.t + H - pad.b) / 2}) rotate(-90)" text-anchor="middle">{S.axisWeight}</text>
    <polygon class="env" points={poly} />
    {#if utilPoly}<polygon class="util" points={utilPoly} />{/if}
    {#if zeroFuel.weightLb > 0 && loaded.weightLb > 0}
      <line class="burn" x1={x(zeroFuel.armIn)} y1={y(zeroFuel.weightLb)} x2={x(loaded.armIn)} y2={y(loaded.weightLb)} />
      <rect
        class="pt zf"
        class:bad={!zeroFuelOk}
        x={x(zeroFuel.armIn) - 6}
        y={y(zeroFuel.weightLb) - 6}
        width="12"
        height="12"
      />
      <circle class="pt ld" class:bad={!loadedOk} cx={x(loaded.armIn)} cy={y(loaded.weightLb)} r="7" />
    {/if}
  </svg>
  <figcaption class="legend">
    {#if envelopeLabel}
      <span><svg width="14" height="14" aria-hidden="true"><rect class="env" x="1" y="1" width="12" height="12" /></svg>{envelopeLabel}</span>
    {/if}
    {#if utilPoly}
      <span><svg width="14" height="14" aria-hidden="true"><rect class="util" x="1.5" y="1.5" width="11" height="11" /></svg>{S.legendUtility}</span>
    {/if}
    <span><svg width="14" height="14" aria-hidden="true"><circle class="pt ld" class:bad={!loadedOk} cx="7" cy="7" r="6" /></svg>{S.legendLoaded}</span>
    <span><svg width="14" height="14" aria-hidden="true"><rect class="pt zf" class:bad={!zeroFuelOk} x="1" y="1" width="12" height="12" /></svg>{S.legendZeroFuel}</span>
  </figcaption>
</figure>
