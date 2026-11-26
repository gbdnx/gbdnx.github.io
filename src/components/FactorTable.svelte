<script lang="ts">
  import type { FactorId, PerfResult, Phase } from '../lib/performance';
  import { judge } from '../lib/performance';
  import { S } from '../lib/strings';
  import * as F from '../lib/format';
  import { ftToM, type Units } from '../lib/units';

  interface Props {
    phase: Phase;
    result: PerfResult;
    availableM: number | null;
    availableNote: string;
    units: Units;
    onToggle: (id: FactorId, on: boolean) => void;
    /** Hide the need-input line when the panel above already shows the same one. */
    quietNeedInput?: boolean;
  }
  let { phase, result, availableM, availableNote, units, onToggle, quietNeedInput = false }: Props = $props();

  const title = $derived(phase === 'takeoff' ? S.takeoff : S.landing);
  const availLabel = $derived(phase === 'takeoff' ? S.tora : S.lda);
  const fm = $derived(F.fmt(units));
  const lf = { kt: F.kt1, pct: F.pct, c: F.degC, f: F.degF };

  const j = $derived(result.status === 'ok' ? judge(result.factoredFt, availableM, result.allEnabled) : null);
  const distBoth = (ftv: number, mode: 'up' | 'near' = 'near') =>
    units.distance === 'm' ? `${fm.d(ftToM(ftv), mode)} (${F.ft(ftv, mode)})` : F.ft(ftv, mode);
</script>

<section class="phase" aria-labelledby="ph-{phase}">
  <h3 id="ph-{phase}">{title}</h3>
  {#if result.status === 'need-input'}
    {#if !quietNeedInput}<p class="muted">{S.enterWeather(S.list(result.missing.map((m) => S.missingNames[m])))}</p>{/if}
  {:else if result.status === 'refused'}
    <p class="badge neg block">
      {#if result.reason === 'bad-input'}
        {S.badInput}
      {:else if result.reason === 'no-table'}
        {S.noLandingTable}
      {:else}
        <strong>{S.outsidePoh}.</strong>
        {#if result.reason === 'pa-above-table'}
          {S.refused['pa-above-table'](F.ft(result.paFt ?? 0), F.ft(result.limit ?? 0))}
        {:else if result.reason === 'weight-above-table'}
          {S.refused['weight-above-table'](fm.w(result.limit ?? 0))}
        {:else}
          {S.refused[result.reason]}
        {/if}
      {/if}
    </p>
  {:else}
    <div class="table-wrap">
      <table class="factors">
        <thead>
          <tr>
            <th scope="col">{S.factorOn}</th>
            <th scope="col">{S.colItem}</th>
            <th scope="col" class="r">{S.colFactor}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td></td>
            <td>
              <div class="fname">{S.pohFigure}</div>
              <div class="fdetail">
                {(phase === 'takeoff' ? S.pohFigureTo : S.pohFigureLdg)(F.ft(result.paUsedFt), fm.w(result.tableWeightLb))}
                {#if result.paUsedFt > result.paFt}<br />{S.paRaised}{/if}
              </div>
            </td>
            <td class="r num">{distBoth(result.baseFt)}</td>
          </tr>
          {#each result.lines as l (l.id)}
            {@const lab = S.factorLabel(l, phase, lf)}
            <tr class:off={!l.enabled}>
              <td>
                <input
                  type="checkbox"
                  id="f-{phase}-{l.id}"
                  checked={l.enabled}
                  onchange={(e) => onToggle(l.id, (e.currentTarget as HTMLInputElement).checked)}
                />
              </td>
              <td>
                <label for="f-{phase}-{l.id}" class="fname">{lab.name} <span class="src">{l.source}</span></label>
                <div class="fdetail">{lab.detail}</div>
              </td>
              <td class="r num">{F.factor(l.factor)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div class="result">
      <div class="big">
        <span class="label">{S.factored}</span>
        <span class="num value">{distBoth(result.factoredFt, 'up')}</span>
      </div>
      <dl class="kv">
        <dt>{availLabel}</dt>
        <dd class="num">{availableM !== null ? fm.d(availableM, 'down') : ''} <span class="muted">{availableNote}</span></dd>
        {#if j && j.marginM !== null}
          <dt>{S.marginLabel}</dt>
          <dd class="num">{fm.d(j.marginM, 'down')}</dd>
        {/if}
      </dl>
      {#if j?.verdict === 'go'}
        <p class="badge pos block"><strong>{S.go}</strong></p>
      {:else if j?.verdict === 'nogo'}
        <p class="badge neg block"><strong>{S.noGo}</strong> {S.shortBy(fm.d(-(j.marginM ?? 0), 'up'))}</p>
      {:else if j?.factorsOff}
        <p class="badge warnfill block"><strong>{S.notAssessed}.</strong> {S.factorsOff}</p>
      {:else}
        <p class="badge block"><strong>{S.notAssessed}.</strong> {S.ddUnknown}</p>
      {/if}
    </div>
  {/if}
</section>
