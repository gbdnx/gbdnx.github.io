import { describe, expect, it } from 'vitest';
import { effectiveRunway, hasChanges, setChange, type AirfieldChanges } from '../src/lib/runway';
import { PRESET_AIRFIELDS } from '../src/data/presets';
import type { Airfield, Runway } from '../src/lib/model';
import { ftToM } from '../src/lib/units';

const af = (id: string) => PRESET_AIRFIELDS.find((a) => a.id === id)!;
const rw = (a: Airfield, id: string) => a.runways.find((r) => r.id === id)!;

describe('runway parameters', () => {
  const eshott = af('eshott');
  const r07g = rw(eshott, '07G');

  it('no changes: the airfield data, nothing marked edited', () => {
    const e = effectiveRunway(eshott, r07g, undefined);
    expect(e).toMatchObject({ elevationFt: 197, headingDeg: 70, headingUncertaintyDeg: 6, surface: 'grass', slopePct: null, toraM: 400, ldaM: 400 });
    expect(Object.values(e.edited).every((v) => !v)).toBe(true);
  });

  it('every field can be changed and is marked edited', () => {
    let ch: AirfieldChanges | undefined;
    ch = setChange(eshott, r07g, ch, 'elevationFt', 210);
    ch = setChange(eshott, r07g, ch, 'headingDeg', 68.5);
    ch = setChange(eshott, r07g, ch, 'surface', 'paved');
    ch = setChange(eshott, r07g, ch, 'toraM', 380);
    ch = setChange(eshott, r07g, ch, 'ldaM', 360);
    ch = setChange(eshott, r07g, ch, 'slopePct', -0.5);
    const e = effectiveRunway(eshott, r07g, ch);
    expect(e).toMatchObject({ elevationFt: 210, headingDeg: 68.5, surface: 'paved', toraM: 380, ldaM: 360, slopePct: -0.5, slopeSignKnown: true });
    // A typed heading is taken as exact.
    expect(e.headingUncertaintyDeg).toBe(0);
    expect(Object.values(e.edited).every(Boolean)).toBe(true);
    expect(hasChanges(ch)).toBe(true);
  });

  it('elevation applies to every runway at the airfield; the rest to one runway only', () => {
    let ch = setChange(eshott, r07g, undefined, 'elevationFt', 250);
    ch = setChange(eshott, r07g, ch, 'toraM', 350);
    const other = effectiveRunway(eshott, rw(eshott, '25G'), ch);
    expect(other.elevationFt).toBe(250);
    expect(other.toraM).toBe(400);
    expect(other.edited.toraM).toBe(false);
  });

  it('typing the airfield value back removes the change', () => {
    let ch = setChange(eshott, r07g, undefined, 'toraM', 350);
    ch = setChange(eshott, r07g, ch, 'toraM', 400);
    expect(effectiveRunway(eshott, r07g, ch).edited.toraM).toBe(false);
    expect(hasChanges(ch)).toBe(false);
    // A feet round trip that lands within half a metre is not an edit.
    ch = setChange(eshott, r07g, undefined, 'toraM', ftToM(1312));
    expect(hasChanges(ch)).toBe(false);
  });

  it('clearing a distance is an edit and leaves it unknown', () => {
    const ch = setChange(eshott, r07g, undefined, 'ldaM', null);
    const e = effectiveRunway(eshott, r07g, ch);
    expect(e.ldaM).toBeNull();
    expect(e.edited.ldaM).toBe(true);
  });

  it('untrusted distances start unknown and take the pilot\'s entry', () => {
    const k = af('kirkbride');
    const r10: Runway = rw(k, '10');
    expect(effectiveRunway(k, r10, undefined).toraM).toBeNull();
    const ch = setChange(k, r10, undefined, 'toraM', 1200);
    expect(effectiveRunway(k, r10, ch)).toMatchObject({ toraM: 1200, edited: { toraM: true } });
  });

  it('a slope of unknown direction becomes known once typed', () => {
    const c = af('carlisle');
    const r06 = rw(c, '06');
    expect(effectiveRunway(c, r06, undefined).slopeSignKnown).toBe(false);
    const ch = setChange(c, r06, undefined, 'slopePct', 0.75);
    expect(effectiveRunway(c, r06, ch)).toMatchObject({ slopePct: 0.75, slopeSignKnown: true });
  });

  it('does not change the airfield data', () => {
    setChange(eshott, r07g, undefined, 'toraM', 1);
    expect(r07g.toraM).toBe(400);
  });
});
