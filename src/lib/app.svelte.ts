// Application state (Svelte 5 runes). Persisted settings and inputs live in `saved`; weather lives
// only for the session so stale weather is never silently reused on a later day.

import { PRESET_AIRCRAFT, PRESET_AIRFIELDS } from '../data/presets';
import { typeById } from '../data/types';
import { fetchMetar, type Metar, type MetarFetch } from './metar';
import { isReady, type Aircraft, type Airfield, type ReadyType, type Runway, type Surface } from './model';
import { effectiveRunway, hasChanges, setChange, type AirfieldChanges, type RunwayField } from './runway';
import { effectiveList, loadSaved, save, type Saved } from './storage';

import type { FactorId } from './performance';

export interface Weather {
  qnh: number | null;
  oat: number | null;
  windDir: number | null;
  windVrb: boolean;
  windKt: number | null;
  gustKt: number | null;
  /** METAR "dddVddd" sector. */
  varFrom: number | null;
  varTo: number | null;
}

export type MetarState =
  | { status: 'idle' }
  | { status: 'loading'; station: string }
  | { status: 'ok'; station: string; metar: Metar }
  | { status: 'error'; station: string | null; reason: Extract<MetarFetch, { ok: false }>['reason'] | 'no-station' };

class AppState {
  saved = $state<Saved>(loadSaved());
  saveOk = $state(true);
  weather = $state<Weather>({ qnh: null, oat: null, windDir: null, windVrb: false, windKt: null, gustKt: null, varFrom: null, varTo: null });
  /** Factors switched off. Session only: every new session starts with all factors on. */
  disabledTo = $state<FactorId[]>([]);
  disabledLdg = $state<FactorId[]>([]);
  /** Weather fields the user has typed into this session: a METAR never overwrites them. */
  typed = $state<Record<string, boolean>>({});
  metar = $state<MetarState>({ status: 'idle' });
  now = $state(Date.now());
  /** Runway parameter changes by airfield id. Session only. */
  changes = $state<Record<string, AirfieldChanges>>({});
  private metarSeq = 0;
  /** Station whose METAR filled the weather fields. */
  private filledFrom: string | null = null;

  aircraftList = $derived(effectiveList(PRESET_AIRCRAFT, this.saved.aircraft));
  airfieldList = $derived(effectiveList(PRESET_AIRFIELDS, this.saved.airfields));

  aircraft = $derived<Aircraft>(this.aircraftList.find((a) => a.id === this.saved.last.aircraftId) ?? this.aircraftList[0]);
  type = $derived(typeById(this.aircraft.typeId));
  readyType = $derived<ReadyType | null>(isReady(this.type) ? this.type : null);

  airfield = $derived<Airfield>(this.airfieldList.find((a) => a.id === this.saved.last.airfieldId) ?? this.airfieldList[0]);
  runway = $derived<Runway | null>(
    this.airfield.runways.find((r) => r.id === this.saved.last.runwayId) ?? this.airfield.runways[0] ?? null,
  );

  variant = $derived.by(() => {
    const perf = this.readyType?.perf;
    if (!perf) return null;
    const id = this.saved.variants[this.aircraft.id] ?? this.aircraft.variantId ?? perf.defaultVariantId;
    return perf.variants.find((v) => v.id === id) ?? perf.variants.find((v) => v.id === perf.defaultVariantId)!;
  });

  /** Planning fuel burn in use, US gal/h: the fuel card's entry if there is one, else the aircraft's. */
  planningBurn = $derived.by<number | null>(() => {
    const entered = this.saved.last.planningBurnUsgPerHr[this.aircraft.id];
    return entered !== undefined ? entered : (this.aircraft.planningBurnUsgPerHr ?? null);
  });

