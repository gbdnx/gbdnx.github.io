import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import poh from '../research/aa1b-poh.json';
import { AA1B } from '../src/data/types/aa1b';
import { FR172E } from '../src/data/types/fr172e';
import { TYPES, typeById } from '../src/data/types';
import { CAA_FACTORS } from '../src/data/caa';
import { PRESET_AIRCRAFT, PRESET_AIRFIELDS } from '../src/data/presets';
import { computeWb, maxFuel } from '../src/lib/wb';
import { isReady } from '../src/lib/model';

const perf = AA1B.perf!;

describe('AA-1B type data matches the POH', () => {
  it('limits, stations and fuel', () => {
    expect(AA1B.mgwLb).toBe(1560);
    expect(AA1B.stations.map((s) => [s.id, s.armIn, s.maxLb])).toEqual([
      ['seat1', 92.5, undefined],
      ['seat2', 92.5, undefined],
      ['baggage', 120, 100],
    ]);
    expect(AA1B.fuel).toMatchObject({ armIn: 84.5, usableUsg: 22, lbPerUsg: 6 });
  });
  it('CG envelope from the TCDS, closed at 1100 lb', () => {
    expect(AA1B.envelope.vertices).toEqual([
      [1100, 75],
      [1300, 75],
      [1560, 78.25],
      [1560, 80],
      [1100, 80],
    ]);
  });
  it('take-off tables (POH 5-2 Figure 8), both propellers', () => {
    const c = perf.variants.find((v) => v.id === 'climb')!.takeoff;
    expect(c.paFt).toEqual([0, 2000, 4000, 6000]);
    expect(c.headwindKt).toEqual([0, 10, 20]);
    expect(c.weightLb).toBe(1560);
    expect(c.totalFt).toEqual([
      [1550, 1810, 2179, 2655],
      [1185, 1399, 1698, 2093],
      [858, 1032, 1266, 1586],
    ]);
    const t = perf.variants.find((v) => v.id === 'cruise')!.takeoff;
    expect(t.totalFt).toEqual([
      [1590, 1850, 2220, 2695],
      [1215, 1430, 1730, 2125],
      [880, 1055, 1290, 1610],
    ]);
  });
  it('every type: distances fall with headwind and rise with altitude (needed for the conservative clamps)', () => {
    for (const t of TYPES.filter(isReady)) {
      if (!t.perf) continue;
      for (const v of t.perf.variants) {
        const g = v.takeoff.totalFt;
        for (let h = 0; h < g.length; h++) for (let p = 1; p < g[h].length; p++) expect(g[h][p], t.id).toBeGreaterThan(g[h][p - 1]);
        for (let h = 1; h < g.length; h++) for (let p = 0; p < g[h].length; p++) expect(g[h][p], t.id).toBeLessThan(g[h - 1][p]);
        expect(v.takeoff.headwindKt[0], t.id).toBe(0);
      }
      const l = t.perf.landing?.totalFt ?? [];
      for (let p = 1; p < l.length; p++) expect(l[p], t.id).toBeGreaterThan(l[p - 1]);
    }
  });
  it('landing table (POH 5-6 Figure 12)', () => {
    expect(perf.landing!).toMatchObject({ weightLb: 1560, paFt: [0, 2000, 4000, 6000], totalFt: [1100, 1155, 1210, 1265] });
  });
  it('POH corrections as printed', () => {
    expect(perf.corrections.takeoffTemp!.pctByPaFt).toEqual([[0, 8], [6000, 14]]);
    expect(perf.corrections.takeoffTemp!.perDegF).toBe(20);
    expect(perf.corrections.takeoffTemp!.text).toContain('8% at sea level to 14% at 6000 feet for each 20');
    expect(perf.corrections.landingHeadwind).toMatchObject({ pct: 10, perKt: 5 });
    expect(perf.corrections.landingHeadwind!.text).toContain('10% for each 5 knots');
  });
  it('cruise tables (POH 5-4, 5-5) row counts and sample rows', () => {
    const c = perf.variants.find((v) => v.id === 'climb')!;
    const t = perf.variants.find((v) => v.id === 'cruise')!;
    expect(c.cruise).toHaveLength(24);
    expect(t.cruise).toHaveLength(24);
    expect(c.cruise.find((r) => r.altitudeFt === 2500 && r.rpm === 2600)!.fuelFlowUsgPerHr).toBe(6.5);
    expect(t.cruise.find((r) => r.altitudeFt === 10500 && r.rpm === 2400)!.fuelFlowUsgPerHr).toBe(5.0);
  });
  it('crosswind: 18 mph from the TCDS (the POH gives none), no lower figure', () => {
    expect(perf.demonstratedCrosswind!.kt).toBeCloseTo(15.64, 2);
    expect(perf.demonstratedCrosswind!.flag!.level).toBe('info');
    expect(perf.demonstratedCrosswind!.lowerKt).toBeUndefined();
  });
  it('cites only the 1979 reissue, every flag is info, and no other AA-1 model is mentioned', () => {
    expect(AA1B.sources[0].text).toContain('AA1B-137-3 reissue (Jan 1979)');
    expect(AA1B.sources[0].url).toBe('https://yankee-aviation.com/docs/AA1B%20POH%20w:DMA%20AUX%20Fuel.pdf');
    const flags = [...AA1B.flags, perf.tailwindRefSpeed.flag!, perf.demonstratedCrosswind!.flag!];
    for (const f of flags) expect(f.level).toBe('info');
    const text = JSON.stringify(AA1B);
    expect(text).not.toMatch(/1975|AA-1A|AA-1C|AA-1\/|UNVERIFIED/);
  });
});

