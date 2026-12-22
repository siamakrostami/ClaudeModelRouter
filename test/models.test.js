import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FALLBACK, VERSIONS, availableFrom, exactModel, modelLabel, normalModel, parseModel, resolveModel, sameModel, sendable, storedModel, versionChoices } from '../src/core/models.js';

const ALL = ['default', 'sonnet', 'opus', 'haiku', 'fable', 'best', 'sonnet[1m]', 'opus[1m]', 'fable[1m]', 'opusplan'];
const row = options => ({ key: 'model', label: 'Model', kind: 'choice', value: 'default', options, provider: { kind: 'engine' }, isLocked: false });

test('availableFrom: every family the model row offers', () => {
  assert.deepEqual(availableFrom([row(ALL)]), ['fable', 'opus', 'sonnet', 'haiku']);
});

test('availableFrom: an account without Fable', () => {
  assert.deepEqual(availableFrom([{ key: 'theme', options: ['dark'] }, row(ALL.filter(o => !o.includes('fable')))]), ['opus', 'sonnet', 'haiku']);
});

test('availableFrom: a family counts when any option contains its name', () => {
  assert.deepEqual(availableFrom([row(['default', 'claude-opus-5[1m]', 'Sonnet'])]), ['opus', 'sonnet']);
});

test('availableFrom: unknown (null) when the row is missing, odd or names no family', () => {
  assert.equal(availableFrom([]), null);
  assert.equal(availableFrom([{ key: 'theme', options: ['dark'] }]), null);
  assert.equal(availableFrom([row(undefined)]), null);
  assert.equal(availableFrom([row(['default', 'best'])]), null);
  assert.equal(availableFrom([row([1, null, {}])]), null);
  assert.equal(availableFrom(null), null);
  assert.equal(availableFrom('rows'), null);
});

const table = [
  // model, available, expected
  ['fable', ['opus', 'sonnet', 'haiku'], 'opus'],
  ['fable', ['sonnet', 'haiku'], 'sonnet'],
  ['fable', ['haiku'], 'haiku'],
  ['opus', ['fable', 'sonnet', 'haiku'], 'sonnet'],
  ['opus', ['fable', 'haiku'], 'haiku'],
  ['opus', ['fable'], 'fable'],
  ['sonnet', ['fable', 'opus', 'haiku'], 'haiku'],
  ['sonnet', ['fable', 'opus'], 'opus'],
  ['sonnet', ['fable'], 'fable'],
  ['haiku', ['fable', 'opus', 'sonnet'], 'sonnet'],
  ['haiku', ['fable', 'opus'], 'opus'],
  ['haiku', ['fable'], 'fable'],
  ['fable', ['fable', 'opus'], 'fable'],
  ['haiku', ['haiku'], 'haiku'],
];
for (const [model, available, expected] of table) {
  test(`resolveModel(${model}, [${available}]) → ${expected}`, () => assert.equal(resolveModel(model, available), expected));
}

test('resolveModel: unknown availability or an unknown model changes nothing', () => {
  assert.equal(resolveModel('fable', null), 'fable');
  assert.equal(resolveModel('fable', undefined), 'fable');
  assert.equal(resolveModel('fable', []), 'fable');
  assert.equal(resolveModel('gpt', ['opus']), 'gpt');
});

test('FALLBACK lists every other family once per model', () => {
  for (const [m, order] of Object.entries(FALLBACK)) {
    assert.equal(new Set([m, ...order]).size, 4, m);
  }
});

test('resolveModel: a version stays when its family is available, else the fallback is a latest', () => {
  assert.equal(resolveModel('claude-opus-5-5', ['opus']), 'claude-opus-5-5');
  assert.equal(resolveModel('claude-fable-5-1', ['opus', 'sonnet']), 'opus');
});

for (const [text, family, version] of [
  ['opus', 'opus', ''],
  ['claude-opus-5-6[1m]', 'opus', '5.6'],
  ['claude-opus-5', 'opus', '5'],
  ['claude-opus-4-20250514', 'opus', '4'],
  ['us.anthropic.claude-haiku-4-5-20251001-v1:0', 'haiku', '4.5'],
  ['claude-haiku-4-5@20251001', 'haiku', '4.5'],
  ['claude-3-5-sonnet-20241022', 'sonnet', ''],
]) {
  test(`parseModel(${text})`, () => assert.deepEqual(parseModel(text), { family, version }));
}

test('every listed version round-trips through its id, its label and its typed name', () => {
  for (const [f, versions] of Object.entries(VERSIONS)) {
    for (const v of versions) {
      const id = normalModel(`${f}-${v}`);
      assert.equal(id, `claude-${f}-${v.replace('.', '-')}`);
      assert.equal(normalModel(id), id);
      assert.equal(normalModel(modelLabel(id)), id);
    }
    assert.equal(modelLabel(f), modelLabel(normalModel(`${f}-${versions[0]}`)));
  }
});

test('normalModel and storedModel accept only model names', () => {
  for (const bad of ['gpt', 'opus-5.5; rm', 'x opus', 'claude-opus-5-5-fast', '', null, {}]) {
    assert.equal(normalModel(bad), null);
    assert.equal(storedModel(bad), null);
  }
  assert.equal(normalModel('opus-9'), null);
  assert.equal(storedModel('claude-opus-9-1'), 'opus');
});

test('the latest follows the version seen answering', () => {
  const seen = { opus: '5.7' };
  assert.equal(modelLabel('opus', seen), 'Opus 5.7');
  assert.equal(exactModel('opus', seen), 'claude-opus-5-7');
  assert.equal(sendable('claude-opus-5-7', seen), 'opus');
  assert.equal(sendable('claude-opus-5-6', seen), 'claude-opus-5-6');
  assert.deepEqual(versionChoices('opus', seen).slice(0, 2), ['opus', 'claude-opus-5-6']);
  assert.equal(sameModel('opus', 'claude-opus-5-6'), true);
  assert.equal(sameModel('opus', 'claude-opus-5-6', seen), false);
  assert.equal(modelLabel('gpt'), '');
});
