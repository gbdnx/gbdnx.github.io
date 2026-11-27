<script lang="ts">
  // Step 2 of the airfield setup: the airfield and each runway, prefilled and editable. Nothing is
  // stored until Confirm. Distances are held in metres and converted for display only.
  import { tick } from 'svelte';
  import type { Airfield } from '../lib/model';
  import { PRESET_AIRFIELDS } from '../data/presets';
  import { S } from '../lib/strings';
  import * as F from '../lib/format';
  import { app } from '../lib/app.svelte';
  import { mTo, toM } from '../lib/units';
  import {
    airfieldDraft,
    airfieldFromDraft,
    airfieldHasProblems,
    airfieldProblems,
    blankAirfieldDraft,
    newRunwayDraft,
    originOf,
    type AirfieldDraft,
  } from '../lib/setup';
  import NumField from './NumField.svelte';
  import FieldSources from './FieldSources.svelte';

  interface Props {
    base: Airfield;
    custom: boolean;
    /** Open this runway's figures. */
    runwayId?: string;
    onconfirm: (a: Airfield) => void;
    onback: () => void;
    oncancel?: () => void;
  }
  let { base, custom, runwayId, onconfirm, onback, oncancel }: Props = $props();

  // svelte-ignore state_referenced_locally
  let d = $state<AirfieldDraft>(custom ? blankAirfieldDraft() : airfieldDraft(base, PRESET_AIRFIELDS));
  // svelte-ignore state_referenced_locally
  let open = $state<Record<number, boolean>>(Object.fromEntries(d.runways.map((r) => [r.key, custom || r.srcId === runwayId])));
  let tried = $state(false);

  const u = $derived(app.saved.units);
  // svelte-ignore state_referenced_locally
  const origin = originOf(base, PRESET_AIRFIELDS);
  const p = $derived(airfieldProblems(d));
  const bad = $derived(airfieldHasProblems(p));
  const dist = (m: number) => F.dist(m, u.distance);

  function addRunway() {
    const r = newRunwayDraft();
    d.runways.push(r);
    open[r.key] = true;
  }

  function removeRunway(i: number) {
    d.runways.splice(i, 1);
  }

  function presetValues() {
    if (!origin) return;
    d = airfieldDraft(origin, PRESET_AIRFIELDS);
    open = {};
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (bad) {
      tried = true;
      for (const k of Object.keys(p.runways)) open[Number(k)] = true;
      await tick();
      (document.querySelector('.editor [aria-invalid="true"]') as HTMLElement | null)?.focus();
      return;
    }
    onconfirm(airfieldFromDraft($state.snapshot(d) as AirfieldDraft, base, PRESET_AIRFIELDS));
  }

  /** The preset's runway a row started from, to show what changed. */
  const srcOf = (srcId: string | null) => (srcId && origin ? (origin.runways.find((r) => r.id === srcId) ?? null) : null);
  function was(v: number | null, r: number | null | undefined, show: (n: number) => string, tol = 1e-6): string {
    if (r === null || r === undefined) return '';
    if (v !== null && Math.abs(v - r) <= tol) return '';
    return S.presetValue(show(r));
  }
  const rowSummary = (r: AirfieldDraft['runways'][number]) =>
    [r.designator.trim().toUpperCase() || S.newRunway, r.surface === 'grass' ? S.grass : S.paved, r.toraM !== null ? `${S.tora} ${dist(r.toraM)}` : '']
      .filter(Boolean)
      .join(' · ');

  const afSources = $derived(origin ? origin.source.map((s) => ({ label: S.secAirfield.toLowerCase(), text: s.text })) : []);
  const rwSources = (srcId: string | null) => {
    const r = srcId ? base.runways.find((x) => x.id === srcId) : null;
    if (!r) return [];
    return [
      ...(r.headingNote ? [{ label: S.heading.toLowerCase(), text: r.headingNote }] : []),
      ...r.source.map((s) => ({ label: S.runway.toLowerCase(), text: s.text })),
      ...(r.departureObstacle?.source ? [{ label: S.vClimbOut.toLowerCase(), text: r.departureObstacle.source }] : []),
      ...(r.approachObstacle?.source ? [{ label: S.vApproach.toLowerCase(), text: r.approachObstacle.source }] : []),
      ...r.flags.map((fl) => ({ label: S.runway.toLowerCase(), text: fl.text })),
    ];
  };
