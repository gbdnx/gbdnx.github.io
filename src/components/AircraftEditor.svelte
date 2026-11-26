<script lang="ts">
  import type { Aircraft } from '../lib/model';
  import { isReady } from '../lib/model';
  import { TYPES, typeById } from '../data/types';
  import { S } from '../lib/strings';
  import { lbTo, toLb, usgTo, toUsg, type FuelUnit, type WeightUnit } from '../lib/units';
  import NumField from './NumField.svelte';

  interface Props {
    initial: Aircraft;
    weightUnit: WeightUnit;
    fuelUnit: FuelUnit;
    onsave: (a: Aircraft) => void;
    oncancel: () => void;
  }
  let { initial, weightUnit, fuelUnit, onsave, oncancel }: Props = $props();

  // A draft copy; nothing changes until Save.
  // svelte-ignore state_referenced_locally
  let reg = $state(initial.registration);
  // svelte-ignore state_referenced_locally
  let typeId = $state(initial.typeId);
  // svelte-ignore state_referenced_locally
  let wDisp = $state<number | null>(initial.basicWeightLb === null ? null : lbTo(initial.basicWeightLb, weightUnit));
  // svelte-ignore state_referenced_locally
  let armIn = $state<number | null>(initial.basicArmIn);
  // svelte-ignore state_referenced_locally
  let momentLbIn = $state<number | null>(initial.basicMomentLbIn);
  // svelte-ignore state_referenced_locally
  let variantId = $state(initial.variantId ?? '');
  // svelte-ignore state_referenced_locally
  let burnDisp = $state<number | null>(initial.planningBurnUsgPerHr ? usgTo(initial.planningBurnUsgPerHr, fuelUnit) : null);
  // svelte-ignore state_referenced_locally
  let arms = $state<Record<string, number | null>>({ ...(initial.stationArms ?? {}) });
  // svelte-ignore state_referenced_locally
  let note = $state(initial.source.find((s) => !s.url)?.text ?? '');

  const t = $derived(typeById(typeId));
  const variants = $derived(isReady(t) && t.perf ? t.perf.variants : []);
  // Weight x arm must agree with a stated moment (to 0.2%), so a re-weighing cannot leave a stale moment behind.
  const mismatch = $derived(
    wDisp !== null && armIn !== null && momentLbIn !== null && momentLbIn !== 0
      ? Math.abs(toLb(wDisp, weightUnit) * armIn - momentLbIn) / Math.abs(momentLbIn) > 0.002
      : false,
  );
  const burnBad = $derived(burnDisp !== null && burnDisp <= 0);
  const valid = $derived(
    !burnBad &&
    reg.trim() !== '' && (wDisp === null || wDisp > 0) && !(wDisp !== null && armIn === null && momentLbIn === null) && !mismatch,
  );

  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!valid) return;
    const otherSources = initial.source.filter((s) => s.url);
    onsave({
      ...initial,
      registration: reg.trim().toUpperCase(),
      typeId,
      basicWeightLb: wDisp === null ? null : toLb(wDisp, weightUnit),
      basicArmIn: armIn,
      basicMomentLbIn: momentLbIn,
      variantId: variantId || undefined,
      planningBurnUsgPerHr: burnDisp === null ? null : toUsg(burnDisp, fuelUnit),
      stationArms: Object.fromEntries(Object.entries(arms).filter((e): e is [string, number] => e[1] !== null && Number.isFinite(e[1]))),
      source: note.trim() ? [{ text: note.trim() }, ...otherSources] : otherSources,
      // User-entered figures replace a placeholder.
      flags: wDisp !== null ? initial.flags.filter((f) => f.level !== 'placeholder') : initial.flags,
      preset: undefined,
    });
  }
</script>

<form class="editor" onsubmit={submit}>
  <div class="field">
    <label for="ac-reg">{S.registration}</label>
    <input id="ac-reg" type="text" bind:value={reg} autocomplete="off" required />
  </div>
  <div class="field">
    <label for="ac-type">{S.type}</label>
    <select id="ac-type" bind:value={typeId}>
      {#each TYPES as ty}<option value={ty.id}>{ty.name}</option>{/each}
    </select>
  </div>
  {#if isReady(t)}
    <p class="muted">{S.basicIncludes(t.basicWeightIncludes)}</p>
  {/if}
  <NumField id="ac-w" label={S.basicWeight} unit={S.unit[weightUnit]} value={wDisp} onchange={(v) => (wDisp = v)} />
  <NumField id="ac-arm" label={S.basicArm} unit={S.unit.in} value={armIn} dp={2} onchange={(v) => (armIn = v)} />
  <NumField id="ac-m" label={S.basicMoment} unit={S.unit.lbin} value={momentLbIn} dp={0} hint={mismatch ? S.momentMismatch : S.basicMomentHint} invalid={mismatch} onchange={(v) => (momentLbIn = v)} />
  {#if isReady(t)}
    {#each t.stations.filter((st) => st.armIn === null) as st (st.id)}
      <NumField
        id="ac-arm-{st.id}"
        label={S.stationArm(st.label)}
        unit={S.unit.in}
        dp={2}
        value={arms[st.id] ?? null}
        hint={st.source[0]?.text ?? ''}
        onchange={(v) => (arms = { ...arms, [st.id]: v })}
      />
    {/each}
  {/if}
  <NumField
    id="ac-burn"
    label={S.planningBurn}
    unit={fuelUnit === 'l' ? S.unit.lph : S.unit.gph}
    value={burnDisp}
    hint={S.planningBurnHint}
    invalid={burnBad}
    onchange={(v) => (burnDisp = v)}
  />
  {#if variants.length > 1}
    <div class="field">
      <label for="ac-var">{S.variant}</label>
      <select id="ac-var" bind:value={variantId}>
        {#each variants as v}<option value={v.id}>{v.label}</option>{/each}
      </select>
    </div>
  {/if}
  <div class="field">
    <label for="ac-src">{S.sourceNote}</label>
    <input id="ac-src" type="text" bind:value={note} placeholder={S.sourceNoteHint} />
  </div>
  <div class="actions">
    <button type="submit" class="primary" disabled={!valid}>{S.save}</button>
    <button type="button" onclick={oncancel}>{S.cancel}</button>
  </div>
</form>
