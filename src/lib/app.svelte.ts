// Application state (Svelte 5 runes). Persisted settings, the confirmed setup and inputs live in
// `saved`; weather lives only for the session so stale weather is never silently reused on a later day.

import { PRESET_AIRCRAFT, PRESET_AIRFIELDS } from '../data/presets';
import { typeById } from '../data/types';
import { fetchMetar, type Metar, type MetarFetch } from './metar';
import { isReady, type Aircraft, type Airfield, type ReadyType, type Runway } from './model';
import { defaultRunway, effectiveRunway } from './runway';
import { confirmAircraft, confirmAirfield, effectiveType, migrateSaved, setupAfterDelete } from './setup';
import { effectiveList, loadSaved, save, type Saved } from './storage';
import type { WindInput } from './wind';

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

/** A request to open the setup from the calculator. */
export type SetupRequest =
  | { kind: 'aircraft'; step: 'choose' | 'form'; item?: Aircraft }
  | { kind: 'airfield'; step: 'choose' | 'form'; item?: Airfield; runwayId?: string };

/** What the page shows: a setup step, or the calculator. */
export type Stage = { kind: 'aircraft' | 'airfield'; firstRun: boolean; request: SetupRequest | null } | { kind: 'calc' };

/** Wind as the calculations take it. Null when not enough is known. */
export function windInputOf(w: Weather): WindInput | null {
  if (w.windKt === null) return null;
  if (w.windKt === 0) return { dirDeg: 0, speedKt: 0, gustKt: w.gustKt };
  if (w.windVrb) return { dirDeg: null, speedKt: w.windKt, gustKt: w.gustKt };
  if (w.windDir === null) return null;
  const varying = w.varFrom !== null && w.varTo !== null ? { from: w.varFrom, to: w.varTo } : null;
  return { dirDeg: w.windDir, speedKt: w.windKt, gustKt: w.gustKt, varying };
}

class AppState {
  saved = $state<Saved>(migrateSaved(loadSaved(), PRESET_AIRCRAFT, PRESET_AIRFIELDS));
  saveOk = $state(true);
  weather = $state<Weather>({ qnh: null, oat: null, windDir: null, windVrb: false, windKt: null, gustKt: null, varFrom: null, varTo: null });
  /** Factors switched off. Session only: every new session starts with all factors on. */
  disabledTo = $state<FactorId[]>([]);
  disabledLdg = $state<FactorId[]>([]);
  /** Weather fields the user has typed into this session: a METAR never overwrites them. */
  typed = $state<Record<string, boolean>>({});
  metar = $state<MetarState>({ status: 'idle' });
  now = $state(Date.now());
  /** The pilot picked a runway this session: the wind no longer picks it. */
  runwayPicked = $state(false);
  /** The setup opened from the calculator (Change, Duplicate). */
  setupRequest = $state<SetupRequest | null>(null);
  private metarSeq = 0;
  /** Station whose METAR filled the weather fields. */
  private filledFrom: string | null = null;

  aircraftList = $derived(effectiveList(PRESET_AIRCRAFT, this.saved.aircraft));
  airfieldList = $derived(effectiveList(PRESET_AIRFIELDS, this.saved.airfields));

  confirmedAircraft = $derived(this.aircraftList.find((a) => a.id === this.saved.setup.aircraftId) ?? null);
  confirmedAirfield = $derived(this.airfieldList.find((a) => a.id === this.saved.setup.airfieldId) ?? null);

  stage = $derived.by<Stage>(() => {
    const firstRun = !this.confirmedAircraft || !this.confirmedAirfield;
    const req = this.setupRequest;
    if (!this.confirmedAircraft) return { kind: 'aircraft', firstRun, request: req?.kind === 'aircraft' ? req : null };
    if (req) return { kind: req.kind, firstRun, request: req };
    if (!this.confirmedAirfield) return { kind: 'airfield', firstRun, request: null };
    return { kind: 'calc' };
  });

  aircraft = $derived<Aircraft>(this.confirmedAircraft ?? this.aircraftList[0]);
  type = $derived(typeById(this.aircraft.typeId));
  /** The type with this airframe's own figures (MGW, arms, fuel) applied. */
  readyType = $derived<ReadyType | null>(isReady(this.type) ? effectiveType(this.type, this.aircraft) : null);

