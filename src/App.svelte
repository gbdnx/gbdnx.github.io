<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from './lib/app.svelte';
  import { S } from './lib/strings';
  import * as F from './lib/format';
  import { computeWb, maxFuel, utilityCheck } from './lib/wb';
  import { takeoffDistance, landingDistance, judge, type FactorId, type PerfInput, type PerfResult } from './lib/performance';
  import { windComponents, GUST_MODES, SECTOR_MODES, type GustMode, type SectorMode, type WindBasis } from './lib/wind';
  import { pressureAltitudeFt, isaDeviationC, densityAltitudeFt } from './lib/atmosphere';
  import { endurance, cruiseAltitudes, cruiseRowsAt, climbAllowanceUsg } from './lib/endurance';
  import { ageMinutes } from './lib/metar';
  import { lbTo, toLb, usgTo, toUsg, mTo, toM, type Units, type FuelUnit } from './lib/units';
  import type { Flag } from './lib/model';
  import { TABS, type TabId } from './lib/storage';
  import { tick } from 'svelte';
  import NumField from './components/NumField.svelte';
  import Flags from './components/Flags.svelte';
  import Sources from './components/Sources.svelte';
  import EnvelopeChart from './components/EnvelopeChart.svelte';
  import FactorTable from './components/FactorTable.svelte';
  import ObstacleCheck from './components/ObstacleCheck.svelte';
  import { climbOutCheck, approachCheck, type ClimbOutCheck, type ApproachCheck } from './lib/obstacle';
  import Manage from './components/Manage.svelte';
  import Setup from './components/Setup.svelte';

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
  const eff = $derived(app.eff);
  const toraM = $derived(eff?.toraM ?? null);
  const ldaM = $derived(eff?.ldaM ?? null);

  const windInput = $derived(app.windInput);

  const perfInput = $derived.by<Omit<PerfInput, 'disabled'> | null>(() => {
    if (!eff || !wbr) return null;
    return {
      elevationFt: app.elevationFt,
      qnhHpa: app.weather.qnh,
      oatC: app.weather.oat,
      wind: windInput,
      runway: {
        headingDeg: eff.headingDeg,
        headingUncertaintyDeg: eff.headingUncertaintyDeg,
        surface: eff.surface,
        slopePct: eff.slopePct,
        slopeSignKnown: eff.slopeSignKnown,
      },
      wet: last.wet,
      soft: last.soft,
      grassOver20cm: last.grassLong,
      weightLb: wbr.loaded.weightLb,
      windMethod: app.saved.windMethod,
    };
  });

  const toRes = $derived<PerfResult | null>(
    perf && app.variant && perfInput ? takeoffDistance(perf, app.variant, { ...perfInput, disabled: new Set(app.disabledTo) }) : null,
  );
  const ldRes = $derived<PerfResult | null>(
    perf && perfInput && perf.landing ? landingDistance(perf, { ...perfInput, disabled: new Set(app.disabledLdg) }) : null,
  );

  // Obstacles beyond the runway end and before the threshold, as the pilot entered them.
  const depObs = $derived(rw?.departureObstacle ?? null);
  const appObs = $derived(rw?.approachObstacle ?? null);
  const climbOut = $derived<ClimbOutCheck | null>(
    depObs && wbr ? climbOutCheck(app.variant?.climbRate ?? null, toRes, toraM, depObs, wbr.loaded.weightLb) : null,
  );
  const approach = $derived<ApproachCheck | null>(appObs ? approachCheck(perf?.landing ?? null, ldRes, ldaM, appObs) : null);

  function toggle(list: 'disabledTo' | 'disabledLdg', id: FactorId, on: boolean) {
    const cur = new Set(app[list]);
    if (on) cur.delete(id);
    else cur.add(id);
    app[list] = [...cur];
  }

  const wind = $derived(windInput && eff ? windComponents(windInput, eff.headingDeg, eff.headingUncertaintyDeg, app.saved.windMethod) : null);
  const WIND_MODES = ['steady', 'varying', 'vrb'] as const;
  /** The speed and angle behind a crosswind or tailwind figure. */
  const working = (b: WindBasis) => S.windWorking(S.windSpeedUsed[b.speed](F.kt1(b.speedKt)), b.angleDeg === null ? null : `${F.num(b.angleDeg, 0)}°`, b.sector);
  const pa = $derived(app.elevationFt !== null && app.weather.qnh !== null ? pressureAltitudeFt(app.elevationFt, app.weather.qnh) : null);

  // ---------------------------------------------------------------- setup summaries
  const typeShort = $derived(app.type?.shortName ?? app.type?.name ?? app.aircraft.typeId);
  /** Basic arm as the schedule gives it, or from the moment. */
  const basicArm = $derived(
    app.aircraft.basicArmIn ??
      (app.aircraft.basicMomentLbIn !== null && app.aircraft.basicWeightLb ? app.aircraft.basicMomentLbIn / app.aircraft.basicWeightLb : null),
  );
  const acSummary = $derived.by(() => {
    const a = app.aircraft;
    const basic = a.basicWeightLb !== null && basicArm !== null ? S.basicAt(fm.w(a.basicWeightLb), F.arm(basicArm)) : S.noBasicWeight;
    return t ? S.summaryAircraft(a.registration, typeShort, basic, fm.w(t.mgwLb)) : `${a.registration} · ${typeShort}`;
  });
  const afSummary = $derived(
    S.summaryAirfield(
      [
        app.airfield.icao ? `${app.airfield.name} ${app.airfield.icao}` : app.airfield.name,
        app.airfield.elevationFt !== null ? F.ft(app.airfield.elevationFt) : '',
        S.runwayCount(app.airfield.runways.length),
      ].filter(Boolean),
    ),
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
    tab?: TabId;
    /** Opens the aircraft figures instead of a tab. */
    setup?: boolean;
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

  function climbOutItem(c: ClimbOutCheck): VItem {
    const base = { key: 'obs-to', label: S.vClimbOut, tab: 'perf' as TabId };
    // With no performance data at all the Take-off line already says so.
    if (c.status === 'no-climb-data') return { ...base, tone: 'none', status: S.notAssessed, detail: perf ? S.obsNoClimb : '' };
    if (c.status === 'not-assessed') return { ...base, tone: 'none', status: S.notAssessed, detail: '' };
    if (c.status === 'outside') return { ...base, tone: 'neg', status: S.noGo, detail: S.outsidePoh };
    const detail =
      c.heightFt === null || c.clearanceFt === null
        ? S.obsNot50
        : S.obsSummaryClimb(F.ft(c.heightFt, 'down'), F.ft(c.obstacle.heightFt), S.obsClearance(c.clearanceFt, (n) => F.ft(n, c.clearanceFt! >= 0 ? 'down' : 'up')));
    if (c.verdict === 'nogo') return { ...base, tone: 'neg', status: S.noGo, detail };
    if (c.verdict === 'caution') return { ...base, tone: 'warn', status: S.caution, detail };
    if (c.verdict === 'go') return { ...base, tone: 'pos', status: S.go, detail };
    return { ...base, tone: 'warn', status: S.notAssessed, detail: `${detail}. ${S.factorsOff}` };
  }

  function approachItem(c: ApproachCheck): VItem {
    const base = { key: 'obs-ld', label: S.vApproach, tab: 'perf' as TabId };
    if (c.status === 'not-assessed') return { ...base, tone: 'none', status: S.notAssessed, detail: '' };
    if (c.status === 'no-ground-run') return { ...base, tone: 'none', status: S.notAssessed, detail: S.obsNoGroundRun };
    if (c.status === 'outside') return { ...base, tone: 'neg', status: S.noGo, detail: S.outsidePoh };
    const where = c.aboveFt > 0 ? S.obsSummaryAbove(F.ft(c.aboveFt, 'up'), c.effectiveLdaM !== null ? fm.d(c.effectiveLdaM, 'down') : '') : S.obsSummaryBelow(F.ft(-c.aboveFt, 'down'));
    if (c.verdict === 'nogo') return { ...base, tone: 'neg', status: S.noGo, detail: `${where} · ${S.shortBy(fm.d(-(c.marginM ?? 0), 'up'))}` };
    // Below the path the margin is the Landing line's own: not repeated.
    if (c.verdict === 'go') return { ...base, tone: 'pos', status: S.go, detail: c.aboveFt > 0 ? `${where} · ${S.margin(fm.d(c.marginM!, 'down'))}` : where };
    if (c.factorsOff) return { ...base, tone: 'warn', status: S.notAssessed, detail: `${where}. ${S.factorsOff}` };
    return { ...base, tone: 'none', status: S.notAssessed, detail: where };
  }

  const verdict = $derived.by<VItem[]>(() => {
    const items: VItem[] = [];
    if (!t) {
      return [{ key: 'type', label: '', tone: 'none', status: S.notAssessed, detail: S.typePending(app.type?.name ?? app.aircraft.typeId) }];
    }
    if (!wbr) {
      const detail =
        wb?.status === 'incomplete' && wb.reason === 'station-arm-unknown'
          ? S.stationArmUnknown(wb.stationIds.map((id) => t.stations.find((s) => s.id === id)?.label ?? id))
          : wb?.status === 'incomplete' && wb.reason === 'basic-mismatch'
            ? S.basicMismatch
            : S.basicUnknown;
      return [{ key: 'basic', label: S.vWeight, tone: 'none', status: S.notAssessed, detail, setup: true }];
    }
    // Nothing entered yet: no verdict rather than a misleading pass on an empty aircraft.
    const anyLoad = t.stations.some((s) => (last.loads[s.id] ?? null) !== null) || last.fuelUsg !== null;
    if (!anyLoad) return [{ key: 'empty', label: '', tone: 'none', status: S.notAssessed, detail: S.enterLoad, tab: 'wb' }];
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
    for (const it of items) it.tab = 'wb';
    const uc = utilityCheck(t, wbr);
    if (uc?.status === 'ok') items.push({ key: 'util', label: S.vUtility, tone: 'pos', status: S.ok, detail: '', tab: 'wb' });
    else if (uc?.status === 'below-chart') items.push({ key: 'util', label: S.vUtility, tone: 'warn', status: S.notAssessed, detail: S.belowChart, tab: 'wb' });
    else if (uc?.status === 'fail') {
      const why = [
        uc.occupied.length ? S.mustBeEmpty(uc.occupied.map((id) => S.utilityStation[id] ?? t.stations.find((s) => s.id === id)?.label ?? id)) : '',
        uc.overLb !== null ? S.utilityOver(fm.w(uc.overLb)) : '',
        uc.cgOut ? S.utilityCgOut : '',
      ].filter(Boolean);
      items.push({ key: 'util', label: S.vUtility, tone: 'warn', status: S.outOfLimits, detail: why.join(' '), tab: 'wb' });
    }
    const toItem = perfItem('to', S.vTakeoff, toRes, toraM, S.tora);
    const ldItem = perfItem('ld', S.vLanding, ldRes, ldaM, S.lda, !perf || !!perf.landing);
    // The same reason twice reads as noise: Landing then shows its status alone.
    if (ldItem.detail === toItem.detail) ldItem.detail = '';
    toItem.tab = ldItem.tab = 'perf';
    items.push(toItem);
    if (climbOut) items.push(climbOutItem(climbOut));
    items.push(ldItem);
    if (approach) items.push(approachItem(approach));
    if (perf && !perf.demonstratedCrosswind && wind) {
      items.push({ key: 'xw', label: S.vCrosswind, tone: 'none', status: F.kt1(wind.crosswindKt), detail: S.crosswindNotPublished, tab: 'perf' });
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
        tab: 'perf',
      });
    }
    if (perf && !end) {
      items.push({ key: 'end', label: S.vEndurance, tone: 'none', status: S.notAssessed, detail: row ? S.enterAllowance : S.noCruiseRow, tab: 'fuel' });
    }
    if (perf && end) {
      items.push({
        key: 'end',
        label: S.vEndurance,
        tone: end.toReserveMin < 0 ? 'neg' : 'pos',
        status: end.toReserveMin < 0 ? S.belowReserveShort : S.ok,
        detail: S.enduranceTo(F.hmm(end.toReserveMin), F.hmm(end.toDryMin)),
        tab: 'fuel',
      });
    }
    return items;
  });

  // ---------------------------------------------------------------- notes for the Sources section
  const dedupe = (fs: Flag[]) => fs.filter((f, i) => fs.findIndex((g) => g.text === f.text) === i);
  const typeNotes = $derived<Flag[]>(
    dedupe([
      ...(app.type?.flags ?? []),
      ...(perf?.tailwindRefSpeed.flag ? [perf.tailwindRefSpeed.flag] : []),
      ...(perf?.demonstratedCrosswind?.flag ? [perf.demonstratedCrosswind.flag] : []),
    ]),
  );

  // ---------------------------------------------------------------- METAR, theme, persistence, layout
  const metarAge = $derived(app.metar.status === 'ok' ? ageMinutes(app.metar.metar.observedMs, app.now) : null);
  const metarTime = $derived(app.metar.status === 'ok' ? new Date(app.metar.metar.observedMs).toISOString().slice(11, 16) : '');

  onMount(() => {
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
    // The browser bar follows the chosen theme: each theme-color tag keeps its media query but takes the
    // forced theme's page colour while a theme is forced.
    for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      const own = m.media.includes('light') ? 'light' : 'dark';
      m.content = (th === 'system' ? own : th) === 'light' ? '#E8ECF1' : '#0A0F1F';
    }
  });

  /** A new setup request (or stage) starts the wizard afresh. */
  const setupKey = $derived.by(() => {
    const st = app.stage;
    if (st.kind === 'calc') return 'calc';
    const r = st.request;
    const itemId = r?.item?.id ?? '';
    return `${st.kind}:${r?.step ?? ''}:${itemId}`;
  });

  // ---------------------------------------------------------------- tabs
  const tabLabel: Record<TabId, string> = { wb: S.tabWb, perf: S.tabPerf, fuel: S.tabFuel, manage: S.tabManage };
  const tab = $derived<TabId>(app.saved.tab);
  const tabEls: Partial<Record<TabId, HTMLButtonElement>> = {};

  function selectTab(id: TabId, focusTab = false) {
    app.saved.tab = id;
    if (focusTab) tabEls[id]?.focus();
  }

  function tabKey(e: KeyboardEvent) {
    const i = TABS.indexOf(tab);
    const next =
      e.key === 'ArrowRight' ? TABS[(i + 1) % TABS.length]
      : e.key === 'ArrowLeft' ? TABS[(i - 1 + TABS.length) % TABS.length]
      : e.key === 'Home' ? TABS[0]
      : e.key === 'End' ? TABS[TABS.length - 1]
      : null;
    if (!next) return;
    e.preventDefault();
    selectTab(next, true);
  }

  /** From the verdict: show the tab and move focus to it (or to a field in it). */
  async function goTo(id: TabId, fieldId?: string) {
    app.saved.tab = id;
    await tick();
    const target = (fieldId && document.getElementById(fieldId)) || document.getElementById(`panel-${id}`);
    target?.focus({ preventScroll: true });
    document.getElementById('tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function setFuelUnit(f: FuelUnit) {
    app.saved.units.fuel = f;
  }
</script>

{#snippet fuelUnitToggle()}
  <div class="seg" role="group" aria-label={S.fuelUnit}>
    <button type="button" aria-pressed={u.fuel === 'usg'} onclick={() => setFuelUnit('usg')}>{S.unit.usg}</button>
    <button type="button" aria-pressed={u.fuel === 'l'} onclick={() => setFuelUnit('l')}>{S.unit.l}</button>
  </div>
{/snippet}

{#snippet weightUnitToggle()}
  <div class="seg" role="group" aria-label={S.weightUnit}>
    <button type="button" aria-pressed={u.weight === 'kg'} onclick={() => (app.saved.units.weight = 'kg')}>{S.unit.kg}</button>
    <button type="button" aria-pressed={u.weight === 'lb'} onclick={() => (app.saved.units.weight = 'lb')}>{S.unit.lb}</button>
  </div>
{/snippet}

{#snippet fuelField(id: string)}
  {#if t}
    <div class="fuelrow">
      <NumField
        {id}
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
  {/if}
{/snippet}

<header class="top">
  <div class="title">
    <h1>{S.appTitle}</h1>
    <img src="/g-bdnx.jpg" width="360" height="128" alt={S.photoAlt} />
  </div>
  {#if !app.saveOk}<p class="badge neg block" role="alert">{S.saveFailed}</p>{/if}
</header>

<main class="layout">
  {#if app.stage.kind !== 'calc'}
    {#key setupKey}
      <Setup kind={app.stage.kind} firstRun={app.stage.firstRun} request={app.stage.request} />
    {/key}
  {:else}
  <div class="summary">
    <!-- The confirmed setup and the runway for this flight -->
    <section class="card pick" aria-label="{S.aircraft}, {S.airfield}, {S.runway}">
      <div class="sumrow">
        <div>
          <span class="sumlabel">{S.aircraft}</span>
          <span class="sumtext">{acSummary}</span>
          {#if app.variant && perf && perf.variants.length > 1}<span class="muted small">{app.variant.label}</span>{/if}
        </div>
        <button type="button" id="chg-ac" aria-label={S.changeAircraft} onclick={() => app.openSetup({ kind: 'aircraft', step: 'choose' })}>{S.change}</button>
      </div>
      <div class="sumrow">
        <div>
          <span class="sumlabel">{S.airfield}</span>
          <span class="sumtext">{afSummary}</span>
        </div>
        <button type="button" id="chg-af" aria-label={S.changeAirfield} onclick={() => app.openSetup({ kind: 'airfield', step: 'choose' })}>{S.change}</button>
      </div>
      <div class="field">
        <label for="sel-rw">{S.runway}</label>
        <select
          id="sel-rw"
          value={rw?.id ?? ''}
          disabled={!app.airfield.runways.length}
          aria-describedby={app.runwayByWind ? 'sel-rw-hint' : undefined}
          onchange={(e) => app.pickRunway((e.currentTarget as HTMLSelectElement).value)}
        >
          {#each app.airfield.runways as r (r.id)}<option value={r.id}>{r.designator} {r.surface === 'grass' ? `(${S.grass.toLowerCase()})` : ''}</option>{/each}
        </select>
        {#if app.runwayByWind}<div class="hint" id="sel-rw-hint">{S.runwayByWind}</div>{/if}
      </div>
      {#if app.type?.status === 'pending'}
        <p class="small">{S.typePending(app.type.name)}</p>
      {/if}
    </section>

    <!-- Verdict -->
    <section class="card verdict" aria-labelledby="h-verdict" aria-live="polite">
      <h2 id="h-verdict">{S.verdict}</h2>
      <ul class="vlist">
        {#each verdict as v (v.key)}
          <li>
            {#if v.tab || v.setup}
              <button type="button" class="v {v.tone}" onclick={() => (v.setup ? app.openSetup({ kind: 'aircraft', step: 'form' }) : goTo(v.tab!))}>
                {#if v.label}<span class="vlabel">{v.label}</span>{/if}
                <span class="vstatus num">{v.status}</span>
                {#if v.detail}<span class="vdetail">{v.detail}</span>{/if}
              </button>
            {:else}
              <div class="v {v.tone}">
                {#if v.label}<span class="vlabel">{v.label}</span>{/if}
                <span class="vstatus num">{v.status}</span>
                {#if v.detail}<span class="vdetail">{v.detail}</span>{/if}
              </div>
            {/if}
          </li>
        {/each}
      </ul>
      {#if perf && (toRes?.status === 'need-input' || ldRes?.status === 'need-input')}
        <button type="button" onclick={() => goTo('perf', 'w-qnh')}>{S.weather}</button>
      {/if}
    </section>
  </div>

  <!-- Tabs -->
  <div class="tabs" id="tabs" role="tablist" aria-label={S.tabsLabel}>
    {#each TABS as id (id)}
      <button
        type="button"
        role="tab"
        id="tab-{id}"
        aria-selected={tab === id}
        aria-controls="panel-{id}"
        tabindex={tab === id ? 0 : -1}
        bind:this={tabEls[id]}
        onclick={() => selectTab(id)}
        onkeydown={tabKey}>{tabLabel[id]}</button
      >
    {/each}
  </div>

  <!-- Weight and balance -->
  <div class="card panel" role="tabpanel" id="panel-wb" aria-labelledby="tab-wb" tabindex="-1" hidden={tab !== 'wb'}>
    <div class="head">
      <h2>{S.load}</h2>
      {@render weightUnitToggle()}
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
        {@render fuelField('ld-fuel')}
      </div>
      {#if wbr}
        <EnvelopeChart
          vertices={t.envelope.vertices}
          loaded={wbr.loaded}
          zeroFuel={wbr.zeroFuel}
          loadedOk={wbr.cgLoaded && wbr.mgw.ok}
          zeroFuelOk={wbr.cgZeroFuel}
          envelopeLabel={t.utility ? S.legendNormal : ''}
          utility={t.utility?.envelope.vertices ?? null}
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
      {/if}
    {:else}
      <p class="muted">{S.typePending(app.type?.name ?? app.aircraft.typeId)}</p>
    {/if}
  </div>

  <!-- Take-off and landing -->
  <div class="card panel" role="tabpanel" id="panel-perf" aria-labelledby="tab-perf" tabindex="-1" hidden={tab !== 'perf'}>
    {#if !t}
      <p class="muted">{S.typePending(app.type?.name ?? app.aircraft.typeId)}</p>
    {:else if !perf}
      <p>{S.noPerfForType}</p>
    {:else}
      <h2>{S.weather}</h2>
      {#if app.airfield.metar && !app.airfield.metar.onSite}
        <p class="caveat" role="note">
          {S.metarCaveat(app.airfield.metar.icao, app.airfield.metar.name, app.airfield.name, app.airfield.metar.distanceNm ? `${app.airfield.metar.distanceNm} nm` : null)}
        </p>
      {/if}
      <div class="metar" role="status">
        {#if app.metar.status === 'loading'}
          <span>{S.metarLoading}</span>
        {:else if app.metar.status === 'ok'}
          <span class="num">{S.metarObserved(app.metar.station, metarTime, S.metarAgeMin(metarAge ?? 0))}</span>
          {#if (metarAge ?? 0) > 60}<span class="badge warnfill">{S.metarOld}</span>{/if}
          <code class="raw">{app.metar.metar.raw}</code>
        {:else if app.metar.status === 'error'}
          <span>{app.metar.reason === 'no-station' ? S.noStation : S.metarError(app.metar.reason)}</span>
        {/if}
        {#if app.airfield.metar}
          <button type="button" onclick={() => app.refreshMetar()} disabled={app.metar.status === 'loading'}>{S.metarRefresh}</button>
        {/if}
      </div>
      <div class="grid3">
        <NumField id="w-qnh" label={S.qnh} unit={S.unit.hpa} value={app.weather.qnh} dp={0} onchange={(v) => app.setWeather('qnh', v)} />
        <NumField id="w-oat" label={S.oat} unit={S.unit.degC} value={app.weather.oat} dp={0} allowNegative onchange={(v) => app.setWeather('oat', v)} />
      </div>
      <div class="setrow windmode">
        <span class="seglabel" id="w-mode">{S.windMode}</span>
        <div class="seg" role="group" aria-labelledby="w-mode">
          {#each WIND_MODES as m}
            <button type="button" aria-pressed={app.weather.windMode === m} onclick={() => app.setWeather('windMode', m)}>{S.windModes[m]}</button>
          {/each}
        </div>
      </div>
      <div class="grid3">
        {#if app.weather.windMode !== 'vrb'}
          <NumField
            id="w-dir"
            label={S.windDir}
            unit={S.unit.deg}
            hint={S.windDirHint}
            value={app.weather.windDir}
            dp={0}
            onchange={(v) => app.setWeather('windDir', v === null ? null : ((v % 360) + 360) % 360)}
          />
        {/if}
        <NumField id="w-spd" label={S.windSpeed} unit={S.unit.kt} value={app.weather.windKt} dp={0} onchange={(v) => app.setWeather('windKt', v)} />
        <NumField id="w-gst" label={S.gust} unit={S.unit.kt} value={app.weather.gustKt} dp={0} onchange={(v) => app.setWeather('gustKt', v)} />
        {#if app.weather.windMode === 'varying'}
          <NumField id="w-vf" label={S.varFrom} unit={S.unit.deg} hint={S.varHint} value={app.weather.varFrom} dp={0} onchange={(v) => app.setWeather('varFrom', v)} />
          <NumField id="w-vt" label={S.varTo} unit={S.unit.deg} value={app.weather.varTo} dp={0} onchange={(v) => app.setWeather('varTo', v)} />
        {/if}
      </div>
      <div class="grid2 windmethod">
        <div class="field">
          <label for="w-gm">{S.gustMethod}</label>
          <select id="w-gm" value={app.saved.windMethod.gust} onchange={(e) => (app.saved.windMethod.gust = (e.currentTarget as HTMLSelectElement).value as GustMode)}>
            {#each GUST_MODES as m}<option value={m}>{S.gustMethods[m]}</option>{/each}
          </select>
        </div>
        <div class="field">
          <label for="w-sm">{S.sectorMethod}</label>
          <select id="w-sm" value={app.saved.windMethod.sector} onchange={(e) => (app.saved.windMethod.sector = (e.currentTarget as HTMLSelectElement).value as SectorMode)}>
            {#each SECTOR_MODES as m}<option value={m}>{S.sectorMethods[m]}</option>{/each}
          </select>
        </div>
      </div>

      {#if rw && eff}
        <div class="head sect">
          <h2>{S.runway} {rw.designator}{rw.surface === 'grass' ? ` (${S.grass.toLowerCase()})` : ''}</h2>
          <button type="button" onclick={() => app.openSetup({ kind: 'airfield', step: 'form', runwayId: rw.id })}>{S.changeRunway}</button>
        </div>
        <dl class="kv">
          <dt>{S.elevation}</dt>
          <dd class="num">{eff.elevationFt !== null ? F.ft(eff.elevationFt) : ''}</dd>
          <dt>{S.heading}</dt>
          <dd class="num">{eff.headingDeg !== null ? `${F.num(eff.headingDeg, 0)}°${eff.headingUncertaintyDeg ? ` ${S.headingBand(eff.headingUncertaintyDeg)}` : ''}` : ''}</dd>
          <dt>{S.surface}</dt>
          <dd>{eff.surface === 'grass' ? S.grass : S.paved}</dd>
          <dt>{S.tora}</dt>
          <dd class="num">{toraM !== null ? fm.d(toraM, 'down') : ''}</dd>
          <dt>{S.lda}</dt>
          <dd class="num">{ldaM !== null ? fm.d(ldaM, 'down') : ''}</dd>
          <dt>{S.slope}</dt>
          <dd class="num">{eff.slopePct === null ? S.slopeUnknownNote : !eff.slopeSignKnown ? `${F.pct(Math.abs(eff.slopePct))} · ${S.slopeDirUnknown}` : F.pct(eff.slopePct)}</dd>
        </dl>
        {#if toraM === null || ldaM === null}<p class="small">{S.ddEnter}</p>{/if}
        <Flags flags={rw.flags} />

        <dl class="kv">
          <dt>{S.pressureAlt}</dt>
          <dd class="num">{pa !== null ? F.ft(pa) : ''}</dd>
          {#if pa !== null && app.weather.oat !== null}
            <dt>{S.isaDev}</dt>
            <dd class="num">{isaDeviationC(pa, app.weather.oat) >= 0 ? '+' : ''}{F.degC(isaDeviationC(pa, app.weather.oat))}</dd>
            <dt>{S.densityAlt}</dt>
            <dd class="num">{F.ft(densityAltitudeFt(pa, app.weather.oat))}</dd>
          {/if}
          {#if wind}
            <dt>{S.headwind} / {S.tailwind.toLowerCase()}</dt>
            <dd class="num">
              {wind.tailwindKt > 0 ? `${S.tailwind} ${F.kt1(wind.tailwindKt)}` : `${S.headwind} ${F.kt1(wind.headwindKt)}`}
              {#if wind.tailwindKt > 0 && wind.tailBasis}<span class="working">{working(wind.tailBasis)}</span>{/if}
            </dd>
            <dt>{S.crosswind}</dt>
            <dd class="num">
              {F.kt1(wind.crosswindKt)}
              {#if wind.crossBasis && wind.crossBasis.side !== 'none' && wind.crosswindKt > 0}{wind.crossBasis.side === 'left' ? S.fromLeft : S.fromRight}{/if}
              {#if wind.crossBasis && wind.crosswindKt > 0}<span class="working">{working(wind.crossBasis)}</span>{/if}
            </dd>
          {/if}
        </dl>

        <h3>{S.conditions}</h3>
        <div class="checks">
          <label class="check"><input type="checkbox" bind:checked={app.saved.last.wet} /> {S.wet}</label>
          <label class="check"><input type="checkbox" bind:checked={app.saved.last.soft} /> {S.soft}</label>
          {#if eff.surface === 'grass'}
            <label class="check"><input type="checkbox" bind:checked={app.saved.last.grassLong} /> {S.grassLong}</label>
          {/if}
        </div>

        {#if toRes}
          <FactorTable phase="takeoff" result={toRes} availableM={toraM} units={u} onToggle={(id, on) => toggle('disabledTo', id, on)} />
        {/if}
        {#if depObs && climbOut}
          <ObstacleCheck kind="climb" obstacle={depObs} check={climbOut} units={u} />
        {/if}
        {#if ldRes}
          <FactorTable phase="landing" result={ldRes} availableM={ldaM} units={u} onToggle={(id, on) => toggle('disabledLdg', id, on)} quietNeedInput={toRes?.status === 'need-input' && ldRes.status === 'need-input' && toRes.missing.join() === ldRes.missing.join()} />
        {:else if !perf.landing}
          <h3>{S.landing}</h3>
          <p>{S.noLandingTable}</p>
        {/if}
        {#if appObs && approach}
          <ObstacleCheck kind="approach" obstacle={appObs} check={approach} units={u} />
        {/if}
        {#if toRes?.status === 'ok'}<p class="small muted">{S.tableWeightNote(fm.w(toRes.tableWeightLb))}</p>{/if}
      {:else}
        <p>{S.noRunways}</p>
      {/if}
    {/if}
  </div>

  <!-- Fuel -->
  <div class="card panel" role="tabpanel" id="panel-fuel" aria-labelledby="tab-fuel" tabindex="-1" hidden={tab !== 'fuel'}>
    <div class="head">
      <h2>{S.fuelDetail}</h2>
      {@render fuelUnitToggle()}
    </div>
    {#if !t}
      <p class="muted">{S.typePending(app.type?.name ?? app.aircraft.typeId)}</p>
    {:else}
      <div class="grid2">{@render fuelField('fu-fuel')}</div>
      {#if !perf || !app.variant}
        <p>{S.noPerfForType}</p>
      {:else}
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
              {#each rows as r}<option value={r.rpm}>{S.cruiseRow(r.rpm, r.percentPower, `${F.num(usgTo(r.fuelFlowUsgPerHr, u.fuel), flowDp)} ${flowUnit}`)}</option>{/each}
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
        </div>
        {#if end && row}
          <dl class="kv">
            {#if app.planningBurn !== null}
              <dt>{S.planningBurn}</dt>
              <dd class="num">{F.num(usgTo(app.planningBurn, u.fuel), flowDp)} {flowUnit}</dd>
            {/if}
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
      {/if}
    {/if}
  </div>

  <!-- Aircraft and airfields -->
  <div class="card panel" role="tabpanel" id="panel-manage" aria-labelledby="tab-manage" tabindex="-1" hidden={tab !== 'manage'}>
    <Manage />
    <h3>{S.settings}</h3>
    <div class="settings">
      <div class="setrow"><span class="seglabel">{S.weightUnit}</span>{@render weightUnitToggle()}</div>
      <div class="setrow"><span class="seglabel">{S.fuelUnit}</span>{@render fuelUnitToggle()}</div>
      <div class="setrow">
        <span class="seglabel">{S.distanceUnit}</span>
        <div class="seg" role="group" aria-label={S.distanceUnit}>
          <button type="button" aria-pressed={u.distance === 'm'} onclick={() => (app.saved.units.distance = 'm')}>{S.unit.m}</button>
          <button type="button" aria-pressed={u.distance === 'ft'} onclick={() => (app.saved.units.distance = 'ft')}>{S.unit.ft}</button>
        </div>
      </div>
      <div class="setrow">
        <span class="seglabel">{S.theme}</span>
        <div class="seg" role="group" aria-label={S.theme}>
          <button type="button" aria-pressed={app.saved.theme === 'system'} onclick={() => (app.saved.theme = 'system')}>{S.themeSystem}</button>
          <button type="button" aria-pressed={app.saved.theme === 'dark'} onclick={() => (app.saved.theme = 'dark')}>{S.themeDark}</button>
          <button type="button" aria-pressed={app.saved.theme === 'light'} onclick={() => (app.saved.theme = 'light')}>{S.themeLight}</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Sources and how it works: at the bottom, closed -->
  <details class="card foot">
    <summary><h2>{S.sources}</h2></summary>
    <h3>{app.aircraft.registration}</h3>
    {#each app.aircraft.notes as n}<p class="small">{n}</p>{/each}
    <Flags flags={app.aircraft.flags} />
    <Sources sources={app.aircraft.source} />
    {#if app.type}
      <h3>{app.type.name}</h3>
      <Flags flags={typeNotes} />
      <Sources sources={app.type.sources} />
    {/if}
    <h3>{app.airfield.name}</h3>
    {#each app.airfield.notes as n}<p class="small">{n}</p>{/each}
    <Flags flags={app.airfield.flags} />
    <Sources sources={app.airfield.source} />
    {#if rw}
      {@const rwSources = rw.source.filter((r) => !app.airfield.source.some((a) => a.text === r.text))}
      {@const obsSources = [
        rw.departureObstacle?.source ? `${S.vClimbOut}: ${rw.departureObstacle.source}` : '',
        rw.approachObstacle?.source ? `${S.vApproach}: ${rw.approachObstacle.source}` : '',
      ].filter(Boolean)}
      {#if rw.headingNote || rw.flags.length || rwSources.length || obsSources.length}
        <h3>{S.runway} {rw.designator}</h3>
        {#if rw.headingNote}<p class="small">{rw.headingNote}</p>{/if}
        {#each obsSources as o}<p class="small">{o}</p>{/each}
        <Flags flags={rw.flags} />
        <Sources sources={rwSources} />
      {/if}
    {/if}
    <h3>{S.aboutSources}</h3>
    <Sources sources={[...S.aboutSourceList]} />
    <h3>{S.photo}</h3>
    <Sources sources={[S.photoCredit]} />
  </details>

  <details class="card foot">
    <summary><h2>{S.about}</h2></summary>
    {#each S.aboutBody as p}<p>{p}</p>{/each}
  </details>
  {/if}
  <p class="disclaimer">{S.disclaimer}</p>
</main>

<style>
  .windmode {
    margin: 0.6rem 0;
  }
  .windmethod {
    margin-top: 0.8rem;
  }
  .working {
    display: block;
    font-size: 0.85rem;
    color: var(--muted);
  }
  .sumrow {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.6rem;
    padding: 0.35rem 0;
  }
  .sumrow + .sumrow {
    border-top: 1px solid var(--line);
  }
  .sumrow > div {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    min-width: 0;
  }
  .sumtext {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .sumlabel {
    font-size: 0.85rem;
    color: var(--muted);
  }
  .pick .field {
    margin-top: 0.4rem;
  }
</style>
