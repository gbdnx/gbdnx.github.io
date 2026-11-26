<script lang="ts">
  // The user's saved aircraft and airfields (copy or delete), and export and import. Figures are
  // changed only through the setup (Change at the top of the page).
  import { app } from '../lib/app.svelte';
  import type { Aircraft, Airfield } from '../lib/model';
  import { typeById } from '../data/types';
  import { PRESET_AIRCRAFT, PRESET_AIRFIELDS } from '../data/presets';
  import { S } from '../lib/strings';
  import { makeExport, mergeById, newId, parseImport } from '../lib/storage';
  import { originOf } from '../lib/setup';

  let importMsg = $state('');
  let fileInput: HTMLInputElement | undefined = $state();

  function duplicateAircraft(a: Aircraft) {
    const copy = { ...$state.snapshot(a), id: newId('ac'), basedOn: undefined, preset: undefined, registration: S.copyOf(a.registration) } as Aircraft;
    app.openSetup({ kind: 'aircraft', step: 'form', item: copy });
  }
  function deleteAircraft(a: Aircraft) {
    if (!confirm(S.deleteConfirm(a.registration))) return;
    app.deleteAircraft(a);
  }
  function duplicateAirfield(a: Airfield) {
    const copy = { ...$state.snapshot(a), id: newId('af'), basedOn: undefined, preset: undefined, name: S.copyOf(a.name) } as Airfield;
    app.openSetup({ kind: 'airfield', step: 'form', item: copy });
  }
  function deleteAirfield(a: Airfield) {
    if (!confirm(S.deleteConfirm(a.name))) return;
    app.deleteAirfield(a);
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
      importMsg = S.importDone(r.aircraft.length + r.airfields.length, r.skipped);
      if (r.setup) {
        const used = app.useImportedSetup(r.setup);
        const names = [used.aircraft?.registration, used.airfield?.name].filter((n): n is string => !!n);
        if (names.length) importMsg += ` ${S.importUsing(S.list(names))}`;
      }
    }
    if (fileInput) fileInput.value = '';
  }
</script>

<div class="manage">
  {#if app.saved.aircraft.length}
    <section aria-labelledby="m-ac">
      <h3 id="m-ac">{S.yourAircraft}</h3>
      <ul class="items">
        {#each app.saved.aircraft as a (a.id)}
          <li>
            <div>
              <strong>{a.registration}</strong>
              <span class="muted">{typeById(a.typeId)?.name ?? a.typeId}</span>
              {#if originOf(a, PRESET_AIRCRAFT)}<span class="muted">{S.replacesPreset}</span>{/if}
            </div>
            <div class="actions">
              <button type="button" onclick={() => duplicateAircraft(a)}>{S.duplicate}</button>
              <button type="button" onclick={() => deleteAircraft(a)}>{S.delete}</button>
            </div>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if app.saved.airfields.length}
    <section aria-labelledby="m-af">
      <h3 id="m-af">{S.yourAirfields}</h3>
      <ul class="items">
        {#each app.saved.airfields as a (a.id)}
          <li>
            <div>
              <strong>{a.name}</strong>
              {#if a.icao}<span class="muted">{a.icao}</span>{/if}
              {#if originOf(a, PRESET_AIRFIELDS)}<span class="muted">{S.replacesPreset}</span>{/if}
            </div>
            <div class="actions">
              <button type="button" onclick={() => duplicateAirfield(a)}>{S.duplicate}</button>
              <button type="button" onclick={() => deleteAirfield(a)}>{S.delete}</button>
            </div>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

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
