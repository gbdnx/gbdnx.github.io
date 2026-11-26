<script lang="ts">
  // Step 2 of the aircraft setup: every figure, prefilled and editable. Nothing is stored until
  // Confirm. Figures are held in POH units (lb, inches, US gal) and converted for display only.
  import { tick } from 'svelte';
  import type { Aircraft } from '../lib/model';
  import { isReady } from '../lib/model';
  import { TYPES, typeById } from '../data/types';
  import { PRESET_AIRCRAFT } from '../data/presets';
  import { S } from '../lib/strings';
  import * as F from '../lib/format';
  import { app } from '../lib/app.svelte';
  import { lbTo, toLb, usgTo, toUsg } from '../lib/units';
  import {
    aircraftDraft,
    aircraftFromDraft,
    aircraftProblems,
    blankAircraftDraft,
    hasProblems,
    originOf,
    typeFigures,
    type AircraftDraft,
  } from '../lib/setup';
  import NumField from './NumField.svelte';
  import FieldSources from './FieldSources.svelte';

  interface Props {
    /** The aircraft the form starts from. A custom aircraft has no preset behind it. */
    base: Aircraft;
    custom: boolean;
    onconfirm: (a: Aircraft) => void;
    onback: () => void;
    oncancel?: () => void;
  }
  let { base, custom, onconfirm, onback, oncancel }: Props = $props();

  // svelte-ignore state_referenced_locally
  let d = $state<AircraftDraft>(custom ? blankAircraftDraft(base.typeId) : aircraftDraft(base, PRESET_AIRCRAFT));
  let tried = $state(false);

  const u = $derived(app.saved.units);
  const t = $derived(typeById(d.typeId));
  const rt = $derived(isReady(t) ? t : null);
  const variants = $derived(rt?.perf ? rt.perf.variants : []);
  // svelte-ignore state_referenced_locally
  const origin = originOf(base, PRESET_AIRCRAFT);
  /** What "changed" is measured against: the preset, or the type for a custom aircraft. */
  const ref = $derived<AircraftDraft>(
    origin && origin.typeId === d.typeId ? aircraftDraft(origin, PRESET_AIRCRAFT) : { ...blankAircraftDraft(d.typeId), registration: d.registration },
  );
  const p = $derived(aircraftProblems(d));
  const bad = $derived(hasProblems(p));
  const flowUnit = $derived(u.fuel === 'l' ? S.unit.lph : S.unit.gph);

  /** "preset 1097.8 lb" when a figure differs from where it started. Nothing when it doesn't. */
  function was(v: number | null, r: number | null, show: (n: number) => string, tol = 1e-6): string {
    if (r === null) return '';
    if (v !== null && Math.abs(v - r) <= tol) return '';
    return S.presetValue(show(r));
  }
  const w = (lb: number) => F.weight(lb, u.weight);
  const f = (usg: number) => F.fuel(usg, u.fuel);

  function setType(id: string) {
    d = { ...d, typeId: id, ...typeFigures(typeById(id)) };
  }

  function presetValues() {
    if (origin) d = aircraftDraft(origin, PRESET_AIRCRAFT);
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (bad) {
      tried = true;
      await tick();
      (document.querySelector('.editor [aria-invalid="true"]') as HTMLElement | null)?.focus();
      return;
    }
    onconfirm(aircraftFromDraft($state.snapshot(d) as AircraftDraft, base, PRESET_AIRCRAFT));
  }

  const sources = $derived.by(() => {
    const rows: { label: string; text: string }[] = [];
    if (origin && origin.typeId === d.typeId && origin.fieldSources?.basic) rows.push({ label: S.basicWeight.toLowerCase(), text: origin.fieldSources.basic });
    if (rt) {
      rows.push({ label: S.mgw.toLowerCase(), text: rt.mgwSource.map((s) => s.text).join('. ') });
      for (const s of rt.stations) rows.push({ label: S.stationArm(s.label).toLowerCase(), text: s.source.map((x) => x.text).join('. ') });
      rows.push({ label: S.secFuel.toLowerCase(), text: rt.fuel.source.map((s) => s.text).join('. ') });
    }
    if (origin?.fieldSources?.planningBurn) rows.push({ label: S.planningBurn.toLowerCase(), text: origin.fieldSources.planningBurn });
    if (origin && origin.typeId === d.typeId && origin.fieldSources?.variant) rows.push({ label: S.variant.toLowerCase(), text: origin.fieldSources.variant });
    return rows;
  });
  const placeholders = $derived(origin && d.basicWeightLb === null ? origin.flags.filter((x) => x.level === 'placeholder') : []);
