import type { Aircraft, ReadyType } from '../src/lib/model';
import { AA1B } from '../src/data/types/aa1b';
import { PRESET_AIRCRAFT } from '../src/data/presets';

export const BDNX: Aircraft = PRESET_AIRCRAFT.find((a) => a.id === 'g-bdnx')!;

/** The POH sample aircraft: licensed empty weight 1041 lb (moment 76,449) plus oil 11 lb at 39.0. */
export const POH_SAMPLE: Aircraft = {
  id: 'poh-sample',
  registration: 'SAMPLE',
  typeId: 'aa1b',
  basicWeightLb: 1041 + 11,
  basicArmIn: null,
  basicMomentLbIn: 76449 + 429,
  source: [],
  flags: [],
  notes: [],
};

/** A made-up type with a different shape (rear seats, two baggage areas) to prove nothing is AA-1B specific. */
export const SYNTH: ReadyType = {
  ...AA1B,
  id: 'synthetic',
  name: 'Synthetic four-seat',
  mgwLb: 2300,
  stations: [
    { id: 'front', label: 'front seats', kind: 'seat', armIn: 37, source: [] },
    { id: 'rear', label: 'rear seats', kind: 'seat', armIn: 73, source: [] },
    { id: 'bag1', label: 'baggage 1', kind: 'baggage', armIn: 95, maxLb: 120, source: [] },
    { id: 'bag2', label: 'baggage 2', kind: 'baggage', armIn: 123, maxLb: 50, source: [] },
  ],
  fuel: { armIn: 48, usableUsg: 38, lbPerUsg: 6, source: [] },
  envelope: {
    vertices: [
      [1500, 35],
      [1950, 35],
      [2300, 38.5],
      [2300, 47.3],
      [1500, 47.3],
    ],
    source: [],
    notes: [],
  },
};

export const SYNTH_AC: Aircraft = {
  id: 'synth-ac',
  registration: 'G-SYNT',
  typeId: 'synthetic',
  basicWeightLb: 1400,
  basicArmIn: 39,
  basicMomentLbIn: null,
  source: [],
  flags: [],
  notes: [],
};
