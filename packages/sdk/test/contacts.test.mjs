import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ContactsResource } from '../dist/esm/index.js';

const calls = [];
const http = { post: async (path, body) => { calls.push({ path, body }); return { payload: { complete: true } }; } };

test('a preview never carries confirm, and a deletion never carries dryRun', async () => {
  const contacts = new ContactsResource(http);
  await contacts.preview('+523312345678');
  await contacts.forget('+523312345678', { agentId: 'a1' });
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    { path: '/contacts/forget', body: { contact: '+523312345678', dryRun: true } },
    { path: '/contacts/forget', body: { contact: '+523312345678', agentId: 'a1', confirm: true } },
  ]);
});