describe('CAA factors match the research file', () => {
  const ss09 = poh.uk_caa_performance_factors.SS09_tables;
  const row = (rows: (string | number | null)[][], label: string) => rows.find((r) => String(r[0]).startsWith(label))!;
  it('surface and general factors (SS09 p15)', () => {
    expect([CAA_FACTORS.dryGrass.takeoff, CAA_FACTORS.dryGrass.landing]).toEqual(row(ss09.safety_factors, 'Dry grass').slice(1));
    expect([CAA_FACTORS.wetGrass.takeoff, CAA_FACTORS.wetGrass.landing]).toEqual(row(ss09.safety_factors, 'Wet grass').slice(1));
    expect([CAA_FACTORS.wetPaved.takeoff, CAA_FACTORS.wetPaved.landing]).toEqual(row(ss09.safety_factors, 'Wet paved').slice(1));
    expect([CAA_FACTORS.softGround.takeoff, CAA_FACTORS.softGround.landing]).toEqual(row(ss09.safety_factors, 'Soft ground').slice(1));
    expect([CAA_FACTORS.safety.takeoff, CAA_FACTORS.safety.landing]).toEqual(row(ss09.safety_factors, 'General').slice(1));
  });
  it('performance changes (SS09 p13)', () => {
    expect([CAA_FACTORS.temperature.takeoff, CAA_FACTORS.temperature.landing]).toEqual(row(ss09.performance_changes, '10 deg C').slice(1));
    expect([CAA_FACTORS.tailwind.takeoff, CAA_FACTORS.tailwind.landing]).toEqual(row(ss09.performance_changes, 'Tailwind').slice(1));
    expect(row(ss09.performance_changes, '2% slope (uphill)')[1]).toBe(CAA_FACTORS.slope.takeoff);
    expect(row(ss09.performance_changes, '2% slope (downhill)')[2]).toBe(CAA_FACTORS.slope.landing);
  });
});

