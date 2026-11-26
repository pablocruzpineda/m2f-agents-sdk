// Runs against the built CLI (npm test builds first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { groupSendParams, mimeFor } = createRequire(import.meta.url)('../dist/groupMedia.js');
const fakeRead = () => Buffer.from('ABC');

test('a plain message is a text, as before', () => {
  assert.deepEqual(groupSendParams('Hola', {}), { message: 'Hola' });
  assert.throws(() => groupSendParams('  ', {}), /Give a message/);
  assert.throws(() => groupSendParams(undefined, {}), /Give a message/);
});

test('a URL goes as mediaUrl, with the mime type from its extension and the message as caption', () => {
  assert.deepEqual(groupSendParams('Reporte', { image: 'https://cdn.example.com/r.png?v=1' }), {
    messageType: 'image', mediaUrl: 'https://cdn.example.com/r.png?v=1', message: 'Reporte', mimeType: 'image/png',
  });
  assert.deepEqual(groupSendParams(undefined, { video: 'https://x/v', mime: 'video/mp4' }), { messageType: 'video', mediaUrl: 'https://x/v', mimeType: 'video/mp4' });
});

test('a local file goes as base64; a document keeps its name', () => {
  assert.deepEqual(groupSendParams(undefined, { document: '/tmp/Cotización.pdf' }, fakeRead), {
    messageType: 'document', mediaData: 'QUJD', mimeType: 'application/pdf', fileName: 'Cotización.pdf',
  });
  assert.deepEqual(groupSendParams(undefined, { audio: './nota.ogg' }, fakeRead), { messageType: 'audio', mediaData: 'QUJD', mimeType: 'audio/ogg' });
});

test('audio needs no mime type; the rest do when the extension does not tell it; one file at a time', () => {
  assert.deepEqual(groupSendParams(undefined, { audio: 'https://x/nota' }), { messageType: 'audio', mediaUrl: 'https://x/nota' });
  assert.throws(() => groupSendParams(undefined, { image: 'https://x/noext' }), /--mime/);
  assert.throws(() => groupSendParams(undefined, { image: 'https://x/a.png', video: 'https://x/b.mp4' }), /only one/);
  assert.equal(mimeFor('https://x/a.JPG'), 'image/jpeg');
  assert.equal(mimeFor('informe.xlsx'), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
});
