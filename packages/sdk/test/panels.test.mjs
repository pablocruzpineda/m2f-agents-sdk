// Runs against the built package (npm test builds first), so it covers what gets published.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { M2FClient, M2FError, verifyPanelWebhook } from '../dist/esm/index.js';

const signed = (secret, timestamp, body) => `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
const now = () => String(Math.floor(Date.now() / 1000));

function clientWith(respond) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : undefined, apiKey: init.headers['x-api-key'] });
    const { status = 200, json } = respond(calls.at(-1));
    return new Response(JSON.stringify(json), { status, headers: { 'Content-Type': 'application/json' } });
  };
  return { m2f: new M2FClient({ apiKey: 'rest_test', baseUrl: 'http://api.test/api/v1', fetch }), calls };
}

test('subscribe PUTs the url and returns the subscription', async () => {
  const subscription = { deviceId: 'dev1', url: 'https://crm.example/hook', secret: 'whsec_abc', events: ['message.received'], mode: 'inbox', agent: null };
  const { m2f, calls } = clientWith(() => ({ json: { status: 200, payload: subscription } }));
  assert.deepEqual(await m2f.panels.subscribe('dev1', 'https://crm.example/hook'), subscription);
  assert.deepEqual(calls[0], { url: 'http://api.test/api/v1/panels/devices/dev1/webhook', method: 'PUT', body: { url: 'https://crm.example/hook' }, apiKey: 'rest_test' });
});

test('getSubscription returns null when the device has none', async () => {
  const { m2f, calls } = clientWith(() => ({ json: { status: 200, payload: null } }));
  assert.equal(await m2f.panels.getSubscription('dev1'), null);
  assert.equal(calls[0].method, 'GET');
});

test('unsubscribe DELETEs the subscription', async () => {
  const { m2f, calls } = clientWith(() => ({ json: { status: 200, payload: null } }));
  await m2f.panels.unsubscribe('dev1');
  assert.deepEqual([calls[0].method, calls[0].url], ['DELETE', 'http://api.test/api/v1/panels/devices/dev1/webhook']);
});

test('sendMessage posts the message and hands back the gateway answer', async () => {
  const { m2f, calls } = clientWith(() => ({ status: 201, json: { status: 201, message: 'Message sent successfully', payload: { key: { id: 'WAMID1' } } } }));
  const result = await m2f.panels.sendMessage('dev1', { phoneNumber: '5215512345678', message: 'hola' });
  assert.deepEqual(result, { messageType: 'text', payload: { key: { id: 'WAMID1' } } });
  assert.deepEqual(calls[0].body, { phoneNumber: '5215512345678', message: 'hola' });
});

test('a refused send surfaces as M2FError with the server status', async () => {
  const { m2f } = clientWith(() => ({ status: 409, json: { status: 409, message: 'More than 24 hours have passed', code: 'OUTSIDE_24H_WINDOW' } }));
  await assert.rejects(m2f.panels.sendMessage('dev1', { phoneNumber: '1', message: 'x' }), (e) => e instanceof M2FError && e.status === 409);
});

test('listGroups GETs the groups of the device and returns them as they come', async () => {
  const list = { me: { jid: '5214426094235@s.whatsapp.net', phone: '5214426094235', lid: '111@lid' }, groups: [{ jid: '120363025246125486@g.us', name: 'Cliente A', size: 2, participants: [{ jid: '111@lid', lid: '111@lid', phone: '5214426094235', admin: null }] }] };
  const { m2f, calls } = clientWith(() => ({ json: { status: 200, payload: list } }));
  assert.deepEqual(await m2f.panels.listGroups('dev1'), list);
  assert.deepEqual([calls[0].method, calls[0].url], ['GET', 'http://api.test/api/v1/panels/devices/dev1/groups']);
});

test('sendGroupMessage posts the text to the URL-encoded group id', async () => {
  const { m2f, calls } = clientWith(() => ({ status: 201, json: { status: 201, payload: { groupJid: '120363025246125486@g.us', messageId: 'WAMSG1' } } }));
  assert.deepEqual(await m2f.panels.sendGroupMessage('dev1', '120363025246125486@g.us', 'Hola'), { groupJid: '120363025246125486@g.us', messageId: 'WAMSG1' });
  assert.deepEqual([calls[0].method, calls[0].url, calls[0].body], ['POST', 'http://api.test/api/v1/panels/devices/dev1/groups/120363025246125486%40g.us/messages', { message: 'Hola' }]);
});

test('sendGroupMessage posts media params as they are', async () => {
  const { m2f, calls } = clientWith(() => ({ status: 201, json: { status: 201, payload: { groupJid: '1@g.us', messageId: 'WAMEDIA1' } } }));
  const image = { messageType: 'image', mediaUrl: 'https://cdn.example.com/r.png', mimeType: 'image/png', message: 'Reporte' };
  const audio = { messageType: 'audio', mediaData: 'T2dnUw==' };
  assert.equal((await m2f.panels.sendGroupMessage('dev1', '1@g.us', image)).messageId, 'WAMEDIA1');
  await m2f.panels.sendGroupMessage('dev1', '1@g.us', audio);
  assert.deepEqual(calls.map((call) => call.body), [image, audio]);
});

test('setGroupTyping posts typing (and seconds when given) to the group', async () => {
  const { m2f, calls } = clientWith(() => ({ status: 202, json: { status: 202, payload: { groupJid: '1@g.us', typing: true, seconds: 20 } } }));
  assert.deepEqual(await m2f.panels.setGroupTyping('dev1', '1@g.us', true), { groupJid: '1@g.us', typing: true, seconds: 20 });
  await m2f.panels.setGroupTyping('dev1', '1@g.us', true, 8);
  await m2f.panels.setGroupTyping('dev1', '1@g.us', false);
  assert.deepEqual(calls.map((call) => [call.method, call.url, call.body]), [
    ['POST', 'http://api.test/api/v1/panels/devices/dev1/groups/1%40g.us/typing', { typing: true }],
    ['POST', 'http://api.test/api/v1/panels/devices/dev1/groups/1%40g.us/typing', { typing: true, seconds: 8 }],
    ['POST', 'http://api.test/api/v1/panels/devices/dev1/groups/1%40g.us/typing', { typing: false }],
  ]);
});

test('a group the number is not in, or a Cloud API number, surfaces as M2FError', async () => {
  const notMember = clientWith(() => ({ status: 404, json: { status: 404, message: 'This number is not a member of that group' } }));
  await assert.rejects(notMember.m2f.panels.sendGroupMessage('dev1', '1@g.us', 'x'), (e) => e instanceof M2FError && e.status === 404);
  const cloud = clientWith(() => ({ status: 409, json: { status: 409, message: 'Groups are only available on numbers linked by QR' } }));
  await assert.rejects(cloud.m2f.panels.listGroups('dev1'), (e) => e instanceof M2FError && e.status === 409);
});

test('pausing and resuming an agent sets its status', async () => {
  const { m2f, calls } = clientWith(() => ({ json: { status: 200, payload: { agent: { id: 'ag1', name: 'Ventas', status: 'inactive' } } } }));
  await m2f.agents.pause('ag1');
  await m2f.agents.resume('ag1');
  assert.deepEqual(calls.map((call) => [call.method, call.url, call.body]), [
    ['PATCH', 'http://api.test/api/v1/agents/ag1', { status: 'inactive' }],
    ['PATCH', 'http://api.test/api/v1/agents/ag1', { status: 'active' }],
  ]);
});

test('verifyPanelWebhook accepts a genuine delivery and nothing else', async () => {
  const secret = 'whsec_test';
  const body = JSON.stringify({ type: 'message.received', deviceId: 'dev1' });
  const timestamp = now();
  const signature = signed(secret, timestamp, body);

  assert.equal(await verifyPanelWebhook({ secret, body, signature, timestamp }), true);
  assert.equal(await verifyPanelWebhook({ secret, body: body + ' ', signature, timestamp }), false, 'tampered body');
  assert.equal(await verifyPanelWebhook({ secret: 'whsec_other', body, signature, timestamp }), false, 'wrong secret');
  // Change the last character to one it is not (it may already be '0', and then the signature would still be right).
  const wrong = signature.slice(0, -1) + (signature.at(-1) === '0' ? '1' : '0');
  assert.equal(await verifyPanelWebhook({ secret, body, signature: wrong, timestamp }), false, 'wrong signature');
  assert.equal(await verifyPanelWebhook({ secret, body, signature: null, timestamp }), false, 'missing signature');
  assert.equal(await verifyPanelWebhook({ secret, body, signature, timestamp: 'abc' }), false, 'malformed timestamp');
});

test('verifyPanelWebhook rejects replays outside the tolerance', async () => {
  const secret = 'whsec_test';
  const body = '{}';
  const old = String(Math.floor(Date.now() / 1000) - 3600);
  assert.equal(await verifyPanelWebhook({ secret, body, signature: signed(secret, old, body), timestamp: old }), false);
  assert.equal(await verifyPanelWebhook({ secret, body, signature: signed(secret, old, body), timestamp: old, toleranceSeconds: 7200 }), true);
});

test('the CommonJS build exposes the same surface', async () => {
  const cjs = createRequire(import.meta.url)('../dist/cjs/index.js');
  assert.equal(typeof cjs.verifyPanelWebhook, 'function');
  assert.equal(typeof new cjs.M2FClient({ apiKey: 'rest_x' }).panels.subscribe, 'function');
  const timestamp = now();
  assert.equal(await cjs.verifyPanelWebhook({ secret: 's', body: 'b', signature: signed('s', timestamp, 'b'), timestamp }), true);
});
