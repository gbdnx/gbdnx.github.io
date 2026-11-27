<script lang="ts">
  // The climb-out or approach obstacle check under the take-off or landing figures.
  import type { ApproachCheck, ClimbOutCheck } from '../lib/obstacle';
  import type { Obstacle } from '../lib/model';
  import { S } from '../lib/strings';
  import * as F from '../lib/format';
  import { ftToM, type Units } from '../lib/units';
  import { approachProfile, climbProfile } from '../lib/profile';
  import ObstacleProfile from './ObstacleProfile.svelte';

  type Props =
    | { kind: 'climb'; obstacle: Obstacle; check: ClimbOutCheck; units: Units }
    | { kind: 'approach'; obstacle: Obstacle; check: ApproachCheck; units: Units };
  let props: Props = $props();

  const fm = $derived(F.fmt(props.units));
  const fpm = (n: number) => `${F.num(n, 0, 'down')} ${S.unit.fpm}`;
  const ftDown = (n: number) => F.ft(n, 'down');
  const ftUp = (n: number) => F.ft(n, 'up');
  const where = $derived(
    props.kind === 'climb'
      ? S.obsPastEnd(F.ft(props.obstacle.heightFt), fm.d(props.obstacle.distanceM))
      : S.obsBeforeThreshold(F.ft(props.obstacle.heightFt), fm.d(props.obstacle.distanceM)),
  );
  const profile = $derived(
    props.kind === 'climb' ? climbProfile(props.check, props.units.distance) : approachProfile(props.check, props.units.distance),
  );
  const title = $derived(S.obsTitle(props.kind === 'climb' ? S.vClimbOut : S.vApproach, props.obstacle.note));
</script>

<section class="obstacle" aria-label={title}>
  <h4>{title}</h4>
  {#if profile}<ObstacleProfile {profile} units={props.units} />{/if}
  <dl class="kv">
    <dt>{S.obsLabel}</dt>
    <dd class="num">{where}</dd>
    {#if props.kind === 'climb' && props.check.status === 'ok'}
      {@const c = props.check}
      {#if c.heightFt !== null}
        <dt>{S.obsClimbFrom50}</dt>
        <dd class="num">{fm.d(ftToM(c.climbGroundFt), 'down')}</dd>
      {/if}
      <dt>{S.obsRoc}</dt>
      <dd class="num">{S.obsRocValue(fpm(c.rocFpm + c.hotDayFpm), F.kt(c.iasKt))}</dd>
      {#if c.hotDayFpm > 0}
        <dt>{S.obsHotDay}</dt>
        <dd class="num">{S.obsHotDayValue(fpm(c.hotDayFpm))}</dd>
      {/if}
      <dt>{S.obsGroundSpeed}</dt>
      <dd class="num">{S.obsGroundSpeedValue(F.kt(c.groundSpeedKt), F.kt(c.tasKt), c.tailwindKt > 0 ? F.kt1(c.tailwindKt) : null)}</dd>
      <dt>{S.obsGradient}</dt>
      <dd class="num">{F.num(c.gradient * 100, 1, 'down')}{S.unit.pct}</dd>
      {#if c.heightFt !== null && c.clearanceFt !== null}
        <dt>{S.obsHeightAt}</dt>
        <dd class="num">{ftDown(c.heightFt)}</dd>
        <dt>{S.obsClearanceLabel}</dt>
        <dd class="num">{c.clearanceFt >= 0 ? ftDown(c.clearanceFt) : S.obsClearance(c.clearanceFt, ftUp)}</dd>
      {/if}
    {:else if props.kind === 'approach' && props.check.status === 'ok'}
      {@const c = props.check}
      <dt>{S.obsPath}</dt>
      <dd class="num">{S.obsPathValue(fm.d(ftToM(c.airFt)), `${F.num(c.gradient * 100, 1)}${S.unit.pct}`)}</dd>
      <dt>{S.obsPathAt}</dt>
      <dd class="num">{ftDown(c.pathFt)}</dd>
      {#if c.aboveFt > 0}
        <dt>{S.obsAbovePath}</dt>
        <dd class="num">{ftUp(c.aboveFt)}</dd>
        <dt>{S.obsMoves}</dt>
        <dd class="num">{S.obsMovesValue(fm.d(c.displacementM, 'up'))}</dd>
        <dt>{S.effectiveLda}</dt>
        <dd class="num">{c.effectiveLdaM !== null ? fm.d(c.effectiveLdaM, 'down') : ''}</dd>
      {:else}
        <dt>{S.obsBelowPath}</dt>
        <dd class="num">{ftDown(-c.aboveFt)}</dd>
      {/if}
      {#if c.aboveFt > 0 && c.marginM !== null && c.marginM >= 0}
        <dt>{S.marginLabel}</dt>
        <dd class="num">{fm.d(c.marginM, 'down')}</dd>
      {/if}
    {/if}
  </dl>

  {#if props.kind === 'climb'}
    {@const c = props.check}
    {#if c.status === 'no-climb-data'}
      <p class="badge block">{S.obsNoClimb}</p>
    {:else if c.status === 'outside'}
      <p class="badge neg block">
        <strong>{S.outsidePoh}.</strong>
        {#if c.reason === 'pa-above-table'}{S.obsAboveTable(F.ft(c.limit ?? 0))}{:else if c.reason === 'weight-above-table'}{S.refused['weight-above-table'](fm.w(c.limit ?? 0))}{:else}{S.refused['bad-table']}{/if}
      </p>
    {:else if c.status === 'ok'}
      {#if c.verdict === 'go'}
        <p class="badge pos block"><strong>{S.go}</strong></p>
      {:else if c.verdict === 'caution'}
        <p class="badge warnfill block"><strong>{S.caution}</strong></p>
      {:else if c.verdict === 'nogo'}
        {#if c.heightFt === null}
          <p class="badge neg block"><strong>{S.noGo}.</strong> {S.obsNot50}</p>
        {:else}
          <p class="badge neg block"><strong>{S.noGo}</strong></p>
        {/if}
      {:else}
        <p class="badge warnfill block"><strong>{S.notAssessed}.</strong> {S.factorsOff}</p>
      {/if}
      <p class="small muted">{S.obsMethodClimb(c.byDensityAlt, c.tableRef)}</p>
    {/if}
  {:else}
    {@const c = props.check}
    {#if c.status === 'no-ground-run'}
      <p class="badge block">{S.obsNoGroundRun}</p>
    {:else if c.status === 'outside'}
      <p class="badge neg block"><strong>{S.outsidePoh}.</strong> {S.refused['bad-table']}</p>
    {:else if c.status === 'ok'}
      {#if c.verdict === 'go'}
        <p class="badge pos block"><strong>{S.go}</strong></p>
      {:else if c.verdict === 'nogo'}
        <p class="badge neg block"><strong>{S.noGo}</strong> {c.marginM !== null ? S.shortBy(fm.d(-c.marginM, 'up')) : ''}</p>
      {:else if c.factorsOff}
        <p class="badge warnfill block"><strong>{S.notAssessed}.</strong> {S.factorsOff}</p>
      {:else}
        <p class="badge block"><strong>{S.notAssessed}.</strong> {S.ddUnknown}</p>
      {/if}
      <p class="small muted">{S.obsMethodApproach(c.tableRef)}</p>
    {/if}
  {/if}
</section>

<style>
  .obstacle {
    margin-top: 0.8rem;
  }
  h4 {
    margin: 0.4rem 0;
  }
</style>
