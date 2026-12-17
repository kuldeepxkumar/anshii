import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildForeverHref,
  buildUniverseReturnHref,
  FOREVER_ROUTE_PATH,
  isForeverPathname,
  normalizePathname,
  shouldStartAtDoors,
} from './foreverRoute.ts';

describe('foreverRoute navigation helpers', () => {
  it('recognizes /our-forever with or without trailing slash', () => {
    assert.equal(normalizePathname(''), '/');
    assert.equal(normalizePathname('/our-forever/'), FOREVER_ROUTE_PATH);
    assert.equal(isForeverPathname('/our-forever'), true);
    assert.equal(isForeverPathname('/our-forever/'), true);
    assert.equal(isForeverPathname('/'), false);
    assert.equal(isForeverPathname('/index.html'), false);
  });

  it('builds /our-forever and return URLs cleanly', () => {
    assert.equal(buildForeverHref(''), '/our-forever');
    assert.equal(buildForeverHref('?autostart=1'), '/our-forever?autostart=1');
    assert.equal(buildUniverseReturnHref('/?autostart=1', ''), '/?autostart=1');
    assert.equal(buildUniverseReturnHref('/our-forever', '?autostart=1'), '/?autostart=1#doors');
    assert.equal(buildUniverseReturnHref(undefined, ''), '/#doors');
  });

  it('detects when root should jump directly to #doors', () => {
    assert.equal(shouldStartAtDoors('/', '#doors', null), true);
    assert.equal(shouldStartAtDoors('/', '', { scrollToDoors: true }), true);
    assert.equal(shouldStartAtDoors('/our-forever', '#doors', { scrollToDoors: true }), false);
    assert.equal(shouldStartAtDoors('/', '', null), false);
  });
});
