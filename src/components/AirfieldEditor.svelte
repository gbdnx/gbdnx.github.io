<script lang="ts">
  import type { Airfield, Runway } from '../lib/model';
  import { S } from '../lib/strings';
  import { mTo, toM, type DistanceUnit } from '../lib/units';
  import { isValidIcao } from '../lib/metar';
  import NumField from './NumField.svelte';

  interface Props {
    initial: Airfield;
    distanceUnit: DistanceUnit;
    onsave: (a: Airfield) => void;
    oncancel: () => void;
  }
  let { initial, distanceUnit, onsave, oncancel }: Props = $props();

  interface RwDraft {
    key: number;
    src: Runway | null;
    designator: string;
    heading: number | null;
    band: number | null;
    surface: 'paved' | 'grass';
    slope: number | null;
    tora: number | null;
    lda: number | null;
  }

  let k = 0;
  const toDraft = (r: Runway): RwDraft => ({
    key: k++,
    src: r,
    designator: r.designator,
    heading: r.headingDeg,
    band: r.headingUncertaintyDeg,
    surface: r.surface,
    slope: r.slopePct,
    tora: r.toraM === null ? null : mTo(r.toraM, distanceUnit),
    lda: r.ldaM === null ? null : mTo(r.ldaM, distanceUnit),
  });

  // svelte-ignore state_referenced_locally
  let name = $state(initial.name);
  // svelte-ignore state_referenced_locally
  let icao = $state(initial.icao ?? '');
  // svelte-ignore state_referenced_locally
  let elev = $state<number | null>(initial.elevationFt);
  // svelte-ignore state_referenced_locally
  let station = $state(initial.metar?.icao ?? '');
  // svelte-ignore state_referenced_locally
  let stationName = $state(initial.metar?.name ?? '');
  // svelte-ignore state_referenced_locally
  let onSite = $state(initial.metar?.onSite ?? false);
  // svelte-ignore state_referenced_locally
  let stationNm = $state<number | null>(initial.metar?.distanceNm ?? null);
  // svelte-ignore state_referenced_locally
  let note = $state(initial.source.find((s) => !s.url)?.text ?? '');
  // svelte-ignore state_referenced_locally
  let runways = $state<RwDraft[]>(initial.runways.map(toDraft));

  const stationOk = $derived(station.trim() === '' || isValidIcao(station.trim().toUpperCase()));
  const valid = $derived(name.trim() !== '' && stationOk && runways.every((r) => r.designator.trim() !== '' && (r.heading === null || (r.heading >= 0 && r.heading <= 360))));

  function addRunway() {
    runways.push({ key: k++, src: null, designator: '', heading: null, band: 6, surface: 'paved', slope: null, tora: null, lda: null });
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!valid) return;
    const st = station.trim().toUpperCase();
    const out: Runway[] = runways.map((d) => {
      const base = d.src;
      // Unit round trips (m -> ft -> m) must not count as an edit.
      const keep = (typed: number | null, orig: number | null | undefined): number | null => {
        const m = typed !== null && typed > 0 ? toM(typed, distanceUnit) : null;
        return m !== null && orig != null && Math.abs(m - orig) < 0.5 ? orig : m;
      };
      const toraM = keep(d.tora, base?.toraM);
      const ldaM = keep(d.lda, base?.ldaM);
      const changedDd = !base || toraM !== base.toraM || ldaM !== base.ldaM;
      return {
        id: base?.id ?? d.designator.trim(),
        designator: d.designator.trim(),
        headingDeg: d.heading,
        headingUncertaintyDeg: Math.max(0, Math.min(180, d.band ?? 0)),
        headingNote: base && base.headingDeg === d.heading ? base.headingNote : '',
        surface: d.surface,
        slopePct: d.slope,
        slopeSignKnown: base && base.slopePct === d.slope ? base.slopeSignKnown : true,
        toraM,
        ldaM,
        // Figures the user typed are theirs to stand behind; unchanged preset figures keep their status.
        ddTrusted: changedDd ? toraM !== null && ldaM !== null : (base?.ddTrusted ?? false),
        source: note.trim() && changedDd ? [{ text: note.trim() }, ...(base?.source ?? [])] : (base?.source ?? (note.trim() ? [{ text: note.trim() }] : [])),
        flags: base?.flags ?? [],
      };
    });
    onsave({
      ...initial,
      name: name.trim(),
      icao: icao.trim().toUpperCase() || null,
      elevationFt: elev,
      metar: st ? { icao: st, name: stationName.trim() || st, onSite, distanceNm: stationNm ?? undefined } : null,
      runways: out,
      source: note.trim() ? [{ text: note.trim() }, ...initial.source.filter((s) => s.url)] : initial.source,
      preset: undefined,
    });
  }
