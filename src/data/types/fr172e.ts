// Reims FR172E Rocket. Built from research/fr172e-poh.json: weight and balance limits from FAA TCDS
// A18EU only. The owner's manual was not obtained, so there is no performance data: take-off, landing
// and endurance are off for this type. No other type's tables are used in their place.

import data from '../../../research/fr172e-poh.json';
import type { Flag, ReadyType, SourceNote } from '../../lib/model';

const TCDS: SourceNote = {
  text: 'FAA Type Certificate Data Sheet A18EU, Revision 10 (Jan 2025), FR172E section',
  url: data.sources['TCDS-A18EU-R10'].url,
};
const TCDS_3A17: SourceNote = {
  text: 'FAA TCDS 3A17, Revision 47 (US-built R172E, cross-check only)',
  url: data.sources['TCDS-3A17-R47'].url,
};

const wb = data.weight_and_balance;
const st = (prefix: string) => {
  const s = wb.stations.find((x) => x.item.startsWith(prefix));
  if (!s || s.arm_in === null) throw new Error(`FR172E station missing: ${prefix}`);
  return s;
};
const front = st('Front seats');
const rear = st('Rear seats');
const baggage = st('Baggage');

const flags: Flag[] = [
  { level: 'placeholder', text: 'No performance data for this type yet. Take-off, landing and endurance are off.' },
  {
    level: 'unverified',
    text: 'Baggage limit: the TCDS limitation says 120 lb, but the placard it requires says 200 lb (as on the US R172E). 120 lb is used until the aircraft\'s placard is checked.',
  },
  {
    level: 'unverified',
    text: 'Seat arms are single TCDS points (front +36, rear +70 in). Cessna manuals usually give a range for adjustable seats. Check the aircraft\'s schedule.',
  },
  {
    level: 'info',
    text: 'The TCDS envelope stops at 1950 lb. A lighter loading shows "below charted envelope" rather than a pass.',
  },
  { level: 'info', text: 'Normal category envelope only. The utility category (2200 lb, rear seats and baggage empty) is not in the app.' },
];

export const FR172E: ReadyType = {
  status: 'ready',
  id: 'fr172e',
  name: 'Reims FR172E Rocket',
  mgwLb: data.limitations.max_weight_lb.value,
  mgwSource: [TCDS, TCDS_3A17],
  basicWeightIncludes:
    'unusable fuel (6 US gal, 36 lb at +46) per the TCDS. The certificated empty weight excludes oil; check whether the schedule includes it.',
  stations: [
    { id: 'seat1', label: 'pilot', kind: 'seat', armIn: front.arm_in!, source: [{ text: 'TCDS A18EU p2: front seats at +36 (single point, UNVERIFIED)' }] },
    { id: 'seat2', label: 'front passenger', kind: 'seat', armIn: front.arm_in!, source: [{ text: 'TCDS A18EU p2: front seats at +36 (single point, UNVERIFIED)' }] },
    { id: 'rear', label: 'rear passengers', kind: 'seat', armIn: rear.arm_in!, source: [{ text: 'TCDS A18EU p2: rear seats at +70 (single point, UNVERIFIED)' }] },
    {
      id: 'baggage',
      label: 'baggage',
      kind: 'baggage',
      armIn: baggage.arm_in!,
      maxLb: baggage.max_lb ?? undefined,
      source: [{ text: 'TCDS A18EU p2: 120 lb at +95. The required placard says 200 lb (UNVERIFIED conflict).' }],
    },
  ],
  fuel: {
    armIn: data.fuel.arm_in.value,
    usableUsg: data.fuel.capacity_total_usg.usable,
    lbPerUsg: data.fuel.fuel_weight_lb_per_usg.value,
    source: [{ text: 'TCDS A18EU p2: 52 US gal total, 46 usable, +48 in. 6 lb/US gal from TCDS Note 1 (36 lb for 6 gal).' }],
  },
  envelope: {
    vertices: wb.cg_envelope.vertices_weight_lb_arm_in.map((v) => [v[0], v[1]] as [number, number]),
    source: [TCDS],
    notes: wb.cg_envelope.notes,
  },
  perf: null,
  sources: [TCDS, TCDS_3A17],
  flags,
};
