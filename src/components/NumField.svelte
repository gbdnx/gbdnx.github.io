<script lang="ts">
  import { untrack } from 'svelte';
  import { parseNumber } from '../lib/units';

  interface Props {
    id: string;
    label: string;
    value: number | null;
    unit?: string;
    hint?: string;
    alt?: string;
    invalid?: boolean;
    placeholder?: string;
    allowNegative?: boolean;
    /** Decimals shown when the value is set from outside (unit switch, weather fill). */
    dp?: number;
    onchange: (v: number | null) => void;
  }
  let { id, label, value, unit = '', hint = '', alt = '', invalid = false, placeholder = '', allowNegative = false, dp = 1, onchange }: Props = $props();

  // Keep the typed text while it parses to the same number, so "85." or "0,5" survive re-renders.
  let raw = $state('');
  const same = (a: number | null, b: number | null) =>
    a === b || (a !== null && b !== null && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a)));
  let lastEmitted: number | null | undefined = undefined;
  $effect(() => {
    const v = value;
    untrack(() => {
      // Our own edit coming back, perhaps through a unit conversion and back.
      if (lastEmitted !== undefined && same(v, lastEmitted)) return;
      if (!same(v, parseNumber(raw))) {
        const f = 10 ** dp;
        raw = v === null ? '' : String(Math.round(v * f) / f);
      }
      lastEmitted = undefined;
    });
  });

  const bad = $derived(raw.trim() !== '' && (parseNumber(raw) === null || (!allowNegative && (parseNumber(raw) ?? 0) < 0)));

  function input(e: Event) {
    raw = (e.currentTarget as HTMLInputElement).value;
    const n = parseNumber(raw);
    const v = n === null || (!allowNegative && n < 0) ? null : n;
    lastEmitted = v;
    onchange(v);
  }
</script>

<div class="field" class:invalid={invalid || bad}>
  <label for={id}>{label}</label>
  <div class="inputrow">
    <input
      {id}
      type="text"
      inputmode={allowNegative ? 'text' : 'decimal'}
      autocomplete="off"
      spellcheck="false"
      value={raw}
      {placeholder}
      aria-invalid={invalid || bad}
      aria-describedby={hint || alt ? `${id}-hint` : undefined}
      oninput={input}
    />
    {#if unit}<span class="unit">{unit}</span>{/if}
  </div>
  {#if hint || alt}
    <div class="hint" id="{id}-hint">
      {#if alt}<span class="num">{alt}</span>{/if}
      {#if hint}<span>{hint}</span>{/if}
    </div>
  {/if}
</div>
