import { Delta, SaleResponse, VendorResponse } from '@/types';

const PAKISTAN_TIME_ZONE = 'Asia/Karachi';

const LARGE_UNITS = [
  { size: 1e6, suffix: 'M' },
  { size: 1e9, suffix: 'B' },
  { size: 1e12, suffix: 'T' },
];

export function formatNumber(num: number) {
  const abs = Math.abs(num);
  const rounded = Math.round(abs);
  const sign = num < 0 && rounded > 0 ? '-' : '';
  if (rounded < 1e6) {
    return `${sign}${rounded.toLocaleString('en-PK')}`;
  }
  for (const { size, suffix } of LARGE_UNITS) {
    const scaled = (abs / size).toFixed(2);
    if (Number(scaled) < 1000) {
      return `${sign}${scaled}${suffix}`;
    }
  }
  return num.toFixed(0);
}

export function formatCurrency(num: number) {
  return (
    num
      .toFixed(0)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' rs'
  );
}

export function roundMoney(value: number) {
  return Math.round(Number((value * 100).toPrecision(15))) / 100;
}

export function getSaleAmounts({
  pricePerItem,
  quantity,
  debt,
  cost,
}: Pick<SaleResponse, 'pricePerItem' | 'quantity' | 'debt' | 'cost'>) {
  const total = roundMoney(pricePerItem * quantity);
  const amountPaid = roundMoney(total - debt);
  return { total, amountPaid, profit: roundMoney(amountPaid - cost) };
}

export function activeVendors(vendors: VendorResponse[]) {
  return vendors.filter((vendor) => !vendor.deleted);
}

export function upsertById<T extends { id: number }>(items: T[], item: T) {
  return items.some(({ id }) => id === item.id)
    ? items.map((current) => (current.id === item.id ? item : current))
    : [...items, item];
}

/**
 * Formats a stored `YYYY-MM-DD` date such as an item's purchase date. It is
 * parsed and printed in UTC because the value is a calendar day, not an
 * instant; local parsing shifts it a day in timezones west of UTC.
 */
export function formatCalendarDate(date: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

export function formatTimestamp(timestamp: string) {
  return new Date(timestamp).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: PAKISTAN_TIME_ZONE,
  });
}

export function getISODateString(date: Date) {
  return date.toLocaleDateString('sv-SE', { timeZone: PAKISTAN_TIME_ZONE });
}

export function injectDeltasWithUser(deltas: Delta[], firstUser: string) {
  let lastUser = firstUser;
  return deltas.map((delta) => {
    const changes = delta.changes.map((change) => {
      if (
        change.field === 'lastModifiedBy' &&
        typeof change.newValue === 'string'
      ) {
        lastUser = change.newValue;
      }
      return change;
    });
    return { ...delta, changes, lastModifiedBy: lastUser };
  });
}