</script>

<form class="editor" onsubmit={submit} novalidate>
  <div class="actions wizard-bar">
    <button type="submit" class="primary">{S.confirmAirfield}</button>
    <button type="button" onclick={onback}>{S.back}</button>
    {#if oncancel}<button type="button" onclick={oncancel}>{S.cancel}</button>{/if}
  </div>
  {#if tried && bad}<p class="small" role="alert">{S.fixToConfirm}</p>{/if}
  <div class="setrow">
    <span class="seglabel" id="af-u-d">{S.distanceUnit}</span>
    <div class="seg" role="group" aria-labelledby="af-u-d">
      <button type="button" aria-pressed={u.distance === 'm'} onclick={() => (app.saved.units.distance = 'm')}>{S.unit.m}</button>
      <button type="button" aria-pressed={u.distance === 'ft'} onclick={() => (app.saved.units.distance = 'ft')}>{S.unit.ft}</button>
    </div>
  </div>

  <h3>{S.secAirfield}</h3>
  <div class="grid2">
    <div class="field wide" class:invalid={tried && p.name}>
      <label for="af-name">{S.name}</label>
      <input id="af-name" type="text" bind:value={d.name} aria-invalid={tried && p.name} />
    </div>
    <div class="field" class:invalid={p.icao}>
      <label for="af-icao">{S.icao}</label>
      <input id="af-icao" type="text" bind:value={d.icao} maxlength="4" autocomplete="off" autocapitalize="characters" aria-invalid={p.icao} />
    </div>
    <NumField
      id="af-elev"
      label={S.elevation}
      unit={S.unit.ft}
      value={d.elevationFt}
      dp={0}
      allowNegative
      hint={was(d.elevationFt, origin?.elevationFt, (n) => F.ft(n))}
      onchange={(v) => (d.elevationFt = v)}
    />
  </div>

  <h3>{S.secWeatherStation}</h3>
  <div class="grid2">
    <div class="field" class:invalid={p.station}>
      <label for="af-st">{S.metarStation}</label>
      <input id="af-st" type="text" bind:value={d.station} maxlength="4" autocomplete="off" autocapitalize="characters" aria-invalid={p.station} />
    </div>
    <div class="field">
      <label for="af-stn">{S.metarStationName}</label>
      <input id="af-stn" type="text" bind:value={d.stationName} />
    </div>
    <label class="check wide"><input type="checkbox" bind:checked={d.onSite} /> {S.metarOnSite}</label>
    {#if !d.onSite}
      <NumField id="af-nm" label={S.stationDistance} value={d.stationNm} dp={0} onchange={(v) => (d.stationNm = v)} />
    {/if}
  </div>
  <FieldSources rows={afSources} />

  <h3>{S.secRunways}</h3>
  {#each d.runways as r, i (r.key)}
    {@const src = srcOf(r.srcId)}
    {@const rp = p.runways[r.key]}
    <details class="rwrow" bind:open={() => open[r.key] ?? false, (v) => (open[r.key] = v)}>
      <summary>{rowSummary(r)}</summary>
      <div class="grid2">
        <div class="field" class:invalid={rp && (rp.duplicate || (tried && rp.designator))}>
          <label for="rw-d-{r.key}">{S.runwayDesignator}</label>
          <input
            id="rw-d-{r.key}"
            type="text"
            bind:value={r.designator}
            maxlength="8"
            autocapitalize="characters"
            aria-invalid={!!rp && (rp.duplicate || (tried && rp.designator))}
            aria-describedby={rp?.duplicate ? `rw-d-${r.key}-hint` : undefined}
          />
          {#if rp?.duplicate}<div class="hint" id="rw-d-{r.key}-hint">{S.duplicateDesignator}</div>{/if}
        </div>
        <div class="field">
          <label for="rw-s-{r.key}">{S.surface}</label>
          <select id="rw-s-{r.key}" bind:value={r.surface}>
            <option value="paved">{S.paved}</option>
            <option value="grass">{S.grass}</option>
          </select>
          {#if src && src.surface !== r.surface}<div class="hint">{S.presetValue(src.surface === 'grass' ? S.grass : S.paved)}</div>{/if}
        </div>
        <NumField
          id="rw-h-{r.key}"
          label={S.runwayHeadingTrue}
          unit={S.unit.deg}
          value={r.headingDeg}
          dp={2}
          hint={was(r.headingDeg, src?.headingDeg, (n) => `${F.num(n, 0)}°`)}
          invalid={!!rp?.heading}
          onchange={(v) => (r.headingDeg = v)}
        />
        <NumField id="rw-b-{r.key}" label={S.runwayHeadingBand} unit={S.unit.deg} value={r.bandDeg} dp={0} onchange={(v) => (r.bandDeg = v)} />
        <NumField
          id="rw-t-{r.key}"
          label={S.tora}
          unit={S.unit[u.distance]}
          value={r.toraM === null ? null : mTo(r.toraM, u.distance)}
          dp={0}
          hint={was(r.toraM, src?.toraM, dist, 0.5)}
          onchange={(v) => (r.toraM = v === null ? null : toM(v, u.distance))}
        />
        <NumField
          id="rw-l-{r.key}"
          label={S.lda}
          unit={S.unit[u.distance]}
          value={r.ldaM === null ? null : mTo(r.ldaM, u.distance)}
          dp={0}
          hint={was(r.ldaM, src?.ldaM, dist, 0.5)}
          onchange={(v) => (r.ldaM = v === null ? null : toM(v, u.distance))}
        />
        <NumField
          id="rw-sl-{r.key}"
          label={S.slope}
          unit={S.unit.pct}
          value={r.slopePct}
          dp={2}
          allowNegative
          hint={was(r.slopePct, src?.slopePct, F.pct) || S.slopeHint}
          onchange={(v) => (r.slopePct = v)}
        />
        {#each [{ k: 'departure', t: S.vClimbOut, dl: S.obsDistEnd, id: 'od' }, { k: 'approach', t: S.vApproach, dl: S.obsDistThreshold, id: 'oa' }] as const as o (o.k)}
          {@const ob = r[o.k]}
          {@const op = rp?.[o.k]}
          {@const so = o.k === 'departure' ? src?.departureObstacle : src?.approachObstacle}
          <h4 class="wide">{o.t}</h4>
          <NumField
            id="rw-{o.id}h-{r.key}"
            label={S.obsHeight}
            unit={S.unit.ft}
            value={ob.heightFt}
            dp={0}
            hint={op?.height ? S.obsNeedHeight : was(ob.heightFt, so?.heightFt, (n) => F.ft(n))}
            invalid={!!op?.height}
            onchange={(v) => (ob.heightFt = v)}
          />
          <NumField
            id="rw-{o.id}d-{r.key}"
            label={o.dl}
            unit={S.unit[u.distance]}
            value={ob.distanceM === null ? null : mTo(ob.distanceM, u.distance)}
            dp={0}
            hint={op?.distance ? S.obsNeedDistance : was(ob.distanceM, so?.distanceM, dist, 0.5)}
            invalid={!!op?.distance}
            onchange={(v) => (ob.distanceM = v === null ? null : toM(v, u.distance))}
          />
          <div class="field wide">
            <label for="rw-{o.id}n-{r.key}">{S.obsNote}</label>
            <input id="rw-{o.id}n-{r.key}" type="text" maxlength="100" placeholder={S.obsNotePlaceholder} bind:value={ob.note} />
          </div>
        {/each}
        <FieldSources rows={rwSources(r.srcId)} />
        <div class="wide">
          <button type="button" onclick={() => removeRunway(i)}>{S.removeRunway}</button>
        </div>
      </div>
    </details>
  {/each}
  <div>
    <button type="button" onclick={addRunway}>{S.addRunway}</button>
  </div>

  <div class="field">
    <label for="af-src">{S.sourceNote}</label>
    <input id="af-src" type="text" bind:value={d.note} />
  </div>

  {#if origin}
    <div>
      <button type="button" onclick={presetValues}>{S.backToPreset}</button>
    </div>
  {/if}

</form>

<style>
  .wide {
    grid-column: 1 / -1;
  }
  h3 {
    margin: 0.5rem 0 0;
  }
  h4 {
    margin: 0.4rem 0 0;
  }
  .rwrow {
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 0 0.6rem;
  }
  .rwrow[open] {
    padding-bottom: 0.6rem;
  }
  .rwrow > summary {
    cursor: pointer;
    min-height: 44px;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    list-style: none;
    font-weight: 600;
  }
  .rwrow > summary::-webkit-details-marker {
    display: none;
  }
</style>
