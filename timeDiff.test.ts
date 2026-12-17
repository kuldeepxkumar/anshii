import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTimeDiff, computeTotalDays } from './timeDiff';

test('computeTimeDiff returns zeros before start date', () => {
  const start = new Date('2026-03-16T00:00:00');
  const before = new Date('2026-03-15T23:59:59');
  assert.deepEqual(computeTimeDiff(start, before), {
    Years: 0,
    Months: 0,
    Days: 0,
    Hours: 0,
    Minutes: 0,
    Seconds: 0,
  });
  assert.equal(computeTotalDays(start, before), 0);
});

test('computeTimeDiff computes exact years, months, days, hours, minutes, seconds', () => {
  const start = new Date('2026-03-16T00:00:00');
  const later = new Date('2027-05-20T04:05:06');
  assert.deepEqual(computeTimeDiff(start, later), {
    Years: 1,
    Months: 2,
    Days: 4,
    Hours: 4,
    Minutes: 5,
    Seconds: 6,
  });
});

test('computeTotalDays computes full elapsed days', () => {
  const start = new Date('2026-03-16T00:00:00');
  const nineDaysLater = new Date('2026-03-25T12:00:00');
  assert.equal(computeTotalDays(start, nineDaysLater), 9);
});