  airfield = $derived<Airfield>(this.confirmedAirfield ?? this.airfieldList[0]);
  windInput = $derived(windInputOf(this.weather));
  /** The runway picked by the wind, when the wind decided it. */
  runwayByWind = $derived(!this.runwayPicked && this.windInput !== null && this.airfield.runways.length > 1);
  runway = $derived<Runway | null>(
    defaultRunway(this.airfield.runways, this.runwayPicked ? null : this.windInput, this.saved.last.runwayId),
  );

  variant = $derived.by(() => {
    const perf = this.readyType?.perf;
    if (!perf) return null;
    const id = this.aircraft.variantId ?? perf.defaultVariantId;
    return perf.variants.find((v) => v.id === id) ?? perf.variants.find((v) => v.id === perf.defaultVariantId)!;
  });

  /** Planning fuel burn in use, US gal/h. Null: the cruise table only. */
  planningBurn = $derived<number | null>(this.aircraft.planningBurnUsgPerHr ?? null);

  /** Runway parameters every calculation uses. */
  eff = $derived(this.runway ? effectiveRunway(this.airfield, this.runway) : null);
  elevationFt = $derived(this.eff ? this.eff.elevationFt : this.airfield.elevationFt);

  persist() {
    this.saveOk = save($state.snapshot(this.saved) as Saved);
  }

  pickRunway(id: string) {
    this.saved.last.runwayId = id;
    this.runwayPicked = true;
  }

  openSetup(req: SetupRequest) {
    this.setupRequest = req;
  }

  closeSetup() {
    this.setupRequest = null;
  }

  confirmAircraft(ac: Aircraft) {
    const r = confirmAircraft(this.saved, ac, PRESET_AIRCRAFT);
    this.saved.aircraft = r.aircraft;
    this.saved.setup.aircraftId = r.id;
    this.saved.last.aircraftId = r.id;
    this.setupRequest = null;
  }

  confirmAirfield(af: Airfield) {
    const before = this.saved.setup.airfieldId;
    const r = confirmAirfield(this.saved, af, PRESET_AIRFIELDS);
    this.saved.airfields = r.airfields;
    this.saved.setup.airfieldId = r.id;
    this.saved.last.airfieldId = r.id;
    if (before !== r.id) {
      this.saved.last.runwayId = null;
      this.runwayPicked = false;
    }
    this.setupRequest = null;
    void this.refreshMetar();
  }

  deleteAircraft(a: Aircraft) {
    this.saved.aircraft = this.saved.aircraft.filter((x) => x.id !== a.id);
    this.saved.setup = setupAfterDelete(this.saved.setup, a, 'aircraft', PRESET_AIRCRAFT.map((p) => p.id));
    if (this.saved.setup.aircraftId) this.saved.last.aircraftId = this.saved.setup.aircraftId;
  }

  deleteAirfield(a: Airfield) {
    const before = this.saved.setup.airfieldId;
    this.saved.airfields = this.saved.airfields.filter((x) => x.id !== a.id);
    this.saved.setup = setupAfterDelete(this.saved.setup, a, 'airfield', PRESET_AIRFIELDS.map((p) => p.id));
    if (this.saved.setup.airfieldId) this.saved.last.airfieldId = this.saved.setup.airfieldId;
    if (before === a.id) void this.refreshMetar();
  }

  /** After an import: use the file's setup where it names something that exists. */
  useImportedSetup(setup: { aircraftId: string | null; airfieldId: string | null }): { aircraft: Aircraft | null; airfield: Airfield | null } {
    const ac = setup.aircraftId ? (this.aircraftList.find((a) => a.id === setup.aircraftId) ?? null) : null;
    const af = setup.airfieldId ? (this.airfieldList.find((a) => a.id === setup.airfieldId) ?? null) : null;
    if (ac) this.saved.setup.aircraftId = this.saved.last.aircraftId = ac.id;
    if (af && af.id !== this.saved.setup.airfieldId) {
      this.saved.setup.airfieldId = this.saved.last.airfieldId = af.id;
      this.saved.last.runwayId = null;
      this.runwayPicked = false;
      void this.refreshMetar();
    }
    return { aircraft: ac, airfield: af };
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
