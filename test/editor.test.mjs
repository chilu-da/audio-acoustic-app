import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PARAMS } from '../src/types/index.ts';
import { reflectParams, subscribe, getSnapshot, connectEditor, editParams } from '../src/ui/parameterStore.ts';

test('restoring a session updates the editor without reprocessing; editing preserves all other effects', () => {
  let changes = 0, applied;
  const unsubscribe = subscribe(() => changes++);
  connectEditor(value => { applied = value; });
  const previous = structuredClone(DEFAULT_PARAMS);
  previous.equalizer.bands[1000] = 7;
  reflectParams(previous);
  assert.equal(getSnapshot().equalizer.bands[1000], 7);
  assert.equal(applied, undefined);
  editParams({ delay: { ...previous.delay, rightDelay: 8.5 } });
  assert.equal(applied.delay.rightDelay, 8.5);
  assert.equal(applied.equalizer.bands[1000], 7);
  assert.deepEqual(applied.spatial, previous.spatial);
  assert.equal(previous.delay.rightDelay, 1);
  assert.equal(changes, 2);
  unsubscribe();
  reflectParams(DEFAULT_PARAMS);
  assert.equal(changes, 2);
});
