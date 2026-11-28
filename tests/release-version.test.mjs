import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateVersion } from '../scripts/release-version.ts';

test('feature, fix, breaking change, and legacy messages increment the correct part', () => {
  assert.equal(calculateVersion('1.0.0', ['feat: add discovery']), '1.1.0');
  assert.equal(calculateVersion('1.1.5', ['fix(player): repair autoplay']), '1.1.6');
  assert.equal(calculateVersion('1.1.5', ['feat!: replace storage format']), '2.0.0');
  assert.equal(calculateVersion('1.1.5', ['refactor(storage): change schema\n\nBREAKING CHANGE: old records need migration']), '2.0.0');
  assert.equal(calculateVersion('1.1.5', ['Improve popup spacing']), '1.1.6');
});

test('versions are reproducible and feature/major bumps reset lower numbers', () => {
  const messages = ['fix: first', 'feat: second', 'fix: third', 'feat!: fourth', 'fix: fifth'];
  assert.equal(calculateVersion('1.0.0', messages), '2.0.1');
  assert.equal(calculateVersion('1.0.0', messages), calculateVersion('1.0.0', messages));
  assert.equal(calculateVersion('1.0.0', []), '1.0.0');
});
