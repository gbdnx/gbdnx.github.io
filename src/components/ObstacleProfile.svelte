<script lang="ts">
  // Side view of an obstacle check: the runway, the 50 ft point, the climb or approach path and the obstacle,
  // drawn from the check's own numbers (lib/profile.ts). Heights are exaggerated and the diagram says by how much.
  import type { ApproachProfile, ClimbProfile, VDim } from '../lib/profile';
  import { S } from '../lib/strings';
  import * as F from '../lib/format';
  import type { Units } from '../lib/units';
  import ProfileChip from './ProfileChip.svelte';

  interface Props {
    profile: ClimbProfile | ApproachProfile;
    units: Units;
  }
  let { profile: p, units }: Props = $props();

  const fm = $derived(F.fmt(units));
  const f = $derived(p.frame);
  const ftDown = (n: number) => F.ft(n, 'down');
  const ftUp = (n: number) => F.ft(n, 'up');
  const tick = (v: number) => F.num(Math.abs(v) < 1e-9 ? 0 : v, 0);
  const n = $derived(F.num(f.exaggeration, 0));

  const aria = $derived.by(() => {
    if (p.kind === 'climb') {
      const c = p.clearance;
      return S.profClimbAria({
        fifty: fm.d(p.fifty.m, 'up'),
        tora: fm.d(p.toraM, 'down'),
        obstacle: F.ft(p.obstacle.heightFt),
        at: fm.d(p.obstacle.atM),
        height: c ? ftDown(c.ft + p.obstacle.heightFt) : null,
        gap: c ? (c.ft >= 0 ? ftDown(c.ft) : ftUp(-c.ft)) : null,
        low: c !== null && c.ft < 0,
      });
    }
    return S.profApproachAria({
      obstacle: F.ft(p.obstacle.heightFt),
      at: fm.d(p.obstacle.atM),
      path: ftDown(p.margin.ft + p.obstacle.heightFt),
      moved: p.fifty.movedM > 0 ? fm.d(p.fifty.movedM, 'up') : null,
      lda: p.effectiveLdaM !== null ? fm.d(p.effectiveLdaM, 'down') : null,
      factored: fm.d(p.landing.m, 'up'),
      gap: p.spareM !== null ? (p.spareM >= 0 ? fm.d(p.spareM, 'down') : fm.d(-p.spareM, 'up')) : null,
      short: p.spareM !== null && p.spareM < 0,
    });
  });

  const spareText = (m: number) => (m >= 0 ? S.profSpare(fm.d(m, 'down')) : S.profShort(fm.d(-m, 'up')));

  // Under the runway: the factored distance from the 50 ft point, then the LDA with the margin chip beside it.
  const ldaLabel = $derived.by(() => {
    if (p.kind !== 'approach' || p.ldaM === null) return null;
    return {
      name: p.lost ? S.effectiveLda : S.lda,
      value: fm.d(p.effectiveLdaM ?? p.ldaM, 'down'),
      chip: p.spareM !== null ? spareText(p.spareM) : null,
      x: Math.min(p.runway.x2, f.right),
    };
  });
  let ldaText: SVGTextElement | undefined = $state();
  let ldaW = $state(0);
  $effect(() => {
    void ldaLabel?.name;
    void ldaLabel?.value;
    if (ldaText) ldaW = ldaText.getComputedTextLength();
  });

  const unit = $derived(S.unit[units.distance]);
  /** Ticks at the end of a vertical dimension, px. */
  const T = 3;
</script>

