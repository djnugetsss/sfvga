import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { MessageChannel } from 'node:worker_threads';

const source = readFileSync(new URL('../../apps/mobile/public/firebase-messaging-sw.js', import.meta.url), 'utf8');
async function tap({ existing = true, acknowledge = true, data = { type: 'admin_registration_attention', eventId: 'event-1', registrationId: 'reg-1' } } = {}) {
  const calls = [];
  let click;
  const client = {
    url: 'https://preview.example/home',
    postMessage(message, ports) {
      calls.push(['message', message]);
      if (acknowledge) ports[0].postMessage('received');
      ports[0].close();
    },
    async navigate(url) { calls.push(['navigate', url]); },
    async focus() { calls.push(['focus']); },
  };
  const self = {
    location: { origin: 'https://preview.example' },
    addEventListener(name, handler) { if (name === 'notificationclick') click = handler; },
    clients: {
      async matchAll() { return existing ? [client] : []; },
      async openWindow(url) { calls.push(['open', url]); },
    },
  };
  vm.runInNewContext(source, { self, URL, MessageChannel, setTimeout: (fn) => setTimeout(fn, 30), clearTimeout, importScripts() {} });
  let finished;
  click({ stopImmediatePropagation() {}, notification: { close() {}, data: { FCM_MSG: { data } } }, waitUntil(promise) { finished = promise; } });
  await finished;
  return calls;
}

test('warm notification focuses and messages the existing app without reloading it', async () => {
  const calls = await tap();
  assert.deepEqual(calls.map(([name]) => name), ['focus', 'message']);
  assert.equal(calls[1][1].data.eventId, 'event-1');
});
test('an old app without a listener falls back to navigation', async () => {
  const calls = await tap({ acknowledge: false });
  assert.deepEqual(calls.map(([name]) => name), ['focus', 'message', 'navigate']);
  assert.match(calls[2][1], /^https:\/\/preview.example\/admin\?target=/);
});
test('cold notification opens its exact destination in a new app window', async () => {
  const calls = await tap({ existing: false });
  assert.equal(calls[0][0], 'open');
  assert.equal(new URL(calls[0][1]).searchParams.get('target'), '/events/event-1/registrations#registration-reg-1');
});

test('event reminder opens tickets for its event at the installed preview origin', async () => {
  const calls = await tap({ existing: false, data: { type: 'event_reminder', eventId: 'event one' } });
  assert.equal(calls[0][1], 'https://preview.example/tickets?focusEventId=event%20one');
});
