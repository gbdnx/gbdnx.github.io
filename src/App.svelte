<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from './lib/app.svelte';
  import { S } from './lib/strings';
  import * as F from './lib/format';
  import { computeWb, maxFuel } from './lib/wb';
  import { takeoffDistance, landingDistance, judge, type FactorId, type PerfInput, type PerfResult } from './lib/performance';
  import { windComponents, type WindInput } from './lib/wind';
  import { pressureAltitudeFt, isaDeviationC, densityAltitudeFt } from './lib/atmosphere';
  import { endurance, cruiseAltitudes, cruiseRowsAt, climbAllowanceUsg } from './lib/endurance';
  import { ageMinutes } from './lib/metar';
  import { METAR_RELAY_URL } from './config';
  import { lbTo, toLb, usgTo, toUsg, mTo, toM, type Units } from './lib/units';
  import type { Flag } from './lib/model';
  import NumField from './components/NumField.svelte';
  import Flags from './components/Flags.svelte';
  import Sources from './components/Sources.svelte';
  import EnvelopeChart from './components/EnvelopeChart.svelte';
  import FactorTable from './components/FactorTable.svelte';
  import Manage from './components/Manage.svelte';

  const u = $derived<Units>(app.saved.units);
  const fm = $derived(F.fmt(u));
  const last = $derived(app.saved.last);
  const t = $derived(app.readyType);
  const perf = $derived(t?.perf ?? null);

  // ---------------------------------------------------------------- weight and balance
  const wb = $derived(t ? computeWb(t, app.aircraft, { stations: last.loads, fuelUsg: last.fuelUsg }) : null);
  const mf = $derived(t ? maxFuel(t, app.aircraft, last.loads) : null);
  const wbr = $derived(wb && wb.status === 'ok' ? wb : null);

  function setLoad(id: string, v: number | null) {
    app.saved.last.loads = { ...app.saved.last.loads, [id]: v === null ? null : toLb(v, u.weight) };
  }
  function setFuel(v: number | null) {
    app.saved.last.fuelUsg = v === null ? null : toUsg(v, u.fuel);
  }
  function fillMax() {
    if (mf?.ok) app.saved.last.fuelUsg = mf.usg;
  }

  // ---------------------------------------------------------------- performance
  const rw = $derived(app.runway);
  const entry = $derived(app.runwayEntry);
  const slopePct = $derived(entry.slopePct ?? rw?.slopePct ?? null);
  const toraM = $derived(rw ? (rw.ddTrusted ? rw.toraM : entry.toraM) : null);
  const ldaM = $derived(rw ? (rw.ddTrusted ? rw.ldaM : entry.ldaM) : null);
  const ddNote = $derived(rw && !rw.ddTrusted && (entry.toraM !== null || entry.ldaM !== null) ? S.ddEnteredByYou : '');

  const windInput = $derived.by<WindInput | null>(() => {
    const w = app.weather;
    if (w.windKt === null) return null;
    if (w.windKt === 0) return { dirDeg: 0, speedKt: 0, gustKt: w.gustKt };
    if (w.windVrb) return { dirDeg: null, speedKt: w.windKt, gustKt: w.gustKt };
    if (w.windDir === null) return null;
    const varying = w.varFrom !== null && w.varTo !== null ? { from: w.varFrom, to: w.varTo } : null;
    return { dirDeg: w.windDir, speedKt: w.windKt, gustKt: w.gustKt, varying };
  });

  const perfInput = $derived.by<Omit<PerfInput, 'disabled'> | null>(() => {
    if (!rw || !wbr) return null;
    return {
      elevationFt: app.airfield.elevationFt,
      qnhHpa: app.weather.qnh,
      oatC: app.weather.oat,
      wind: windInput,
      runway: {
        headingDeg: rw.headingDeg,
        headingUncertaintyDeg: rw.headingUncertaintyDeg,
        surface: rw.surface,
        slopePct,
        slopeSignKnown: entry.slopePct !== null ? true : rw.slopeSignKnown,
      },
      wet: last.wet,
      soft: last.soft,
      grassOver20cm: last.grassLong,
      weightLb: wbr.loaded.weightLb,
    };
  });

  const toRes = $derived<PerfResult | null>(
    perf && app.variant && perfInput ? takeoffDistance(perf, app.variant, { ...perfInput, disabled: new Set(app.disabledTo) }) : null,
  );
  const ldRes = $derived<PerfResult | null>(
    perf && perfInput && perf.landing ? landingDistance(perf, { ...perfInput, disabled: new Set(app.disabledLdg) }) : null,
  );

  function toggle(list: 'disabledTo' | 'disabledLdg', id: FactorId, on: boolean) {
    const cur = new Set(app[list]);
    if (on) cur.delete(id);
    else cur.add(id);
    app[list] = [...cur];
  }

  function setEntry(field: 'toraM' | 'ldaM' | 'slopePct', v: number | null) {
    if (!app.runwayKey) return;
    app.saved.runwayEntries = { ...app.saved.runwayEntries, [app.runwayKey]: { ...entry, [field]: v } };
  }

  const wind = $derived(windInput && rw ? windComponents(windInput, rw.headingDeg, rw.headingUncertaintyDeg) : null);
  const pa = $derived(
    app.airfield.elevationFt !== null && app.weather.qnh !== null ? pressureAltitudeFt(app.airfield.elevationFt, app.weather.qnh) : null,
  );

  // ---------------------------------------------------------------- endurance
  const alts = $derived(app.variant ? cruiseAltitudes(app.variant) : []);
  const cruiseAlt = $derived(last.cruiseAltFt !== null && alts.includes(last.cruiseAltFt) ? last.cruiseAltFt : (alts[0] ?? null));
  const rows = $derived(app.variant && cruiseAlt !== null ? cruiseRowsAt(app.variant, cruiseAlt) : []);
  const row = $derived(rows.find((r) => r.rpm === last.cruiseRpm) ?? rows.find((r) => r.percentPower <= 75) ?? rows[0] ?? null);
  const tableAllowance = $derived(app.variant && cruiseAlt !== null ? climbAllowanceUsg(app.variant.climb, cruiseAlt) : null);
  // No silent zero: without a table figure or an entry, endurance is not assessed.
  const allowance = $derived(last.allowanceUsg ?? tableAllowance);
  const end = $derived(
    row && allowance !== null
      ? endurance({ fuelUsg: last.fuelUsg ?? 0, row, allowanceUsg: allowance, reserveMin: last.reserveMin, planningBurnUsgPerHr: app.planningBurn })
      : null,
  );
  const flowUnit = $derived(u.fuel === 'l' ? S.unit.lph : S.unit.gph);
  const flowDp = $derived(u.fuel === 'l' ? 0 : 1);
  // One line when a planning burn is set and differs from the table: which figure endurance used.
  const flowNote = $derived.by(() => {
    if (!end || !row || app.planningBurn === null || !(app.planningBurn > 0) || app.planningBurn === row.fuelFlowUsgPerHr) return '';
    return end.fuelFlowSource === 'planning' ? S.flowFromPlanning : S.flowFromPoh;
  });

  // ---------------------------------------------------------------- verdict
  type Tone = 'pos' | 'neg' | 'warn' | 'none';
  interface VItem {
    key: string;
    label: string;
    tone: Tone;
    status: string;
    detail: string;
  }

  function perfItem(key: string, label: string, res: PerfResult | null, availM: number | null, availLabel: string, hasTable = true): VItem {
    if (!perf) return { key, label, tone: 'none', status: S.notAssessed, detail: S.noPerfForType };
    if (!hasTable) return { key, label, tone: 'none', status: S.notAssessed, detail: S.noLandingTable };
    if (!res) return { key, label, tone: 'none', status: S.notAssessed, detail: !rw ? S.noRunways : S.needWb };
    if (res.status === 'need-input')
      return { key, label, tone: 'none', status: S.notAssessed, detail: S.enterWeather(S.list(res.missing.map((m) => S.missingNames[m]))) };
    if (res.status === 'refused')
      return { key, label, tone: 'neg', status: S.noGo, detail: res.reason === 'bad-input' ? S.badInput : S.outsidePoh };
    const j = judge(res.factoredFt, availM, res.allEnabled);
    const req = fm.d(j.requiredM, 'up');
    if (j.verdict === 'nogo')
      return { key, label, tone: 'neg', status: S.noGo, detail: `${S.requiredOf(req, fm.d(availM!, 'down'), availLabel)} · ${S.shortBy(fm.d(-j.marginM!, 'up'))}` };
    if (j.verdict === 'go')
      return { key, label, tone: 'pos', status: S.go, detail: `${S.requiredOf(req, fm.d(availM!, 'down'), availLabel)} · ${S.margin(fm.d(j.marginM!, 'down'))}` };
    if (j.factorsOff) return { key, label, tone: 'warn', status: S.notAssessed, detail: `${req} needed. ${S.factorsOff}` };
    return { key, label, tone: 'none', status: S.notAssessed, detail: `${req} needed. ${S.ddUnknown}` };
  }

  const verdict = $derived.by<VItem[]>(() => {
    const items: VItem[] = [];
    if (!t) {
      return [{ key: 'type', label: '', tone: 'none', status: S.notAssessed, detail: S.typePending(app.type?.name ?? app.aircraft.typeId) }];
    }
    if (!wbr) {
      const detail =
        wb?.status === 'incomplete' && wb.reason === 'station-arm-unknown'
          ? S.stationArmUnknown(S.list(wb.stationIds.map((id) => t.stations.find((s) => s.id === id)?.label ?? id)))
          : wb?.status === 'incomplete' && wb.reason === 'basic-mismatch'
            ? S.basicMismatch
            : S.basicUnknown;
      return [{ key: 'basic', label: S.vWeight, tone: 'none', status: S.notAssessed, detail }];
    }
    // Nothing entered yet: no verdict rather than a misleading pass on an empty aircraft.
    const anyLoad = t.stations.some((s) => (last.loads[s.id] ?? null) !== null) || last.fuelUsg !== null;
    if (!anyLoad) return [{ key: 'empty', label: '', tone: 'none', status: S.notAssessed, detail: S.enterLoad }];
    const over = !wbr.mgw.ok;
    items.push({
      key: 'w',
      label: S.vWeight,
      tone: over || !wbr.fuel.ok || wbr.negativeInput || !wbr.stationLimits.every((s) => s.ok) ? 'neg' : 'pos',
      status: over ? S.over : !wbr.fuel.ok || !wbr.stationLimits.every((s) => s.ok) || wbr.negativeInput ? S.outOfLimits : S.ok,
      detail: S.weightOf(fm.w(wbr.loaded.weightLb), fm.w(wbr.mgw.limitLb)),
    });
    const cgOk = wbr.cgLoaded && wbr.cgZeroFuel && wbr.cgBurn;
    items.push({
      key: 'cg',
      label: S.vCg,
      tone: cgOk ? 'pos' : wbr.belowChart ? 'warn' : 'neg',
      status: cgOk ? S.ok : wbr.belowChart ? S.notAssessed : S.outOfLimits,
      detail: wbr.belowChart ? S.belowChart : `${F.arm(wbr.loaded.armIn)} · ${S.zeroFuel.toLowerCase()} ${F.arm(wbr.zeroFuel.armIn)}`,
    });
    items.push({
      key: 'mf',
      label: S.vMaxFuel,
      tone: mf?.ok ? 'none' : 'neg',
      status: mf?.ok ? fm.f(mf.usg, 'down') : S.notAssessed,
      detail: mf?.ok ? S.maxFuelLine(fm.fAlt(mf.usg, 'down'), S.limitedBy[mf.limitedBy]) : mf ? S.maxFuelReason(mf.reason) : '',
    });
    const toItem = perfItem('to', S.vTakeoff, toRes, toraM, S.tora);
    const ldItem = perfItem('ld', S.vLanding, ldRes, ldaM, S.lda, !perf || !!perf.landing);
    // The same reason twice reads as noise: Landing then shows its status alone.
    if (ldItem.detail === toItem.detail) ldItem.detail = '';
    items.push(toItem, ldItem);
    if (perf && !perf.demonstratedCrosswind && wind) {
      items.push({ key: 'xw', label: S.vCrosswind, tone: 'none', status: F.kt1(wind.crosswindKt), detail: S.crosswindNotPublished });
    }
    if (perf?.demonstratedCrosswind && wind) {
      const dc = perf.demonstratedCrosswind;
      const above = wind.crosswindKt > dc.kt + 1e-9;
      const aboveLower = dc.lowerKt !== undefined && wind.crosswindKt > dc.lowerKt + 1e-9;
      items.push({
        key: 'xw',
        label: S.vCrosswind,
        tone: above ? 'neg' : aboveLower ? 'warn' : 'pos',
        status: above ? S.caution : aboveLower ? S.caution : S.ok,
        detail: [F.kt1(wind.crosswindKt), S.demonstrated(F.kt1(dc.kt), dc.text), !above && aboveLower ? S.crosswindAboveLower(F.kt1(dc.lowerKt!), dc.lowerText ?? '') : '']
          .filter(Boolean)
          .join(' · '),
      });
    }
    if (perf && !end) {
      items.push({ key: 'end', label: S.vEndurance, tone: 'none', status: S.notAssessed, detail: row ? S.enterAllowance : S.noCruiseRow });
    }
    if (perf && end) {
      items.push({
        key: 'end',
        label: S.vEndurance,
        tone: end.toReserveMin < 0 ? 'neg' : 'pos',
        status: end.toReserveMin < 0 ? S.belowReserveShort : S.ok,
        detail: S.enduranceTo(F.hmm(end.toReserveMin), F.hmm(end.toDryMin)),
      });
    }
    return items;
  });

  // ---------------------------------------------------------------- flags shown with the pickers
  const pickFlags = $derived<Flag[]>([
    ...app.aircraft.flags,
    ...(app.type?.flags ?? []),
    ...(perf?.tailwindRefSpeed.flag ? [perf.tailwindRefSpeed.flag] : []),
    ...app.airfield.flags,
    ...(rw?.flags ?? []),
  ]);
  const unverifiedCount = $derived(pickFlags.filter((f) => f.level !== 'info').length);

  // ---------------------------------------------------------------- METAR, theme, persistence, layout
  const metarAge = $derived(app.metar.status === 'ok' ? ageMinutes(app.metar.metar.observedMs, app.now) : null);
  const metarTime = $derived(app.metar.status === 'ok' ? new Date(app.metar.metar.observedMs).toISOString().slice(11, 16) : '');

  let wide = $state(false);
  let perfOpen = $state(false);
  let perfDetails: HTMLDetailsElement | undefined = $state();

  onMount(() => {
    const mq = window.matchMedia('(min-width: 960px)');
    wide = mq.matches;
    perfOpen = wide;
    void app.refreshMetar();
    const tick = setInterval(() => (app.now = Date.now()), 30_000);
    return () => clearInterval(tick);
  });

  $effect(() => {
    app.persist();
  });

  $effect(() => {
    const th = app.saved.theme;
    if (th === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', th);
  });

  function openPerf() {
    perfOpen = true;
    queueMicrotask(() => perfDetails?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
</script>

<header class="top">
  <h1>{S.appTitle}</h1>
  <p class="disclaimer">{S.disclaimer}</p>
  {#if !app.saveOk}<p class="badge neg block" role="alert">{S.saveFailed}</p>{/if}
</header>

<main class="layout">
  <!-- Pickers -->
  <section class="card pick" aria-label="{S.aircraft}, {S.airfield}">
    <div class="row3">
      <div class="field">
        <label for="sel-ac">{S.aircraft}</label>
        <select id="sel-ac" value={app.aircraft.id} onchange={(e) => app.selectAircraft((e.currentTarget as HTMLSelectElement).value)}>
          {#each app.aircraftList as a (a.id)}<option value={a.id}>{a.registration}</option>{/each}
        </select>
      </div>
      <div class="field">
        <label for="sel-af">{S.airfield}</label>
        <select id="sel-af" value={app.airfield.id} onchange={(e) => app.selectAirfield((e.currentTarget as HTMLSelectElement).value)}>
          {#each app.airfieldList as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
        </select>
      </div>
      <div class="field">
        <label for="sel-rw">{S.runway}</label>
        <select
          id="sel-rw"
          value={rw?.id ?? ''}
          disabled={!app.airfield.runways.length}
          onchange={(e) => (app.saved.last.runwayId = (e.currentTarget as HTMLSelectElement).value)}
        >
          {#each app.airfield.runways as r (r.id)}<option value={r.id}>{r.designator} {r.surface === 'grass' ? `(${S.grass.toLowerCase()})` : ''}</option>{/each}
        </select>
      </div>
    </div>
    <p class="muted small">{app.type?.name ?? app.aircraft.typeId}{#if app.variant} · {app.variant.label}{/if}</p>
    {#if app.type?.status === 'pending'}
      <p class="badge warnfill block">{S.typePending(app.type.name)}</p>
    {/if}
    <details class="sub">
      <summary>
        {S.showSources}
        {#if unverifiedCount}<span class="chip warn">{S.toCheck(unverifiedCount)}</span>{/if}
      </summary>
      <Flags flags={pickFlags} />
      {#each app.aircraft.notes as n}<p class="small">{n}</p>{/each}
      <h4>{app.aircraft.registration}</h4>
      <Sources sources={app.aircraft.source} />
      {#if app.type}
        <h4>{app.type.name}</h4>
        <Sources sources={app.type.sources} />
      {/if}
      <h4>{app.airfield.name}</h4>
      {#each app.airfield.notes as n}<p class="small">{n}</p>{/each}
      <Sources sources={app.airfield.source} />
      {#if rw}
        <h4>{S.runway} {rw.designator}</h4>
        {#if rw.headingNote}<p class="small">{rw.headingNote}</p>{/if}
        <Sources sources={rw.source.filter((r) => !app.airfield.source.some((a) => a.text === r.text))} />
      {/if}
    </details>
  </section>

  <!-- Load -->
  <section class="card load" aria-labelledby="h-load">
    <div class="head">
      <h2 id="h-load">{S.load}</h2>
      <div class="seg" role="group" aria-label={S.weightUnit}>
        <button type="button" aria-pressed={u.weight === 'kg'} onclick={() => (app.saved.units.weight = 'kg')}>{S.unit.kg}</button>
        <button type="button" aria-pressed={u.weight === 'lb'} onclick={() => (app.saved.units.weight = 'lb')}>{S.unit.lb}</button>
      </div>
    </div>
    {#if t}
      <div class="grid2">
        {#each t.stations as s (s.id)}
          {@const v = last.loads[s.id] ?? null}
          {@const noArm = s.armIn === null && app.aircraft.stationArms?.[s.id] === undefined}
          <NumField
            id="ld-{s.id}"
            label={s.label.charAt(0).toUpperCase() + s.label.slice(1)}
            unit={S.unit[u.weight]}
            value={v === null ? null : lbTo(v, u.weight)}
            alt={v !== null ? fm.wAlt(v) : ''}
            hint={[s.maxLb !== undefined ? S.stationMax(fm.w(s.maxLb)) : '', noArm ? S.armNeeded : ''].filter(Boolean).join(' · ')}
            invalid={(s.maxLb !== undefined && v !== null && v > s.maxLb) || (noArm && v !== null && v !== 0)}
            onchange={(x) => setLoad(s.id, x)}
          />
        {/each}
        <div class="fuelrow">
          <NumField
            id="ld-fuel"
            label={S.fuelLoad}
            unit={S.unit[u.fuel]}
            value={last.fuelUsg === null ? null : usgTo(last.fuelUsg, u.fuel)}
            alt={last.fuelUsg !== null ? fm.fAlt(last.fuelUsg) : ''}
            hint={S.stationMax(fm.f(t.fuel.usableUsg))}
            invalid={last.fuelUsg !== null && last.fuelUsg > t.fuel.usableUsg}
            onchange={setFuel}
          />
          <button type="button" class="primary" disabled={!mf?.ok} onclick={fillMax}>{S.fillMax}</button>
        </div>
      </div>
    {:else}
      <p class="muted">{S.typePending(app.type?.name ?? app.aircraft.typeId)}</p>
    {/if}
  </section>

  <!-- Verdict -->
  <section class="card verdict" aria-labelledby="h-verdict" aria-live="polite">
    <h2 id="h-verdict">{S.verdict}</h2>
    <ul class="vlist">
      {#each verdict as v (v.key)}
        <li class="v {v.tone}">
          {#if v.label}<span class="vlabel">{v.label}</span>{/if}
          <span class="vstatus num">{v.status}</span>
          <span class="vdetail">{v.detail}</span>
        </li>
      {/each}
    </ul>
    {#if perf && (toRes?.status === 'need-input' || ldRes?.status === 'need-input')}
      <button type="button" onclick={openPerf}>{S.weather}</button>
    {/if}
  </section>

  <!-- W&B detail -->
  {#if t && wbr}
    <details class="card" open={wide}>
      <summary><h2>{S.wbDetail}</h2></summary>
      <EnvelopeChart
        vertices={t.envelope.vertices}
        loaded={wbr.loaded}
        zeroFuel={wbr.zeroFuel}
        loadedOk={wbr.cgLoaded && wbr.mgw.ok}
        zeroFuelOk={wbr.cgZeroFuel}
        description={S.envelopeDesc(F.weight(wbr.loaded.weightLb, 'lb'), F.arm(wbr.loaded.armIn), F.weight(wbr.zeroFuel.weightLb, 'lb'), F.arm(wbr.zeroFuel.armIn))}
      />
      <div class="table-wrap">
        <table class="wb">
          <thead>
            <tr><th scope="col">{S.colItem}</th><th scope="col" class="r">{S.colWeight}</th><th scope="col" class="r">{S.colArm}</th><th scope="col" class="r">{S.colMoment}</th></tr>
          </thead>
          <tbody>
            {#each wbr.lines as l (l.id)}
              <tr>
                <td>{l.id === 'basic' ? S.basic : l.id === 'fuel' ? S.fuelLine : l.label.charAt(0).toUpperCase() + l.label.slice(1)}</td>
                <td class="r num">{fm.w(l.weightLb)}<br /><span class="muted">{F.weight(l.weightLb, 'lb')}</span></td>
                <td class="r num">{F.arm(l.armIn)}</td>
                <td class="r num">{F.num(l.momentLbIn, 0)}</td>
              </tr>
            {/each}
            <tr class="total">
              <td>{S.zeroFuel}</td>
              <td class="r num">{fm.w(wbr.zeroFuel.weightLb)}<br /><span class="muted">{F.weight(wbr.zeroFuel.weightLb, 'lb')}</span></td>
              <td class="r num">{F.arm(wbr.zeroFuel.armIn)}</td>
              <td class="r num">{F.num(wbr.zeroFuel.momentLbIn, 0)}</td>
            </tr>
            <tr class="total">
              <td>{S.loaded}</td>
              <td class="r num">{fm.w(wbr.loaded.weightLb)}<br /><span class="muted">{F.weight(wbr.loaded.weightLb, 'lb')}</span></td>
              <td class="r num">{F.arm(wbr.loaded.armIn)}</td>
              <td class="r num">{F.num(wbr.loaded.momentLbIn, 0)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="small muted">{S.basicIncludes(t.basicWeightIncludes)}</p>
      <Flags flags={t.flags.filter((f) => f.text.includes('envelope') || f.text.includes('CG') || f.text.includes('arm') || f.text.includes('Baggage'))} />
    </details>
  {/if}

  <!-- Performance -->
  {#if t}
    <details class="card" id="perf" bind:open={perfOpen} bind:this={perfDetails}>
      <summary><h2>{S.perfDetail}</h2></summary>
      {#if !perf}
        <p class="badge warnfill block">{S.noPerfForType}</p>
      {:else}
        <h3>{S.weather}</h3>
        {#if METAR_RELAY_URL && app.airfield.metar && !app.airfield.metar.onSite}
          <p class="caveat" role="note">
            {S.metarCaveat(app.airfield.metar.icao, app.airfield.metar.name, app.airfield.name, app.airfield.metar.distanceNm ? `${app.airfield.metar.distanceNm} nm` : null)}
          </p>
        {/if}
        <div class="metar" role="status">
          {#if app.metar.status === 'loading'}
            <span>{S.metarLoading}</span>
          {:else if app.metar.status === 'ok'}
            <span>{S.metarObserved(app.metar.station, metarTime, S.metarAgeMin(metarAge ?? 0))}</span>
            {#if (metarAge ?? 0) > 60}<span class="badge warnfill">{S.metarOld}</span>{/if}
            <code class="raw">{app.metar.metar.raw}</code>
          {:else if app.metar.status === 'error'}
            <span>{app.metar.reason === 'no-station' ? S.noStation : S.metarError(app.metar.reason)}</span>
          {/if}
          {#if METAR_RELAY_URL && app.airfield.metar}
            <button type="button" onclick={() => app.refreshMetar()} disabled={app.metar.status === 'loading'}>{S.metarRefresh}</button>
          {/if}
        </div>
        <div class="grid3">
          <NumField id="w-qnh" label={S.qnh} unit={S.unit.hpa} value={app.weather.qnh} dp={0} onchange={(v) => app.setWeather('qnh', v)} />
          <NumField id="w-oat" label={S.oat} unit={S.unit.degC} value={app.weather.oat} dp={0} allowNegative onchange={(v) => app.setWeather('oat', v)} />
          <NumField
            id="w-dir"
            label={S.windDir}
            unit={S.unit.deg}
            hint={S.windDirHint}
            value={app.weather.windDir}
            dp={0}
            onchange={(v) => app.setWeather('windDir', v === null ? null : ((v % 360) + 360) % 360)}
          />
          <NumField id="w-spd" label={S.windSpeed} unit={S.unit.kt} value={app.weather.windKt} dp={0} onchange={(v) => app.setWeather('windKt', v)} />
          <NumField id="w-gst" label={S.gust} unit={S.unit.kt} value={app.weather.gustKt} dp={0} onchange={(v) => app.setWeather('gustKt', v)} />
          <NumField id="w-vf" label={S.varFrom} unit={S.unit.deg} hint={S.varHint} value={app.weather.varFrom} dp={0} onchange={(v) => app.setWeather('varFrom', v)} />
          <NumField id="w-vt" label={S.varTo} unit={S.unit.deg} value={app.weather.varTo} dp={0} onchange={(v) => app.setWeather('varTo', v)} />
          <label class="check"><input type="checkbox" checked={app.weather.windVrb} onchange={(e) => app.setWeather('windVrb', (e.currentTarget as HTMLInputElement).checked)} /> {S.windVariable}</label>
        </div>

        <dl class="kv">
          <dt>{S.elevation}</dt>
          <dd class="num">{app.airfield.elevationFt !== null ? F.ft(app.airfield.elevationFt) : ''}</dd>
          <dt>{S.pressureAlt}</dt>
          <dd class="num">{pa !== null ? F.ft(pa) : ''}</dd>
          {#if pa !== null && app.weather.oat !== null}
            <dt>{S.isaDev}</dt>
            <dd class="num">{isaDeviationC(pa, app.weather.oat) >= 0 ? '+' : ''}{F.degC(isaDeviationC(pa, app.weather.oat))}</dd>
            <dt>{S.densityAlt}</dt>
            <dd class="num">{F.ft(densityAltitudeFt(pa, app.weather.oat))}</dd>
          {/if}
          {#if rw}
            <dt>{S.heading}</dt>
            <dd class="num">{rw.headingDeg !== null ? `${F.num(rw.headingDeg, 0)}°${rw.headingUncertaintyDeg ? ` ±${rw.headingUncertaintyDeg}°` : ''}` : ''}</dd>
          {/if}
          {#if wind}
            <dt>{S.headwind} / {S.tailwind.toLowerCase()}</dt>
            <dd class="num">{wind.tailwindKt > 0 ? `${S.tailwind} ${F.kt1(wind.tailwindKt)}` : `${S.headwind} ${F.kt1(wind.headwindKt)}`}</dd>
            <dt>{S.crosswind}</dt>
            <dd class="num">
              {F.kt1(wind.crosswindKt)}
              {#if wind.nominal && wind.nominal.from !== 'none'}{wind.nominal.from === 'left' ? S.fromLeft : S.fromRight}{/if}
            </dd>
          {/if}
        </dl>
        {#if wind?.widened}<p class="small muted">{S.windWorstCase}</p>{/if}

        {#if rw}
          <h3>{S.conditions}</h3>
          <p class="small">{S.surface}: {rw.surface === 'grass' ? S.grass : S.paved}</p>
          <div class="checks">
            <label class="check"><input type="checkbox" bind:checked={app.saved.last.wet} /> {S.wet}</label>
            <label class="check"><input type="checkbox" bind:checked={app.saved.last.soft} /> {S.soft}</label>
            {#if rw.surface === 'grass'}
              <label class="check"><input type="checkbox" bind:checked={app.saved.last.grassLong} /> {S.grassLong}</label>
            {/if}
          </div>
          <NumField
            id="rw-slope"
            label={S.slope}
            unit={S.unit.pct}
            dp={2}
            allowNegative
            value={slopePct}
            hint={entry.slopePct === null && rw.slopePct === null ? S.slopeUnknownNote : entry.slopePct === null && !rw.slopeSignKnown ? S.slopeDirUnknown : S.slopeHint}
            onchange={(v) => setEntry('slopePct', v)}
          />
          {#if !rw.ddTrusted}
            <h3>{S.declared}</h3>
            <p class="badge warnfill block">{S.ddEnter}</p>
            <div class="grid2">
              <NumField id="dd-tora" label={S.tora} unit={S.unit[u.distance]} dp={0} value={entry.toraM === null ? null : mTo(entry.toraM, u.distance)} onchange={(v) => setEntry('toraM', v === null ? null : toM(v, u.distance))} />
              <NumField id="dd-lda" label={S.lda} unit={S.unit[u.distance]} dp={0} value={entry.ldaM === null ? null : mTo(entry.ldaM, u.distance)} onchange={(v) => setEntry('ldaM', v === null ? null : toM(v, u.distance))} />
            </div>
          {/if}
          <Flags flags={rw.flags} />

          {#if toRes}
            <FactorTable phase="takeoff" result={toRes} availableM={toraM} availableNote={ddNote} units={u} onToggle={(id, on) => toggle('disabledTo', id, on)} />
          {/if}
          {#if ldRes}
            <FactorTable phase="landing" result={ldRes} availableM={ldaM} availableNote={ddNote} units={u} onToggle={(id, on) => toggle('disabledLdg', id, on)} quietNeedInput={toRes?.status === 'need-input' && ldRes.status === 'need-input' && toRes.missing.join() === ldRes.missing.join()} />
          {:else if !perf.landing}
            <h3>{S.landing}</h3>
            <p class="badge warnfill block">{S.noLandingTable}</p>
          {/if}
          {#if toRes?.status === 'ok'}<p class="small muted">{S.tableWeightNote(fm.w(toRes.tableWeightLb))}</p>{/if}
          {#if perf.demonstratedCrosswind?.flag}<Flags flags={[perf.demonstratedCrosswind.flag]} />{/if}
          {#if perf.tailwindRefSpeed.flag}<Flags flags={[perf.tailwindRefSpeed.flag]} />{/if}
        {:else}
          <p>{S.noRunways}</p>
        {/if}
      {/if}
    </details>
  {/if}

  <!-- Fuel and endurance -->
  {#if t && perf && app.variant}
    <details class="card">
      <summary><h2>{S.fuelDetail}</h2></summary>
      <p class="small">{S.cruiseTableUsed(app.variant.cruiseRef)}</p>
      <div class="grid2">
        <div class="field">
          <label for="cr-alt">{S.cruiseAlt}</label>
          <select id="cr-alt" value={cruiseAlt} onchange={(e) => (app.saved.last.cruiseAltFt = Number((e.currentTarget as HTMLSelectElement).value))}>
            {#each alts as a}<option value={a}>{F.ft(a)}</option>{/each}
          </select>
        </div>
        <div class="field">
          <label for="cr-rpm">{S.cruisePower}</label>
          <select id="cr-rpm" value={row?.rpm} onchange={(e) => (app.saved.last.cruiseRpm = Number((e.currentTarget as HTMLSelectElement).value))}>
            {#each rows as r}<option value={r.rpm}>{S.cruiseRow(r.rpm, r.percentPower, `${F.num(r.fuelFlowUsgPerHr, 1)} ${S.unit.gph}`)}</option>{/each}
          </select>
        </div>
        <NumField id="cr-res" label={S.reserve} unit={S.unit.min} dp={0} value={last.reserveMin} onchange={(v) => (app.saved.last.reserveMin = v ?? 45)} />
        <NumField
          id="cr-allow"
          label={S.allowance}
          unit={S.unit[u.fuel]}
          value={last.allowanceUsg === null ? null : usgTo(last.allowanceUsg, u.fuel)}
          placeholder={tableAllowance !== null ? F.num(usgTo(tableAllowance, u.fuel), 1) : ''}
          hint={tableAllowance !== null ? S.allowanceHint(fm.f(tableAllowance), app.variant.climbRef) : S.allowanceNoTable}
          invalid={tableAllowance === null && last.allowanceUsg === null}
          onchange={(v) => (app.saved.last.allowanceUsg = v === null ? null : toUsg(v, u.fuel))}
        />
        <NumField
          id="cr-burn"
          label={S.planningBurn}
          unit={flowUnit}
          value={app.planningBurn === null ? null : usgTo(app.planningBurn, u.fuel)}
          hint={S.planningBurnHint}
          invalid={app.planningBurn !== null && app.planningBurn <= 0}
          onchange={(v) => app.setPlanningBurn(v === null ? null : toUsg(v, u.fuel))}
        />
      </div>
      {#if end && row}
        <dl class="kv">
          <dt>{S.fuelFlow}</dt>
          <dd class="num">{F.num(usgTo(end.fuelFlowUsgPerHr, u.fuel), flowDp)} {flowUnit}</dd>
          <dt>{S.cruiseFuel}</dt>
          <dd class="num">{fm.f(Math.max(0, end.cruiseFuelUsg), 'down')}</dd>
          <dt>{S.reserve}</dt>
          <dd class="num">{last.reserveMin} {S.unit.min} · {fm.f(end.reserveUsg, 'up')}</dd>
          <dt>{S.toDry}</dt>
          <dd class="num">{F.hmm(end.toDryMin)}</dd>
          <dt>{S.toReserve}</dt>
          <dd class="num"><strong>{F.hmm(end.toReserveMin)}</strong></dd>
        </dl>
        {#if flowNote}<p class="small">{flowNote}</p>{/if}
      {:else}
        <p>{row ? S.enterAllowance : S.noCruiseRow}</p>
      {/if}
      <ul class="small">{#each app.variant.notes as n}<li>{n}</li>{/each}</ul>
    </details>
  {/if}

  <!-- Aircraft settings -->
  {#if perf && perf.variants.length > 1}
    <details class="card">
      <summary><h2>{S.aircraftSettings}</h2></summary>
      <div class="field">
        <label for="set-var">{S.variant}</label>
        <select
          id="set-var"
          value={app.variant?.id}
          onchange={(e) => (app.saved.variants = { ...app.saved.variants, [app.aircraft.id]: (e.currentTarget as HTMLSelectElement).value })}
        >
          {#each perf.variants as v}<option value={v.id}>{v.label}</option>{/each}
        </select>
      </div>
      <Flags flags={app.aircraft.flags} only={['unverified']} />
    </details>
  {/if}

  <!-- Manage -->
  <details class="card">
    <summary><h2>{S.manage}</h2></summary>
    <Manage />
  </details>

  <!-- Settings -->
  <details class="card">
    <summary><h2>{S.settings}</h2></summary>
    <div class="settings">
      <div class="seg" role="group" aria-label={S.weightUnit}>
        <span class="seglabel">{S.weightUnit}</span>
        <button type="button" aria-pressed={u.weight === 'kg'} onclick={() => (app.saved.units.weight = 'kg')}>{S.unit.kg}</button>
        <button type="button" aria-pressed={u.weight === 'lb'} onclick={() => (app.saved.units.weight = 'lb')}>{S.unit.lb}</button>
      </div>
      <div class="seg" role="group" aria-label={S.fuelUnit}>
        <span class="seglabel">{S.fuelUnit}</span>
        <button type="button" aria-pressed={u.fuel === 'usg'} onclick={() => (app.saved.units.fuel = 'usg')}>{S.unit.usg}</button>
        <button type="button" aria-pressed={u.fuel === 'l'} onclick={() => (app.saved.units.fuel = 'l')}>{S.unit.l}</button>
      </div>
      <div class="seg" role="group" aria-label={S.distanceUnit}>
        <span class="seglabel">{S.distanceUnit}</span>
        <button type="button" aria-pressed={u.distance === 'm'} onclick={() => (app.saved.units.distance = 'm')}>{S.unit.m}</button>
        <button type="button" aria-pressed={u.distance === 'ft'} onclick={() => (app.saved.units.distance = 'ft')}>{S.unit.ft}</button>
      </div>
      <div class="seg" role="group" aria-label={S.theme}>
        <span class="seglabel">{S.theme}</span>
        <button type="button" aria-pressed={app.saved.theme === 'system'} onclick={() => (app.saved.theme = 'system')}>{S.themeSystem}</button>
        <button type="button" aria-pressed={app.saved.theme === 'dark'} onclick={() => (app.saved.theme = 'dark')}>{S.themeDark}</button>
        <button type="button" aria-pressed={app.saved.theme === 'light'} onclick={() => (app.saved.theme = 'light')}>{S.themeLight}</button>
      </div>
    </div>
  </details>

  <!-- About -->
  <details class="card">
    <summary><h2>{S.about}</h2></summary>
    {#each S.aboutBody as p}<p>{p}</p>{/each}
    <h3>{S.aboutSources}</h3>
    <Sources sources={[...S.aboutSourceList]} />
  </details>
</main>