{#snippet vdim(d: VDim)}
  <!-- Ticks at both heights. Where the path runs through the obstacle the line is cut through the block. -->
  {@const half = d.ft < 0 ? p.obstacle.w / 2 + T : T}
  <g class="dim" class:inside={d.ft < 0}>
    <line x1={d.x} x2={d.x} y1={d.yObstacle} y2={d.yPath} />
    <line class="tick" x1={d.x - half} x2={d.x + half} y1={d.yPath} y2={d.yPath} />
    <line class="tick" x1={d.x - half} x2={d.x + half} y1={d.yObstacle} y2={d.yObstacle} />
  </g>
{/snippet}

<figure class="chart profile">
  <svg viewBox="0 0 {f.width} {f.height}" role="img" aria-label={aria}>
    <title>{aria}</title>
    <g class="grid" aria-hidden="true">
      {#each f.yTicks as t}
        {#if t.value > 0}<line x1={f.left} x2={f.right} y1={t.at} y2={t.at} />{/if}
        <text class="tk" x={f.left - 5} y={t.at + 3.5} text-anchor="end">{tick(t.value)}</text>
      {/each}
      {#each f.xTicks as t}
        <text class="tk" x={t.at} y={f.xTickY} text-anchor="middle">{tick(t.value)}</text>
      {/each}
    </g>
    <line class="ground" x1={f.left} x2={f.right} y1={f.ground} y2={f.ground} />
    <text class="axis" x={f.left - 26} y={f.top - 12}>{S.profAxisHeight}</text>
    <text class="axis" x={f.right} y={f.top - 12} text-anchor="end">{S.profHeights(n)}</text>
    <text class="axis" x={f.left} y={f.titleY}
      >{p.kind === 'climb' ? S.profAxisFromStart(unit) : S.profAxisFromThreshold(unit)}</text
    >

    {#if p.kind === 'climb'}
      <rect class="runway" x={p.runway.x1} y={f.ground} width={p.runway.x2 - p.runway.x1} height="5" />
      <text class="lbl" x={p.runway.x2} y={f.ground + 18} text-anchor="end"
        >{S.tora} <tspan class="num">{fm.d(p.toraM, 'down')}</tspan></text
      >
      <line class="drop" x1={p.fifty.x} x2={p.fifty.x} y1={p.fifty.y} y2={f.ground} />
      <line class="path" x1={p.climb.x1} y1={p.climb.y1} x2={p.climb.x2} y2={p.climb.y2} />
      <rect class="obstacle" x={p.obstacle.x} y={p.obstacle.y} width={p.obstacle.w} height={p.obstacle.h} />
      <circle class="dot" cx={p.fifty.x} cy={p.fifty.y} r="4" />
      <text class="lbl" x={p.fifty.x - 8} y={p.fifty.y - 6} text-anchor="end">{S.obsMoves}</text>
      {#if p.clearance}
        {@const c = p.clearance}
        {@render vdim(c)}
        {#if c.ft >= 0}
          <ProfileChip x={c.x + 7} y={(c.yObstacle + c.yPath) / 2} anchor="start" text={S.profClear(ftDown(c.ft))} status={p.status} />
        {:else}
          <ProfileChip x={c.x - 7} y={c.yObstacle - 12} anchor="end" text={S.profTooLow(ftUp(-c.ft))} status={p.status} />
        {/if}
      {/if}
    {:else}
      {#if p.lost}
        <rect class="runway lost" x={p.lost.x1 + 0.5} y={f.ground + 0.5} width={Math.max(0, p.lost.x2 - p.lost.x1 - 1)} height="4" />
        <rect class="runway" x={p.lost.x2} y={f.ground} width={Math.max(0, p.runway.x2 - p.lost.x2)} height="5" />
      {:else}
        <rect class="runway" x={p.runway.x1} y={f.ground} width={p.runway.x2 - p.runway.x1} height="5" />
      {/if}
      {#if p.bookPath}
        <line class="book" x1={p.bookPath.x1} y1={p.bookPath.y1} x2={p.bookPath.x2} y2={p.bookPath.y2} />
      {/if}
      <line class="drop" x1={p.fifty.x} x2={p.fifty.x} y1={p.fifty.y} y2={f.ground} />
      <line class="path" x1={p.path.x1} y1={p.path.y1} x2={p.path.x2} y2={p.path.y2} />
      <rect class="obstacle" x={p.obstacle.x} y={p.obstacle.y} width={p.obstacle.w} height={p.obstacle.h} />
      <circle class="dot" cx={p.fifty.x} cy={p.fifty.y} r="4" />
      <text class="lbl" x={p.fifty.x + 8} y={p.fifty.y - 6}>{S.obsMoves}</text>
      {@render vdim(p.margin)}
      {#if p.margin.ft >= 0}
        <ProfileChip x={p.margin.x - 7} y={(p.margin.yObstacle + p.margin.yPath) / 2} anchor="end" text={S.profClear(ftDown(p.margin.ft))} status="none" />
      {:else}
        <ProfileChip x={p.margin.x + 7} y={Math.min(p.margin.yObstacle, p.margin.yPath) - 12} anchor="start" text={S.profOverPath(ftUp(-p.margin.ft))} status="none" />
      {/if}
      <g class="dim">
        <line x1={p.landing.x1} x2={p.landing.x2} y1={f.ground + 12} y2={f.ground + 12} />
        <line x1={p.landing.x1} x2={p.landing.x1} y1={f.ground + 9} y2={f.ground + 15} />
        <line x1={p.landing.x2} x2={p.landing.x2} y1={f.ground + 9} y2={f.ground + 15} />
      </g>
      <text class="lbl" x={Math.min(p.landing.x1, f.width - 2 - (S.factored.length + 7) * 5.8)} y={f.ground + 25}>{S.factored} <tspan class="num">{fm.d(p.landing.m, 'up')}</tspan></text>
      {#if ldaLabel}
        <text bind:this={ldaText} class="lbl" x={ldaLabel.x} y={f.ground + 42} text-anchor="end"
          >{ldaLabel.name} <tspan class="num">{ldaLabel.value}</tspan></text
        >
        {#if ldaLabel.chip}
          <ProfileChip x={ldaLabel.x - (ldaW || 100) - 6} y={f.ground + 38.5} anchor="end" text={ldaLabel.chip} status={p.status} />
        {/if}
      {/if}
    {/if}
  </svg>
  {#if p.kind === 'approach' && p.bookPath}
    <figcaption class="legend">
      <span><svg width="18" height="10" aria-hidden="true"><line class="path" x1="1" x2="17" y1="5" y2="5" /></svg>{S.profLegendPath}</span>
      <span><svg width="18" height="10" aria-hidden="true"><line class="book" x1="1" x2="17" y1="5" y2="5" /></svg>{S.profLegendBook}</span>
    </figcaption>
  {/if}
</figure>

<style>
  .profile text {
    font-family: var(--sans);
    font-size: 10px;
  }
  .profile .tk,
  .profile .num {
    font-family: var(--mono);
    font-variant-numeric: tabular-nums;
  }
  .profile .tk,
  .profile .axis {
    fill: var(--muted);
  }
  .profile .lbl {
    fill: var(--ink);
  }
  .ground {
    stroke: var(--control);
    stroke-width: 1;
  }
  .runway {
    fill: var(--muted);
  }
  .runway.lost {
    fill: none;
    stroke: var(--muted);
    stroke-width: 1;
  }
  .obstacle {
    fill: var(--faint);
  }
  .path {
    stroke: var(--accent);
    stroke-width: 2;
    stroke-linecap: round;
  }
  .book {
    stroke: var(--muted);
    stroke-width: 1;
  }
  .drop {
    stroke: var(--control);
    stroke-width: 1;
  }
  .dot {
    fill: var(--accent);
    stroke: var(--card);
    stroke-width: 2;
  }
  .dim line {
    stroke: var(--ink);
    stroke-width: 1;
  }
  .dim.inside line:not(.tick) {
    stroke: var(--card);
    stroke-width: 2;
  }
  .legend .path,
  .legend .book {
    fill: none;
  }
</style>