describe('FR172E type (W&B only)', () => {
  it('limits from TCDS A18EU', () => {
    expect(FR172E.mgwLb).toBe(2500);
    expect(FR172E.perf).toBeNull();
    expect(FR172E.stations.map((s) => [s.id, s.armIn, s.maxLb])).toEqual([
      ['seat1', 36, undefined],
      ['seat2', 36, undefined],
      ['rear', 70, undefined],
      ['baggage', 95, 120],
    ]);
    expect(FR172E.fuel).toMatchObject({ armIn: 48, usableUsg: 46, lbPerUsg: 6 });
    expect(FR172E.envelope.vertices).toEqual([[1950, 35], [2500, 40.5], [2500, 47.3], [1950, 47.3]]);
  });
  const ac = { id: 'x', registration: 'G-TEST', typeId: 'fr172e', basicWeightLb: 1450, basicArmIn: 38, basicMomentLbIn: null, source: [], flags: [], notes: [] };
  it('below 1950 lb is "below chart", never a pass', () => {
    const r = computeWb(FR172E, ac, { stations: { seat1: 170 }, fuelUsg: 20 });
    if (r.status !== 'ok') throw new Error();
    expect(r.loaded.weightLb).toBe(1740);
    expect(r.belowChart).toBe(true);
    expect(r.cgLoaded).toBe(false);
    expect(r.allOk).toBe(false);
    expect(maxFuel(FR172E, ac, { seat1: 170 })).toEqual({ ok: false, reason: 'zero-fuel-below-chart' });
  });
  it('a full four-seat loading is assessed normally', () => {
    const r = computeWb(FR172E, ac, { stations: { seat1: 180, seat2: 170, rear: 300, baggage: 50 }, fuelUsg: 30 });
    if (r.status !== 'ok') throw new Error();
    expect(r.loaded.weightLb).toBe(2330);
    expect(r.belowChart).toBe(false);
    expect(r.allOk).toBe(true);
    const m = maxFuel(FR172E, ac, { seat1: 180, seat2: 170, rear: 300, baggage: 50 });
    expect(m).toEqual({ ok: true, usg: 46, limitedBy: 'capacity' });
  });
});

