<script lang="ts">
  // The setup wizard for the aircraft or the airfield. Step 1: choose a preset, one of yours or
  // Custom. Step 2: check every figure and confirm. Each step's heading takes focus; Escape goes back.
  import { tick } from 'svelte';
  import { app, type SetupRequest } from '../lib/app.svelte';
  import type { Aircraft, Airfield } from '../lib/model';
  import { TYPES, typeById } from '../data/types';
  import { S } from '../lib/strings';
  import { newId } from '../lib/storage';
  import { wizardSteps, type WizardStep } from '../lib/setup';
  import Steps from './Steps.svelte';
  import AircraftEditor from './AircraftEditor.svelte';
  import AirfieldEditor from './AirfieldEditor.svelte';

  interface Props {
    kind: 'aircraft' | 'airfield';
    firstRun: boolean;
    request: SetupRequest | null;
  }
  let { kind, firstRun, request }: Props = $props();

  type Item = Aircraft | Airfield;

  // svelte-ignore state_referenced_locally
  const confirmed: Item | null = kind === 'aircraft' ? app.confirmedAircraft : app.confirmedAirfield;
  // svelte-ignore state_referenced_locally
  const startItem: Item | null = request?.step === 'form' ? (request.item ?? confirmed) : null;
  let step = $state<'choose' | 'form'>(startItem ? 'form' : 'choose');
  let item = $state<Item | null>(startItem);
  let custom = $state(false);
  /** Bumped for every new item so the form starts again from it. */
  let formKey = $state(0);
  let heading: HTMLHeadingElement | undefined = $state();

  /** From the calculator, with something already confirmed: Cancel goes back to it. */
  // svelte-ignore state_referenced_locally
  const cancellable = request !== null && confirmed !== null;

  const stepLabel = {
    aircraft: { choose: S.stepChooseAircraft, form: S.stepCheckAircraft },
    airfield: { choose: S.stepChooseAirfield, form: S.stepCheckAirfield },
  } as const;
  const steps = $derived(
    wizardSteps({ firstRun, kind, step, hasItem: (item ?? confirmed) !== null }).map((s) => ({ ...s, label: stepLabel[s.kind][s.step] })),
  );
  const title = $derived(
    kind === 'aircraft'
      ? step === 'choose' ? S.chooseAircraftTitle : S.checkAircraftTitle
      : step === 'choose' ? S.chooseAirfieldTitle : S.checkAirfieldTitle,
  );

  // Each step starts at the top of the page with its heading focused.
  let first = true;
  $effect(() => {
    void step;
    void formKey;
    tick().then(() => {
      heading?.focus({ preventScroll: true });
      if (!first) window.scrollTo(0, 0);
      first = false;
    });
  });

  function choose(it: Item) {
    item = it;
    custom = false;
    formKey++;
    step = 'form';
  }

  /** From the step list. The aircraft steps from the airfield wizard reopen the aircraft. */
  function openStep(s: WizardStep) {
    if (s.kind !== kind) {
      app.openSetup({ kind: s.kind, step: s.step });
      return;
    }
    if (s.current) {
      heading?.focus();
      return;
    }
    if (s.step === 'choose') step = 'choose';
    else if (item) step = 'form';
    else if (confirmed) choose(confirmed);
  }

  function chooseCustom() {
    item =
      kind === 'aircraft'
        ? { id: newId('ac'), registration: '', typeId: TYPES[0].id, basicWeightLb: null, basicArmIn: null, basicMomentLbIn: null, source: [], flags: [], notes: [] }
        : { id: newId('af'), name: '', icao: null, elevationFt: null, metar: null, runways: [], source: [], flags: [], notes: [] };
    custom = true;
    formKey++;
    step = 'form';
  }

  function cancel() {
    app.closeSetup();
    refocus();
  }

  /** Back from the current step: the choice, the calculator, or the aircraft from the airfield. */
  function back() {
    if (step === 'form') {
      step = 'choose';
      return;
    }
    if (cancellable) cancel();
    else if (kind === 'airfield' && firstRun) app.openSetup({ kind: 'aircraft', step: 'form' });
  }
  const canGoBack = $derived(step === 'form' || cancellable || (kind === 'airfield' && firstRun));

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !canGoBack) return;
    e.preventDefault();
    back();
  }

  async function refocus() {
    await tick();
    document.getElementById(kind === 'aircraft' ? 'chg-ac' : 'chg-af')?.focus();
  }

  function confirmAc(a: Aircraft) {
    app.confirmAircraft(a);
    refocus();
  }
  function confirmAf(a: Airfield) {
    app.confirmAirfield(a);
    refocus();
  }

  const typeName = (id: string) => typeById(id)?.name ?? id;
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="card setup" aria-labelledby="setup-h" onkeydown={onKey}>
  <Steps {steps} onselect={openStep} />
  <h2 id="setup-h" tabindex="-1" bind:this={heading}>{title}</h2>

  {#if step === 'choose'}
    {#if canGoBack}
      <div class="actions wizard-bar">
        {#if cancellable}<button type="button" onclick={cancel}>{S.cancel}</button>{:else}<button type="button" onclick={back}>{S.back}</button>{/if}
      </div>
    {/if}
    <ul class="choices">
      {#if kind === 'aircraft'}
        {#each app.aircraftList as a (a.id)}
          <li>
            <button type="button" class="choice" aria-current={confirmed?.id === a.id ? 'true' : undefined} onclick={() => choose(a)}>
              <strong>{a.registration}</strong>
              <span class="muted">{typeName(a.typeId)}</span>
            </button>
          </li>
        {/each}
        <li><button type="button" class="choice" onclick={chooseCustom}><strong>{S.customAircraft}</strong></button></li>
      {:else}
        {#each app.airfieldList as a (a.id)}
          <li>
            <button type="button" class="choice" aria-current={confirmed?.id === a.id ? 'true' : undefined} onclick={() => choose(a)}>
              <strong>{a.name}</strong>
              {#if a.icao}<span class="muted num">{a.icao}</span>{/if}
            </button>
          </li>
        {/each}
        <li><button type="button" class="choice" onclick={chooseCustom}><strong>{S.customAirfield}</strong></button></li>
      {/if}
    </ul>
  {:else if item}
    <p class="small">{kind === 'aircraft' ? S.checkAircraftIntro : S.checkAirfieldIntro}</p>
    {#key formKey}
      {#if kind === 'aircraft'}
        <AircraftEditor base={item as Aircraft} {custom} onconfirm={confirmAc} onback={back} oncancel={cancellable ? cancel : undefined} />
      {:else}
        <AirfieldEditor
          base={item as Airfield}
          {custom}
          runwayId={request?.kind === 'airfield' ? request.runwayId : undefined}
          onconfirm={confirmAf}
          onback={back}
          oncancel={cancellable ? cancel : undefined}
        />
      {/if}
    {/key}
  {/if}
</section>

<style>
  .setup {
    max-width: 760px;
    width: 100%;
    margin: 0 auto;
  }
  .setup h2:focus {
    outline: none;
  }
  .setup h2:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
  .choices {
    list-style: none;
    padding: 0;
    margin: 0.5rem 0;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .choice {
    width: 100%;
    min-height: 52px;
    justify-content: flex-start;
    flex-wrap: wrap;
    gap: 0.25rem 0.75rem;
    text-align: left;
  }
  .choice[aria-current='true'] {
    background: var(--ink);
    color: var(--page);
    border-color: var(--ink);
  }
  .choice[aria-current='true'] .muted {
    color: inherit;
  }
</style>