</script>

<form class="editor" onsubmit={submit} novalidate>
  <div class="actions wizard-bar">
    <button type="submit" class="primary">{S.confirmAircraft}</button>
    <button type="button" onclick={onback}>{S.back}</button>
    {#if oncancel}<button type="button" onclick={oncancel}>{S.cancel}</button>{/if}
  </div>
  {#if tried && bad}<p class="small" role="alert">{S.fixToConfirm}</p>{/if}
  <div class="units">
    <div class="setrow">
      <span class="seglabel" id="ac-u-w">{S.weightUnit}</span>
      <div class="seg" role="group" aria-labelledby="ac-u-w">
        <button type="button" aria-pressed={u.weight === 'kg'} onclick={() => (app.saved.units.weight = 'kg')}>{S.unit.kg}</button>
        <button type="button" aria-pressed={u.weight === 'lb'} onclick={() => (app.saved.units.weight = 'lb')}>{S.unit.lb}</button>
      </div>
    </div>
    <div class="setrow">
      <span class="seglabel" id="ac-u-f">{S.fuelUnit}</span>
      <div class="seg" role="group" aria-labelledby="ac-u-f">
        <button type="button" aria-pressed={u.fuel === 'usg'} onclick={() => (app.saved.units.fuel = 'usg')}>{S.unit.usg}</button>
        <button type="button" aria-pressed={u.fuel === 'l'} onclick={() => (app.saved.units.fuel = 'l')}>{S.unit.l}</button>
      </div>
    </div>
  </div>

  <h3>{S.secAircraft}</h3>
  <div class="grid2">
    <div class="field" class:invalid={tried && p.registration}>
      <label for="ac-reg">{S.registration}</label>
      <input id="ac-reg" type="text" bind:value={d.registration} autocomplete="off" autocapitalize="characters" aria-invalid={tried && p.registration} />
    </div>
    <div class="field">
      <label for="ac-type">{S.type}</label>
      <select id="ac-type" value={d.typeId} onchange={(e) => setType((e.currentTarget as HTMLSelectElement).value)}>
        {#each TYPES as ty (ty.id)}<option value={ty.id}>{ty.name}</option>{/each}
      </select>
    </div>
    {#if variants.length > 1}
      <div class="field wide">
        <label for="ac-var">{S.variant}</label>
        <select id="ac-var" bind:value={d.variantId}>
          {#each variants as v (v.id)}<option value={v.id}>{v.label}</option>{/each}
        </select>
        {#if ref.variantId && d.variantId !== ref.variantId}
          <div class="hint">{S.presetValue(variants.find((v) => v.id === ref.variantId)?.label ?? '')}</div>
        {/if}
      </div>
    {/if}
  </div>

  <h3>{S.secSchedule}</h3>
  {#if rt}<p class="small muted">{S.basicIncludes(rt.basicWeightIncludes)}</p>{/if}
  {#each placeholders as fl (fl.text)}<p class="small muted">{fl.text}</p>{/each}
  <div class="grid2">
    <NumField
      id="ac-w"
      label={S.basicWeight}
      unit={S.unit[u.weight]}
      dp={2}
      value={d.basicWeightLb === null ? null : lbTo(d.basicWeightLb, u.weight)}
      hint={was(d.basicWeightLb, ref.basicWeightLb, w, 0.02)}
      invalid={p.basicWeight}
      onchange={(v) => (d.basicWeightLb = v === null ? null : toLb(v, u.weight))}
    />
    <NumField
      id="ac-arm"
      label={S.basicArm}
      unit={S.unit.in}
      dp={2}
      value={d.basicArmIn}
      hint={p.basicArm ? S.basicArmNeeded : was(d.basicArmIn, ref.basicArmIn, F.arm)}
      invalid={p.basicArm}
      onchange={(v) => (d.basicArmIn = v)}
    />
    <NumField
      id="ac-m"
      label={S.basicMoment}
      unit={S.unit.lbin}
      dp={0}
      value={d.basicMomentLbIn}
      hint={p.moment ? S.momentMismatch : was(d.basicMomentLbIn, ref.basicMomentLbIn, F.moment, 0.5) || S.basicMomentHint}
      invalid={p.moment}
      onchange={(v) => (d.basicMomentLbIn = v)}
    />
  </div>

  {#if rt}
    <h3>{S.secLimits}</h3>
    <div class="grid2">
      <NumField
        id="ac-mgw"
        label={S.mgw}
        unit={S.unit[u.weight]}
        dp={2}
        value={d.mgwLb === null ? null : lbTo(d.mgwLb, u.weight)}
        hint={was(d.mgwLb, ref.mgwLb, w, 0.02)}
        invalid={tried && p.mgw}
        onchange={(v) => (d.mgwLb = v === null ? null : toLb(v, u.weight))}
      />
      {#each rt.stations as st (st.id)}
        <NumField
          id="ac-arm-{st.id}"
          label={S.stationArm(st.label)}
          unit={S.unit.in}
          dp={2}
          value={d.stationArms[st.id] ?? null}
          hint={was(d.stationArms[st.id] ?? null, ref.stationArms[st.id] ?? null, F.arm)}
          invalid={tried && p.stationArms.includes(st.id)}
          onchange={(v) => (d.stationArms = { ...d.stationArms, [st.id]: v })}
        />
      {/each}
    </div>

    <h3>{S.secFuel}</h3>
    <div class="grid2">
      <NumField
        id="ac-ftot"
        label={S.tankCapacity}
        unit={S.unit[u.fuel]}
        dp={2}
        value={d.fuelTotalUsg === null ? null : usgTo(d.fuelTotalUsg, u.fuel)}
        hint={p.fuelTotal ? S.tankTooSmall : was(d.fuelTotalUsg, ref.fuelTotalUsg, f, 0.001)}
        invalid={p.fuelTotal}
        onchange={(v) => (d.fuelTotalUsg = v === null ? null : toUsg(v, u.fuel))}
      />
      <NumField
        id="ac-fuse"
        label={S.usableFuel}
        unit={S.unit[u.fuel]}
        dp={2}
        value={d.fuelUsableUsg === null ? null : usgTo(d.fuelUsableUsg, u.fuel)}
        hint={was(d.fuelUsableUsg, ref.fuelUsableUsg, f, 0.001)}
        invalid={tried && p.fuelUsable}
        onchange={(v) => (d.fuelUsableUsg = v === null ? null : toUsg(v, u.fuel))}
      />
      <NumField
        id="ac-farm"
        label={S.fuelArm}
        unit={S.unit.in}
        dp={2}
        value={d.fuelArmIn}
        hint={was(d.fuelArmIn, ref.fuelArmIn, F.arm)}
        invalid={tried && p.fuelArm}
        onchange={(v) => (d.fuelArmIn = v)}
      />
      <NumField
        id="ac-burn"
        label={S.planningBurn}
        unit={flowUnit}
        dp={2}
        value={d.planningBurnUsgPerHr === null ? null : usgTo(d.planningBurnUsgPerHr, u.fuel)}
        hint={was(d.planningBurnUsgPerHr, ref.planningBurnUsgPerHr, (n) => `${F.num(usgTo(n, u.fuel), 1)} ${flowUnit}`, 0.001) || S.planningBurnHint}
        invalid={p.planningBurn}
        onchange={(v) => (d.planningBurnUsgPerHr = v === null ? null : toUsg(v, u.fuel))}
      />
    </div>
  {/if}

  <div class="field">
    <label for="ac-src">{S.sourceNote}</label>
    <input id="ac-src" type="text" bind:value={d.note} placeholder={S.sourceNoteHint} />
  </div>

  <FieldSources rows={sources} />

  {#if origin}
    <div>
      <button type="button" onclick={presetValues}>{S.backToPreset}</button>
    </div>
  {/if}

</form>

<style>
  .units {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .units :global(.seglabel) {
    min-width: 5rem;
  }
  .wide {
    grid-column: 1 / -1;
  }
  h3 {
    margin: 0.5rem 0 0;
  }
</style>
