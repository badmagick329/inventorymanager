import { describe, expect, it } from 'vitest';

import { formatNumber, formatTimestamp, getISODateString } from '.';

describe('formatNumber', () => {
  it.each([
    [1500, '1,500'],
    [-1500, '-1,500'],
    [12600, '12,600'],
    [999.6, '1,000'],
    [999999.4, '999,999'],
    [999999.5, '1.00M'],
    [-999999.5, '-1.00M'],
    [1250000, '1.25M'],
    [999999999, '1.00B'],
    [-0.2, '0'],
    [0, '0'],
  ])('shows %s as %s', (value, expected) => {
    expect(formatNumber(value)).toBe(expected);
  });
});

describe('Pakistan time', () => {
  it('moves to the next date at midnight in Pakistan', () => {
    expect(getISODateString(new Date('2026-12-23T18:59:59Z'))).toBe(
      '2026-12-23'
    );
    expect(getISODateString(new Date('2026-12-23T19:00:00Z'))).toBe(
      '2026-12-24'
    );
  });

  it('renders UTC timestamps in Pakistan time', () => {
    expect(formatTimestamp('2026-12-23T20:30:00.123456+00:00')).toBe(
      '24 Dec 2026, 01:30'
    );
  });
});
