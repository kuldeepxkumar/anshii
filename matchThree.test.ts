import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allMomentsComplete,
  computeScoreGain,
  computeStars,
  findHintOnGrid,
  findMatchesOnGrid,
} from './matchThree';
import { LEVELS } from '../data/moments';

test('findMatchesOnGrid detects horizontal and vertical runs of 3+', () => {
  const grid = [
    [0, 0, 0, 1],
    [2, 3, 1, 2],
    [2, 1, 3, 2],
    [2, 3, 1, 0],
  ];
  const matches = findMatchesOnGrid(grid);
  assert.equal(matches.length, 6);
});

test('findHintOnGrid finds a valid swap', () => {
  const grid = [
    [0, 1, 0, 0],
    [2, 0, 3, 1],
    [3, 2, 1, 3],
    [1, 3, 2, 0],
  ];
  const hint = findHintOnGrid(grid);
  assert.ok(hint !== null);
  assert.deepEqual(hint, [
    { r: 0, c: 0 },
    { r: 0, c: 1 },
  ]);
});

test('computeScoreGain and computeStars match level progression rules', () => {
  assert.equal(computeScoreGain(3, 1), 30);
  assert.equal(computeScoreGain(4, 2), 70);
  assert.equal(computeStars(false, 5, 25), 0);
  assert.equal(computeStars(true, 10, 25), 3);
  assert.equal(computeStars(true, 5, 25), 2);
  assert.equal(computeStars(true, 2, 25), 1);
});

test('allMomentsComplete requires > 0 stars on all 10 levels', () => {
  assert.equal(allMomentsComplete({ unlocked: 10, stars: [3, 3, 3, 3, 3, 3, 3, 3, 3] }, LEVELS), false);
  assert.equal(allMomentsComplete({ unlocked: 10, stars: [1, 2, 3, 1, 2, 3, 1, 2, 3, 1] }, LEVELS), true);
});
