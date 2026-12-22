import { loyaltyCard, paymentCard } from '../test/renderApp';
import type { Card } from './card';
import {
  COLOUR_PRESETS,
  colourPreset,
  expiryLabel,
  formatExpiry,
  matchesSearch,
  normaliseQuery,
  searchKey,
} from './cardRules';

const dec26: Card = { ...paymentCard, expiryMonth: 12, expiryYear: 2026 } as Card;
// Local-date constructor: labels follow the device's local calendar.
const local = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

describe('expiryLabel', () => {
  it.each([
    [local(2026, 11, 30), null],
    [local(2026, 12, 1), 'expires-soon'],
    [local(2026, 12, 31), 'expires-soon'],
    [local(2027, 1, 1), 'expired'],
    [local(2028, 6, 1), 'expired'],
  ])('12/26 on %s → %s', (today, expected) => {
    expect(expiryLabel(dec26, today)).toBe(expected);
  });

  it('uses the local date at the very start and end of a day', () => {
    expect(expiryLabel(dec26, new Date(2026, 11, 31, 23, 59, 59))).toBe('expires-soon');
    expect(expiryLabel(dec26, new Date(2027, 0, 1, 0, 0, 0))).toBe('expired');
  });

  it('counts 30 days back from the last day of short months', () => {
    const feb27 = { ...dec26, expiryMonth: 2, expiryYear: 2027 } as Card;
    expect(expiryLabel(feb27, local(2027, 1, 28))).toBeNull();
    expect(expiryLabel(feb27, local(2027, 1, 29))).toBe('expires-soon');
  });

  it('never labels loyalty cards', () => {
    expect(expiryLabel(loyaltyCard, local(2099, 1, 1))).toBeNull();
  });
});

describe('search matching', () => {
  const key = searchKey({ ...paymentCard, nickname: 'Travel Card', issuer: 'HDFC Bank' } as Card);

  it('matches issuer or nickname ignoring case', () => {
    expect(matchesSearch(key, normaliseQuery('hdfc'))).toBe(true);
    expect(matchesSearch(key, normaliseQuery('  TRAV '))).toBe(true);
    expect(matchesSearch(key, normaliseQuery(''))).toBe(true);
  });

  it('does not match across the nickname/issuer boundary or other fields', () => {
    expect(matchesSearch(key, 'cardhdfc')).toBe(false);
    expect(matchesSearch(key, '4821')).toBe(false);
  });
});

describe('formatting and colours', () => {
  it('formats expiry as MM/YY', () => {
    expect(formatExpiry(9, 2028)).toBe('09/28');
    expect(formatExpiry(12, 2030)).toBe('12/30');
  });

  it('has six presets and falls back to the first for unknown keys', () => {
    expect(COLOUR_PRESETS).toHaveLength(6);
    expect(colourPreset('#10B981')).toBe(COLOUR_PRESETS[0]);
    expect(colourPreset('brass').key).toBe('brass');
  });
});
