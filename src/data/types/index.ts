// Registry of aircraft types. A type with status 'pending' has no manual data in the app: weight and
// balance and performance are switched off for every aircraft of that type. A ready type with
// perf === null has weight and balance only.

import type { AircraftType } from '../../lib/model';
import { AA1B } from './aa1b';
import { C150E, F150F, F150H } from './c150';
import { FR172E } from './fr172e';

export const TYPES: AircraftType[] = [AA1B, C150E, F150F, F150H, FR172E];

export const typeById = (id: string): AircraftType | undefined => TYPES.find((t) => t.id === id);
