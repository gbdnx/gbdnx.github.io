<script lang="ts">
  import { app } from '../lib/app.svelte';
  import type { Aircraft, Airfield } from '../lib/model';
  import { typeById } from '../data/types';
  import { S } from '../lib/strings';
  import { makeExport, mergeById, newId, parseImport } from '../lib/storage';
  import AircraftEditor from './AircraftEditor.svelte';
  import AirfieldEditor from './AirfieldEditor.svelte';

  let editingAc = $state<Aircraft | null>(null);
  let editingAf = $state<Airfield | null>(null);
  let importMsg = $state('');
  let fileInput: HTMLInputElement | undefined = $state();

  const isUser = <T extends { id: string }>(list: T[], id: string) => list.some((x) => x.id === id);

  function copyAircraft(a: Aircraft, asReplacement: boolean) {
    editingAc = {
      ...$state.snapshot(a),
      id: newId('ac'),
      preset: undefined,
      basedOn: asReplacement ? (a.basedOn ?? a.id) : undefined,
      registration: asReplacement ? a.registration : S.copyOf(a.registration),
    } as Aircraft;
  }
  function saveAircraft(a: Aircraft) {
    app.saved.aircraft = mergeById(app.saved.aircraft, [a]);
    app.saved.last.aircraftId = a.id;
    // The editor sets the aircraft's planning burn: drop any fuel card entry so the new figure shows.
    app.resetPlanningBurn(a.id);
    editingAc = null;
  }
  function deleteAircraft(a: Aircraft) {
    if (!confirm(S.deleteConfirm(a.registration))) return;
    app.saved.aircraft = app.saved.aircraft.filter((x) => x.id !== a.id);
    if (app.saved.last.aircraftId === a.id) app.saved.last.aircraftId = a.basedOn ?? null;
  }
  function newAircraft() {
    editingAc = { id: newId('ac'), registration: '', typeId: 'aa1b', basicWeightLb: null, basicArmIn: null, basicMomentLbIn: null, planningBurnUsgPerHr: null, source: [], flags: [], notes: [] };
  }

  function copyAirfield(a: Airfield, asReplacement: boolean) {
    editingAf = {
      ...$state.snapshot(a),
      id: newId('af'),
      preset: undefined,
      basedOn: asReplacement ? (a.basedOn ?? a.id) : undefined,
      name: asReplacement ? a.name : S.copyOf(a.name),
    } as Airfield;
  }
  function saveAirfield(a: Airfield) {
    app.saved.airfields = mergeById(app.saved.airfields, [a]);
    app.selectAirfield(a.id);
    editingAf = null;
  }
  function deleteAirfield(a: Airfield) {
    if (!confirm(S.deleteConfirm(a.name))) return;
    app.saved.airfields = app.saved.airfields.filter((x) => x.id !== a.id);
    if (app.saved.last.airfieldId === a.id) app.selectAirfield(a.basedOn ?? app.airfieldList[0].id);
  }
  function newAirfield() {
    editingAf = { id: newId('af'), name: '', icao: null, elevationFt: null, metar: null, runways: [], source: [], flags: [], notes: [] };
  }

  function doExport() {
    const data = makeExport($state.snapshot(app.saved) as typeof app.saved);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gbdnx-data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function doImport(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    const r = parseImport(await f.text());
    if (!r.ok) {
      importMsg = S.importBad[r.reason];
    } else {
      app.saved.aircraft = mergeById(app.saved.aircraft, r.aircraft);
      app.saved.airfields = mergeById(app.saved.airfields, r.airfields);
      app.saved.runwayEntries = { ...app.saved.runwayEntries, ...r.runwayEntries };
      importMsg = S.importDone(r.aircraft.length + r.airfields.length, r.skipped);
    }
    if (fileInput) fileInput.value = '';
  }
</script>

<div class="manage">
  <section aria-labelledby="m-ac">
    <h3 id="m-ac">{S.yourAircraft}</h3>
    {#if editingAc}
      <AircraftEditor initial={editingAc} weightUnit={app.saved.units.weight} fuelUnit={app.saved.units.fuel} onsave={saveAircraft} oncancel={() => (editingAc = null)} />
    {:else}
      <ul class="items">
        {#each app.aircraftList as a (a.id)}
          {@const mine = isUser(app.saved.aircraft, a.id)}
          <li>
            <div>
              <strong>{a.registration}</strong>
              <span class="muted">{typeById(a.typeId)?.name ?? a.typeId}</span>
              <span class="chip">{mine ? S.yours : S.preset}</span>
              {#if mine && a.basedOn}<span class="muted">{S.replacesPreset}</span>{/if}
            </div>
            <div class="actions">
              {#if mine}
                <button type="button" onclick={() => (editingAc = $state.snapshot(a) as Aircraft)}>{S.edit}</button>
                <button type="button" onclick={() => copyAircraft(a, false)}>{S.duplicate}</button>
                <button type="button" onclick={() => deleteAircraft(a)}>{S.delete}</button>
              {:else}
                <button type="button" onclick={() => copyAircraft(a, true)}>{S.edit}</button>
                <button type="button" onclick={() => copyAircraft(a, false)}>{S.duplicate}</button>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
      <button type="button" onclick={newAircraft}>{S.addAircraft}</button>
    {/if}
  </section>

  <section aria-labelledby="m-af">
    <h3 id="m-af">{S.yourAirfields}</h3>
    {#if editingAf}
      <AirfieldEditor initial={editingAf} distanceUnit={app.saved.units.distance} onsave={saveAirfield} oncancel={() => (editingAf = null)} />
    {:else}
      <ul class="items">
        {#each app.airfieldList as a (a.id)}
          {@const mine = isUser(app.saved.airfields, a.id)}
          <li>
            <div>
              <strong>{a.name}</strong>
              {#if a.icao}<span class="muted">{a.icao}</span>{/if}
              <span class="chip">{mine ? S.yours : S.preset}</span>
              {#if mine && a.basedOn}<span class="muted">{S.replacesPreset}</span>{/if}
            </div>
            <div class="actions">
              {#if mine}
                <button type="button" onclick={() => (editingAf = $state.snapshot(a) as Airfield)}>{S.edit}</button>
                <button type="button" onclick={() => copyAirfield(a, false)}>{S.duplicate}</button>
                <button type="button" onclick={() => deleteAirfield(a)}>{S.delete}</button>
              {:else}
                <button type="button" onclick={() => copyAirfield(a, true)}>{S.edit}</button>
                <button type="button" onclick={() => copyAirfield(a, false)}>{S.duplicate}</button>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
      <button type="button" onclick={newAirfield}>{S.addAirfield}</button>
    {/if}
  </section>

  <section>
    <p class="muted">{S.exportHint}</p>
    <div class="actions">
      <button type="button" onclick={doExport}>{S.exportData}</button>
      <label class="button">
        {S.importData}
        <input bind:this={fileInput} type="file" accept="application/json,.json" class="visually-hidden" onchange={doImport} />
      </label>
    </div>
    {#if importMsg}<p role="status">{importMsg}</p>{/if}
  </section>
</div>
