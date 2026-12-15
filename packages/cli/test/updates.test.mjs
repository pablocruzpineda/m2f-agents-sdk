// Runs against the built CLI (npm test builds first).
// The update commands, end to end against a local stub of the API: the request each one sends.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { buildUpdate, enabledFlag, numberFlag } = require('../dist/updates.js');
const CLI = path.join(path.dirname(new URL(import.meta.url).pathname), '../dist/index.js');

test('buildUpdate: --from fields, then flags (which win); left-out flags are not sent', () => {
    assert.deepEqual(buildUpdate({ name: 'A', toolsConfig: { mcp: { servers: [] } } }, { name: 'B', description: undefined }),
        { name: 'B', toolsConfig: { mcp: { servers: [] } } });
    assert.deepEqual(buildUpdate(undefined, { status: 'inactive' }), { status: 'inactive' });
    assert.throws(() => buildUpdate(undefined, { name: undefined }), /Nothing to change/);
    assert.throws(() => buildUpdate([1], {}), /JSON object/);
    assert.throws(() => buildUpdate('x', {}), /JSON object/);
});

test('number and enable flags', () => {
    assert.equal(numberFlag(undefined, '--t'), undefined);
    assert.equal(numberFlag('0.4', '--t'), 0.4);
    assert.throws(() => numberFlag('abc', '--t'), /--t must be a number/);
    assert.equal(enabledFlag(true, undefined), true);
    assert.equal(enabledFlag(undefined, true), false);
    assert.equal(enabledFlag(undefined, undefined), undefined);
    assert.throws(() => enabledFlag(true, true), /not both/);
});

// ── The commands against a stub API ──
let server; let base; const seen = [];
const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'm2f-cli-test-'));

before(async () => {
    server = http.createServer((req, res) => {
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
            seen.push({ method: req.method, url: req.url, body: body ? JSON.parse(body) : undefined });
            const id = req.url.split('/')[2] || 'x';
            const payload = req.method === 'DELETE' || req.url.endsWith('/devices/dev1') ? null
                : { id, title: 'Nuevo título', agent: { id }, crew: { id }, device: { id }, task: { id } };
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 200, message: 'ok', payload }));
        });
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); fs.rmSync(tmpHome, { recursive: true, force: true }); });

function m2f(...args) {
    return new Promise((resolve) => {
        execFile('node', [CLI, ...args], { env: { ...process.env, HOME: tmpHome, M2F_API_KEY: 'rest_test', M2F_BASE_URL: base } },
            (error, stdout, stderr) => resolve({ code: error ? error.code : 0, stdout, stderr }));
    });
}
const last = () => seen[seen.length - 1];

test('agents update: flags and --from (e.g. turning conversation context on) in one PATCH', async () => {
    const file = path.join(tmpHome, 'agent.json');
    fs.writeFileSync(file, JSON.stringify({ toolsConfig: { mcp: { servers: [{ name: 'n8n', configType: 'json', jsonConfig: '{}', conversationContext: true }] } } }));
    const r = await m2f('agents', 'update', 'ag1', '--from', file, '--name', 'Sofía', '--temperature', '0.3', '--status', 'inactive', '--json');
    assert.equal(r.code, 0, r.stderr);
    assert.equal(last().method, 'PATCH');
    assert.equal(last().url, '/agents/ag1');
    assert.deepEqual(last().body, {
        toolsConfig: { mcp: { servers: [{ name: 'n8n', configType: 'json', jsonConfig: '{}', conversationContext: true }] } },
        name: 'Sofía', temperature: 0.3, status: 'inactive',
    });
});

test('agents update: refuses an empty change or a bad status, without calling the API', async () => {
    const before = seen.length;
    assert.notEqual((await m2f('agents', 'update', 'ag1')).code, 0);
    assert.notEqual((await m2f('agents', 'update', 'ag1', '--status', 'paused')).code, 0);
    assert.equal(seen.length, before);
});

test('crews update, assign-device and unassign-device', async () => {
    assert.equal((await m2f('crews', 'update', 'cr1', '--description', 'Ventas', '--json')).code, 0);
    assert.equal(last().url, '/crews/cr1');
    assert.deepEqual(last().body, { description: 'Ventas' });
    const a = await m2f('crews', 'assign-device', 'cr1', 'dev1');
    assert.equal(a.code, 0, a.stderr);
    assert.deepEqual([last().method, last().url], ['POST', '/crews/cr1/devices/dev1']);
    const u = await m2f('crews', 'unassign-device', 'cr1', 'dev1');
    assert.equal(u.code, 0, u.stderr);
    assert.deepEqual([last().method, last().url], ['DELETE', '/crews/cr1/devices/dev1']);
});

test('devices update', async () => {
    assert.equal((await m2f('devices', 'update', 'd1', '--name', 'Ventas MX', '--json')).code, 0);
    assert.equal(last().url, '/devices/d1');
    assert.deepEqual(last().body, { name: 'Ventas MX' });
});

test('tasks get and update', async () => {
    assert.equal((await m2f('tasks', 'get', 't1')).code, 0);
    assert.deepEqual([last().method, last().url], ['GET', '/scheduled-tasks/t1']);
    assert.equal((await m2f('tasks', 'update', 't1', '--cron', '0 9 * * 1', '--timezone', 'America/Mexico_City', '--disable')).code, 0);
    assert.equal(last().url, '/scheduled-tasks/t1');
    assert.deepEqual(last().body, { scheduleType: 'cron', cronExpression: '0 9 * * 1', timezone: 'America/Mexico_City', enabled: false });
    const before = seen.length;
    assert.notEqual((await m2f('tasks', 'update', 't1', '--cron', '* * * * *', '--interval', '1000')).code, 0);
    assert.equal(seen.length, before);
});

test('artifacts rename', async () => {
    const r = await m2f('artifacts', 'rename', 'art1', 'Nuevo título');
    assert.equal(r.code, 0, r.stderr);
    assert.equal(last().url, '/artifacts/art1');
    assert.deepEqual(last().body, { title: 'Nuevo título' });
    assert.match(r.stdout, /renamed to "Nuevo título"/);
});
