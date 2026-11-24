// Runs against the built CLI (npm test builds first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { parseFields, isoDate, catalogueFilter, collect, catalogueCell, budgetOf, analysisLine, withOptions, crossLines, monthLines, withEmpty, othersLines } = createRequire(import.meta.url)('../dist/knowledgeArgs.js');

test('--field "name:description" becomes the field the API expects', () => {
  assert.deepEqual(parseFields(['motivo:por qué no compró', 'producto', ' : vacío', 'hora: a qué hora: exacta']), [
    { name: 'motivo', description: 'por qué no compró' },
    { name: 'producto' },
    { name: 'hora', description: 'a qué hora: exacta' },
  ]);
  assert.deepEqual(parseFields(undefined), []);
});

test('dates are sent as ISO with an offset; a bare day is midnight UTC', () => {
  assert.equal(isoDate('2026-11-01', '--from'), '2026-11-01T00:00:00.000Z');
  assert.equal(isoDate('2026-11-01T15:30:00-06:00', '--to'), '2026-11-01T21:30:00.000Z');
  assert.equal(isoDate(undefined, '--from'), undefined);
  assert.throws(() => isoDate('ayer', '--from'), /--from must be a date/);
});

test('--missing and --found map to in_catalogue, never both', () => {
  assert.equal(catalogueFilter({ missing: true }), false);
  assert.equal(catalogueFilter({ found: true }), true);
  assert.equal(catalogueFilter({}), undefined);
  assert.throws(() => catalogueFilter({ missing: true, found: true }), /not both/);
});

test('repeatable options collect in order', () => {
  assert.deepEqual(collect('b', collect('a', [])), ['a', 'b']);
});

test('the catalogue column says yes / close with why / NO, and nothing without --compare', () => {
  assert.equal(catalogueCell(undefined), '');
  assert.equal(catalogueCell({ match: 'yes', products: [{ name: 'A-1' }], why: 'same' }), 'yes A-1');
  assert.equal(catalogueCell({ match: 'close', products: [{ name: 'A-2' }], why: 'size 42, not 44' }), 'close A-2 — size 42, not 44');
  assert.equal(catalogueCell({ match: 'no', products: [], why: null }), 'NO');
  assert.equal(catalogueCell({ match: 'unknown', products: [], why: null }), '?');
});

test('--budget is a positive number of USD', () => {
  assert.equal(budgetOf(undefined), undefined);
  assert.equal(budgetOf('0.50'), 0.5);
  assert.throws(() => budgetOf('0'), /above 0/);
  assert.throws(() => budgetOf('cinco'), /above 0/);
});

test('a background analysis prints as one line with its batches and real spend', () => {
  assert.equal(
    analysisLine({ id: 'an_1', status: 'running', estimate: { usd: 0.11 }, progress: { batches_done: 12, batches_total: 30, spent_usd: 0.0412 } }),
    'an_1 running · batch 12/30 · USD 0.0412 of ~0.11',
  );
  assert.equal(analysisLine({ id: 'an_2', status: 'running', progress: {}, cancel_requested: true }), 'an_2 running (cancel requested) · USD 0');
});

test('--options gives a --field its only values; it must name a --field and have values', () => {
  const fields = parseFields(['motivo', 'marca:marca que buscaba']);
  assert.deepEqual(withOptions(fields, ['marca=BMW| Audi |Otro']), [
    { name: 'motivo' },
    { name: 'marca', description: 'marca que buscaba', options: ['BMW', 'Audi', 'Otro'] },
  ]);
  assert.deepEqual(withOptions(fields, []), fields);
  assert.throws(() => withOptions(fields, ['color=rojo|azul']), /not one of the --field names/);
  assert.throws(() => withOptions(fields, ['marca']), /--options goes like/);
});

test('the cross table and the monthly counts print one line per answer', () => {
  const cross = {
    by: 'marca', columns: [{ value: 'BMW', items: 2 }], without_value: 1,
    tables: { motivo: [{ value: 'Servicio caro', items: 3, by: [{ value: 'BMW', items: 2 }, { value: 'Audi', items: 1 }] }] },
  };
  assert.deepEqual(crossLines(cross), ['', 'motivo × marca:', '  3  Servicio caro — BMW 2, Audi 1', '  (1 items named no marca)']);
  assert.deepEqual(crossLines(undefined), []);
  const byMonth = {
    months: [{ month: '2026-09', items: 2 }, { month: '2026-10', items: 3 }], undated: 0,
    fields: { necesidad: [{ value: 'Híbrido', items: 4, months: [{ month: '2026-09', items: 1 }, { month: '2026-10', items: 3 }] }] },
  };
  assert.deepEqual(monthLines(byMonth), ['', 'necesidad by month (2026-09  2026-10):', '  1 → 3  Híbrido']);
});

test('--empty marks which of a field\'s options mean "nothing to count"', () => {
  const fields = withOptions([{ name: 'fault' }, { name: 'zone' }], ['fault=No internet|Not reported|Other']);
  assert.deepEqual(withEmpty(fields, ['fault=not reported'])[0], { name: 'fault', options: ['No internet', 'Not reported', 'Other'], empty: ['not reported'] });
  assert.throws(() => withEmpty(fields, ['zone=None']), /has no --options/);
  assert.throws(() => withEmpty(fields, ['fault=Nothing']), /is not one of its --options/);
  assert.throws(() => withEmpty(fields, ['fault']), /--empty goes like/);
});

test('what the catch-all held prints one line per field', () => {
  assert.deepEqual(othersLines({ reason: [{ value: 'shipping', items: 3 }, { value: 'sizes', items: 2 }], other: [] }),
    ['Inside the catch-all · reason: shipping (3), sizes (2)']);
  assert.deepEqual(othersLines(undefined), []);
});
