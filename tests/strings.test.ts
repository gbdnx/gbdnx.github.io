import { describe, expect, it } from 'vitest';
import { S } from '../src/lib/strings';

describe('S.list', () => {
  it('joins with commas and a final "and"', () => {
    expect(S.list([])).toBe('');
    expect(S.list(['QNH'])).toBe('QNH');
    expect(S.list(['QNH', 'wind'])).toBe('QNH and wind');
    expect(S.list(['QNH', 'temperature', 'wind'])).toBe('QNH, temperature and wind');
  });
});
