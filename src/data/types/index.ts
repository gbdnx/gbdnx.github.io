// Registry of aircraft types. A type with status 'pending' has no manual data in the app yet:
// weight and balance and performance are switched off for every aircraft of that type.

import type { AircraftType, PendingType } from '../../lib/model';
import { AA1B } from './aa1b';
import { FR172E } from './fr172e';

const GINFO = 'https://www.caa.co.uk/aircraft-register/g-info/search-g-info/';

const C150: PendingType = {
  status: 'pending',
  id: 'c150',
  name: 'Cessna 150 / Reims F150 (E, F, H)',
  pendingNote: 'Flight manual data for this type is not in the app yet. Weight and balance and performance are off.',
  sources: [{ text: 'Type from the UK CAA register (G-INFO)', url: GINFO }],
  flags: [{ level: 'placeholder', text: 'Type data pending.' }],
};

export const TYPES: AircraftType[] = [AA1B, C150, FR172E];

export const typeById = (id: string): AircraftType | undefined => TYPES.find((t) => t.id === id);
