// Conversation graphs and the search options (runs against the built package).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { M2FClient } from '../dist/esm/index.js';

function clientWith(payload = {}) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push([init.method, url.replace('http://api.test/api/v1', ''), init.body ? JSON.parse(init.body) : undefined]);
    return new Response(JSON.stringify({ status: 200, payload }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  return { m2f: new M2FClient({ apiKey: 'rest_test', baseUrl: 'http://api.test/api/v1', fetch }), calls };
}

test('query() is unchanged: the same request, facts only', async () => {
  const { m2f, calls } = clientWith({ query: 'q', results: [{ fact: 'f' }], entities: [{ name: 'e' }] });
  assert.deepEqual(await m2f.knowledge.query('horario'), [{ fact: 'f' }]);
  assert.deepEqual(calls, [['POST', '/knowledge/query', { query: 'horario', num_results: 10 }]]);
});

test('search() sends the options it is given and returns everything', async () => {
  const payload = { query: 'q', results: [], entities: [{ name: 'Laura · 3fa2' }], passages: [], communities: [] };
  const { m2f, calls } = clientWith(payload);
  assert.deepEqual(await m2f.knowledge.search('precio', { focus: 'Laura', validFrom: '2026-11-01T00:00:00Z', validTo: '2026-11-30T00:00:00Z' }), payload);
  await m2f.knowledge.search('precio', { asOf: '2026-05-01T00:00:00Z', numResults: 5 });
  assert.deepEqual(calls, [
    ['POST', '/knowledge/query', { query: 'precio', num_results: 10, focus: 'Laura', valid_from: '2026-11-01T00:00:00Z', valid_to: '2026-11-30T00:00:00Z' }],
    ['POST', '/knowledge/query', { query: 'precio', num_results: 5, as_of: '2026-05-01T00:00:00Z' }],
  ]);
});

test('conversationsOf(agentId) aims every call at that agent\'s conversation graph', async () => {
  const { m2f, calls } = clientWith({});
  const conv = m2f.knowledge.conversationsOf('ag1');
  await conv.analyze({ question: '¿Por qué no compraron?', fields: [{ name: 'motivo' }], validFrom: '2026-11-01T00:00:00Z', maxItems: 40, dryRun: true });
  await conv.mentions({ entityType: 'Need', compareWith: 'agent', inCatalogue: false, limit: 10 });
  await conv.search('envío');
  await conv.pushThreads([{ thread_id: 't1', contact: '5213312345678@s.whatsapp.net', messages: [{ role: 'contact', text: 'hola', at: '2026-11-03T15:00:00Z' }] }]);
  await conv.forgetContact(['5213312345678@s.whatsapp.net']);
  const q = '?agentId=ag1&graph=conversations';
  assert.deepEqual(calls, [
    ['POST', `/knowledge/analyze${q}`, { question: '¿Por qué no compraron?', fields: [{ name: 'motivo' }], valid_from: '2026-11-01T00:00:00Z', max_items: 40, dry_run: true }],
    ['POST', `/knowledge/mentions${q}`, { entity_type: 'Need', limit: 10, compare_with: 'agent', in_catalogue: false }],
    ['POST', `/knowledge/query${q}`, { query: 'envío', num_results: 10 }],
    ['POST', `/knowledge/conversations/threads${q}`, { threads: [{ thread_id: 't1', contact: '5213312345678@s.whatsapp.net', messages: [{ role: 'contact', text: 'hola', at: '2026-11-03T15:00:00Z' }] }] }],
    ['POST', `/knowledge/conversations/contacts/forget${q}`, { identifiers: ['5213312345678@s.whatsapp.net'] }],
  ]);
});

test('analyze and mentions work on the shared graph too, sending only what was given', async () => {
  const { m2f, calls } = clientWith({});
  await m2f.knowledge.analyze({ question: 'Problemas comunes en proyectos', fields: [{ name: 'problema', description: 'qué problema' }] });
  await m2f.knowledge.mentions();
  assert.deepEqual(calls, [
    ['POST', '/knowledge/analyze', { question: 'Problemas comunes en proyectos', fields: [{ name: 'problema', description: 'qué problema' }] }],
    ['POST', '/knowledge/mentions', {}],
  ]);
});

test('a catalogue check gets a longer timeout; a plain count keeps the client default', async () => {
  // The server answers after 120 ms; the client default is 50 ms.
  const slow = async (_url, init) => new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(new Response(JSON.stringify({ status: 200, payload: { results: [] } }), { status: 200, headers: { 'Content-Type': 'application/json' } })), 120);
    init.signal?.addEventListener('abort', () => { clearTimeout(t); reject(Object.assign(new Error('aborted'), { name: 'AbortError' })); });
  });
  const m2f = new M2FClient({ apiKey: 'rest_test', baseUrl: 'http://api.test/api/v1', fetch: slow, timeoutMs: 50 });
  await assert.rejects(m2f.knowledge.mentions({ entityType: 'Need' }), /timed out after 50ms/);
  assert.deepEqual(await m2f.knowledge.mentions({ entityType: 'Need', compareWith: 'agent' }), { results: [] });
});