describe('presets', () => {
  it('every preset aircraft has a known type and a source', () => {
    for (const a of PRESET_AIRCRAFT) {
      expect(typeById(a.typeId), a.id).toBeDefined();
      expect(a.source.length, a.id).toBeGreaterThan(0);
    }
  });
  it('G-BDNX carries the schedule figures; others are flagged placeholders', () => {
    const b = PRESET_AIRCRAFT.find((a) => a.id === 'g-bdnx')!;
    expect([b.basicWeightLb, b.basicArmIn, b.basicMomentLbIn]).toEqual([1097.8, 73.54, 80730]);
    for (const a of PRESET_AIRCRAFT.filter((x) => x.id !== 'g-bdnx')) {
      expect(a.flags.some((f) => f.level === 'placeholder')).toBe(true);
    }
    // The C150s start from their manual's example aircraft (1038 lb + 11 lb oil); the FR172E has none.
    const basic = (id: string) => PRESET_AIRCRAFT.find((a) => a.id === id)!;
    expect([basic('g-atrm').basicWeightLb, basic('g-atrm').basicArmIn]).toEqual([1049, 32.37]);
    expect([basic('g-awuj').basicWeightLb, basic('g-awuj').basicArmIn]).toEqual([1049, 32.37]);
    expect([basic('g-aszu').basicWeightLb, basic('g-aszu').basicArmIn]).toEqual([1049, 32.37]);
    expect([basic('g-awcn').basicWeightLb, basic('g-awcn').basicMomentLbIn]).toEqual([1462, 53700]);
  });
  it('each Cessna gets its own model', () => {
    const ty = (id: string) => PRESET_AIRCRAFT.find((a) => a.id === id)!.typeId;
    expect([ty('g-awcn'), ty('g-aszu'), ty('g-atrm'), ty('g-awuj')]).toEqual(['fr172e', 'c150e', 'f150f', 'f150h']);
    for (const id of ['fr172e', 'c150e', 'f150f', 'f150h']) expect(isReady(typeById(id))).toBe(true);
  });
  it('every airfield and runway has a source; untrusted distances are null', () => {
    for (const af of PRESET_AIRFIELDS) {
      expect(af.source.length, af.id).toBeGreaterThan(0);
      for (const r of af.runways) {
        expect(r.source.length, `${af.id} ${r.id}`).toBeGreaterThan(0);
        if (!r.ddTrusted) {
          expect(r.toraM, `${af.id} ${r.id}`).toBeNull();
          expect(r.ldaM, `${af.id} ${r.id}`).toBeNull();
        }
      }
    }
  });
  it('Eshott: EGNT with the caveat, 01/19 and 07/25 each paved and grass, full length (Pooleys and the operator)', () => {
    const e = PRESET_AIRFIELDS.find((a) => a.id === 'eshott')!;
    expect(e.metar).toMatchObject({ icao: 'EGNT', onSite: false });
    expect(e.elevationFt).toBe(197);
    expect(e.runways.map((r) => [r.id, r.designator, r.surface, r.headingDeg, r.toraM, r.ldaM, r.ddTrusted])).toEqual([
      ['01', '01', 'paved', 8.7, 610, 610, true],
      ['19', '19', 'paved', 188.7, 610, 610, true],
      ['07', '07', 'paved', 70.8, 500, 500, true],
      ['25', '25', 'paved', 250.8, 500, 500, true],
      ['01G', '01G', 'grass', 10, 550, 550, true],
      ['19G', '19G', 'grass', 190, 550, 550, true],
      ['07G', '07G', 'grass', 70, 400, 400, true],
      ['25G', '25G', 'grass', 250, 400, 400, true],
    ]);
    for (const r of e.runways) expect(r.slopePct).toBeNull();
    // Lengths: the Pooleys plate everywhere, the operator page too except grass 07/25.
    for (const r of e.runways) {
      expect(r.source.some((s) => s.url?.includes('pooleys.com')), r.id).toBe(true);
      expect(r.source.some((s) => s.url?.includes('eshottairfield.com')), r.id).toBe(!['07G', '25G'].includes(r.id));
      expect(r.source.some((s) => /SkyDemon/.test(s.text)), r.id).toBe(false);
    }
    // Tarmac: true bearings from the OpenStreetMap trace, +/-1. Grass: from the designator, +/-6.
    for (const r of e.runways) {
      const osm = r.surface === 'paved';
      expect(r.headingUncertaintyDeg, r.id).toBe(osm ? 1 : 6);
      expect(r.source.some((s) => s.url === 'https://www.openstreetmap.org/'), r.id).toBe(osm);
      expect(r.headingNote, r.id).toMatch(osm ? /OpenStreetMap/ : /designator/);
    }
  });
  it('Carlisle and Kirkbride ask for distances; Sherburn 06/24 uses the lower published pair', () => {
    for (const id of ['carlisle', 'kirkbride']) {
      for (const r of PRESET_AIRFIELDS.find((a) => a.id === id)!.runways) expect(r.ddTrusted).toBe(false);
    }
    const s = PRESET_AIRFIELDS.find((a) => a.id === 'sherburn')!;
    for (const id of ['06', '24']) expect(s.runways.find((r) => r.id === id)).toMatchObject({ toraM: 696, ldaM: 676 });
  });
  it('METAR stations are 4-letter ICAO ids', () => {
    for (const af of PRESET_AIRFIELDS) expect(af.metar?.icao).toMatch(/^[A-Z]{4}$/);
  });
});

describe('nothing type-specific in the calculation code', () => {
  it('src/lib has no AA-1B constants', () => {
    const dir = fileURLToPath(new URL('../src/lib', import.meta.url));
    for (const f of readdirSync(dir).filter((x: string) => x.endsWith('.ts') && x !== 'strings.ts')) {
      const src = readFileSync(join(dir, f), 'utf8');
      for (const bad of ['1560', '84.5', '92.5', '120.0', 'aa1b', 'AA-1B', 'AA1B', 'Grumman', '22 ']) {
        expect(src.includes(bad), `${f} contains ${bad}`).toBe(false);
      }
    }
  });
  it('every ready type is complete', () => {
    for (const t of TYPES.filter(isReady)) {
      expect(t.envelope.vertices.length).toBeGreaterThanOrEqual(3);
      expect(t.stations.length).toBeGreaterThan(0);
      if (t.perf) {
        expect(t.perf.variants.some((v) => v.id === t.perf!.defaultVariantId)).toBe(true);
      }
    }
  });
});