</script>

<form class="editor" onsubmit={submit}>
  <div class="field">
    <label for="af-name">{S.name}</label>
    <input id="af-name" type="text" bind:value={name} required />
  </div>
  <div class="field">
    <label for="af-icao">{S.icao}</label>
    <input id="af-icao" type="text" bind:value={icao} maxlength="4" autocomplete="off" />
  </div>
  <NumField id="af-elev" label={S.elevation} unit={S.unit.ft} value={elev} dp={0} allowNegative onchange={(v) => (elev = v)} />
  <div class="field" class:invalid={!stationOk}>
    <label for="af-st">{S.metarStation}</label>
    <input id="af-st" type="text" bind:value={station} maxlength="4" autocomplete="off" aria-invalid={!stationOk} />
  </div>
  <div class="field">
    <label for="af-stn">{S.metarStationName}</label>
    <input id="af-stn" type="text" bind:value={stationName} />
  </div>
  <label class="check"><input type="checkbox" bind:checked={onSite} /> {S.metarOnSite}</label>
  {#if !onSite}
    <NumField id="af-nm" label={S.stationDistance} value={stationNm} dp={0} onchange={(v) => (stationNm = v)} />
  {/if}

  {#each runways as r, i (r.key)}
    <fieldset class="rw">
      <legend>{S.runway} {r.designator}</legend>
      <div class="field">
        <label for="rw-d-{r.key}">{S.runwayDesignator}</label>
        <input id="rw-d-{r.key}" type="text" bind:value={r.designator} maxlength="8" required />
      </div>
      <NumField id="rw-h-{r.key}" label={S.runwayHeadingTrue} unit={S.unit.deg} value={r.heading} dp={2} onchange={(v) => (r.heading = v)} />
      <NumField id="rw-b-{r.key}" label={S.runwayHeadingBand} unit={S.unit.deg} value={r.band} dp={0} onchange={(v) => (r.band = v)} />
      <div class="field">
        <label for="rw-s-{r.key}">{S.surface}</label>
        <select id="rw-s-{r.key}" bind:value={r.surface}>
          <option value="paved">{S.paved}</option>
          <option value="grass">{S.grass}</option>
        </select>
      </div>
      <NumField id="rw-sl-{r.key}" label={S.slope} unit={S.unit.pct} value={r.slope} dp={2} hint={S.slopeHint} allowNegative onchange={(v) => (r.slope = v)} />
      <NumField id="rw-t-{r.key}" label={S.tora} unit={S.unit[distanceUnit]} value={r.tora} dp={0} onchange={(v) => (r.tora = v)} />
      <NumField id="rw-l-{r.key}" label={S.lda} unit={S.unit[distanceUnit]} value={r.lda} dp={0} onchange={(v) => (r.lda = v)} />
      <button type="button" onclick={() => runways.splice(i, 1)}>{S.removeRunway}</button>
    </fieldset>
  {/each}
  <button type="button" onclick={addRunway}>{S.addRunway}</button>

  <div class="field">
    <label for="af-src">{S.sourceNote}</label>
    <input id="af-src" type="text" bind:value={note} placeholder={S.sourceNoteHint} />
  </div>
  <div class="actions">
    <button type="submit" class="primary" disabled={!valid}>{S.save}</button>
    <button type="button" onclick={oncancel}>{S.cancel}</button>
  </div>
</form>