test('background analyses: start sends background and the budget, and get/cancel/wait follow the same graph', async () => {
  const states = [{ id: 'an_1', status: 'running' }, { id: 'an_1', status: 'running' }, { id: 'an_1', status: 'done', result: { analyzed: 3 } }];
  const calls = [];
  const fetch = async (url, init) => {
    calls.push([init.method, url.replace('http://api.test/api/v1', ''), init.body ? JSON.parse(init.body) : undefined]);
    const payload = url.includes('/knowledge/analyze') ? { id: 'an_1', status: 'queued' } : (url.includes('/cancel') ? { id: 'an_1', status: 'running', cancel_requested: true } : states.shift());
    return new Response(JSON.stringify({ status: 200, payload }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const conv = new M2FClient({ apiKey: 'rest_test', baseUrl: 'http://api.test/api/v1', fetch }).knowledge.conversationsOf('ag1');
  const started = await conv.startAnalysis({ question: '¿Por qué no compraron?', fields: [{ name: 'motivo' }], maxItems: 2000, budgetUsd: 0.5 });
  assert.equal(started.id, 'an_1');
  const polled = [];
  const ended = await conv.waitForAnalysis('an_1', { intervalMs: 1, onPoll: (s) => polled.push(s.status) });
  assert.equal(ended.status, 'done');
  assert.deepEqual(polled, ['running', 'running', 'done']);
  assert.equal((await conv.cancelAnalysis('an_1')).cancel_requested, true);
  const q = '?agentId=ag1&graph=conversations';
  assert.deepEqual(calls[0], ['POST', `/knowledge/analyze${q}`, { question: '¿Por qué no compraron?', fields: [{ name: 'motivo' }], max_items: 2000, budget_usd: 0.5, background: true }]);
  assert.deepEqual(calls[1].slice(0, 2), ['GET', `/knowledge/analyses/an_1${q}`]);
  assert.deepEqual(calls.at(-1).slice(0, 2), ['POST', `/knowledge/analyses/an_1/cancel${q}`]);
});

test('patterns: field options, crossBy and byMonth are sent as the API names them, in both modes', async () => {
  const { m2f, calls } = clientWith({ id: 'an_1', status: 'queued' });
  const fields = [{ name: 'motivo' }, { name: 'marca', options: ['BMW', 'Audi', 'Otro'] }];
  await m2f.knowledge.analyze({ question: '¿Por qué no compraron?', fields, crossBy: 'marca', byMonth: true });
  await m2f.knowledge.startAnalysis({ question: '¿Por qué no compraron?', fields, crossBy: 'marca' });
  assert.deepEqual(calls, [
    ['POST', '/knowledge/analyze', { question: '¿Por qué no compraron?', fields, cross_by: 'marca', by_month: true }],
    ['POST', '/knowledge/analyze', { question: '¿Por qué no compraron?', fields, cross_by: 'marca', background: true }],
  ]);
});

test('a field\'s empty options travel with it, exactly as given', async () => {
  const { m2f, calls } = clientWith({});
  const fields = [{ name: 'falla', options: ['Sin Internet', 'Sin falla reportada', 'Otro'], empty: ['Sin falla reportada'] }];
  await m2f.knowledge.conversationsOf('ag1').analyze({ question: '¿Qué fallas reportan?', fields });
  assert.deepEqual(calls[0][2].fields, fields);
});