  airfieldChanges = $derived(this.changes[this.airfield.id]);
  /** Runway parameters every calculation uses: airfield data plus this session's changes. */
  eff = $derived(this.runway ? effectiveRunway(this.airfield, this.runway, this.airfieldChanges) : null);
  elevationFt = $derived(
    this.eff ? this.eff.elevationFt : this.airfieldChanges?.elevationFt !== undefined ? this.airfieldChanges.elevationFt : this.airfield.elevationFt,
  );
  changed = $derived(hasChanges(this.airfieldChanges));

  persist() {
    this.saveOk = save($state.snapshot(this.saved) as Saved);
  }

  /** Set the planning burn for the current aircraft from the fuel card. Null clears it (table only). */
  setPlanningBurn(usgPerHr: number | null) {
    this.saved.last.planningBurnUsgPerHr = { ...this.saved.last.planningBurnUsgPerHr, [this.aircraft.id]: usgPerHr };
  }

  /** Forget the fuel card's entry so the aircraft's own figure shows again (after the aircraft is edited). */
  resetPlanningBurn(aircraftId: string) {
    const { [aircraftId]: _drop, ...rest } = this.saved.last.planningBurnUsgPerHr;
    this.saved.last.planningBurnUsgPerHr = rest;
  }

  setRunwayValue(field: RunwayField, value: number | Surface | null) {
    this.changes[this.airfield.id] = setChange(this.airfield, this.runway, this.airfieldChanges, field, value);
  }

  resetRunway() {
    const { [this.airfield.id]: _drop, ...rest } = this.changes;
    this.changes = rest;
  }

  selectAircraft(id: string) {
    this.saved.last.aircraftId = id;
  }

  selectAirfield(id: string) {
    this.saved.last.airfieldId = id;
    const af = this.airfieldList.find((a) => a.id === id);
    this.saved.last.runwayId = af?.runways[0]?.id ?? null;
    void this.refreshMetar();
  }

  setWeather<K extends keyof Weather>(field: K, value: Weather[K]) {
    this.weather[field] = value;
    this.typed[field] = true;
  }

  /** Another station's weather must not stay in the fields: clear what a METAR filled. */
  private clearFilled() {
    for (const k of Object.keys(this.weather) as (keyof Weather)[]) {
      if (this.typed[k]) continue;
      if (k === 'windVrb') this.weather.windVrb = false;
      else this.weather[k] = null;
    }
    this.filledFrom = null;
  }

  async refreshMetar() {
    const station = this.airfield.metar?.icao ?? null;
    const seq = ++this.metarSeq;
    if (!station) {
      if (this.filledFrom !== null) this.clearFilled();
      this.metar = { status: 'error', station: null, reason: 'no-station' };
      return;
    }
    if (this.filledFrom !== null && this.filledFrom !== station) this.clearFilled();
    this.metar = { status: 'loading', station };
    const r = await fetchMetar(station);
    if (seq !== this.metarSeq) return; // a newer request (airfield changed) wins
    if (!r.ok) {
      this.metar = { status: 'error', station, reason: r.reason };
      return;
    }
    this.metar = { status: 'ok', station, metar: r.metar };
    this.filledFrom = station;
    const m = r.metar;
    const fill = <K extends keyof Weather>(k: K, v: Weather[K]) => {
      if (!this.typed[k]) this.weather[k] = v;
    };
    if (m.qnhHpa !== null) fill('qnh', m.qnhHpa);
    if (m.tempC !== null) fill('oat', m.tempC);
    if (m.windKt !== null) {
      // Wind is one observation: fill all of it or none of it.
      const windTyped =
        this.typed.windDir || this.typed.windKt || this.typed.gustKt || this.typed.windVrb || this.typed.varFrom || this.typed.varTo;
      if (!windTyped) {
        this.weather.windKt = m.windKt;
        this.weather.windVrb = m.windDirDeg === null && m.windKt > 0;
        this.weather.windDir = m.windDirDeg;
        this.weather.gustKt = m.gustKt;
        this.weather.varFrom = m.varying?.from ?? null;
        this.weather.varTo = m.varying?.to ?? null;
      }
    }
  }
}

export const app = new AppState();
