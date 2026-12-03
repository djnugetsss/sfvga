import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const member = readFileSync(new URL('../../apps/mobile/public/overlay-appearance.js', import.meta.url), 'utf8');
const admin = readFileSync(new URL('../../apps/admin-web/public/overlay-appearance.js', import.meta.url), 'utf8');
function setup(hasBody = true) {
  const handlers = new Map(), notices = [], state = { dialogs: [], frames: [], raf: 0 };
  function node(color = 'transparent', width = 390, height = 844, children = []) {
    return { style: {}, color, offsetWidth: width, offsetHeight: height, children, isConnected: true,
      getClientRects() { return this.hidden ? [] : [{}]; }, closest() { return this.hidden ? {} : null; } };
  }
  const body = node(), root = node(); let mutation;
  const document = { body: hasBody ? body : null, documentElement: root, currentScript: { dataset: {} }, head: { appendChild() {} },
    querySelector() { return null; }, createElement() { return {}; }, elementFromPoint() { throw Error('Must not rely on transformed hit testing'); },
    querySelectorAll(selector) { if (selector.startsWith('iframe')) return state.frames; return selector.includes('aria-modal') ? state.dialogs : []; } };
  const window = { addEventListener: (name, handler) => handlers.set(name, handler), webkit: { messageHandlers: { sfvgaAppearance: { postMessage: value => notices.push(value) } } } };window.parent = window;
  vm.runInNewContext(member, { window, document, location: { href: 'https://member.example/home' }, innerWidth: 390, innerHeight: 844, URL,
    MutationObserver: class { constructor(callback) { mutation = callback; } observe(target) { assert.equal(target, root); } },
    getComputedStyle: n => ({ visibility: n.hidden ? 'hidden' : 'visible', backgroundColor: n.style.backgroundColor === '#faf6ef' ? 'rgb(250, 246, 239)' : (n.style.backgroundColor ?? n.color) }),
    requestAnimationFrame() { state.raf++; return 1; }, cancelAnimationFrame() {} });
  return { state, notices, node, mutate: () => mutation(), handlers, body, root, document };
}
test('member and admin use exactly the same popup painter', () => assert.equal(member, admin));
test('detects a fading RN popup before role=dialog exists and paints without waiting for a frame', () => {
  const { state, node, mutate, notices, root } = setup();
  state.dialogs = [node('transparent',390,844,[node('transparent',390,844,[node('rgba(81, 53, 36, 0.45)')])])];
  mutate();assert.equal(root.style.backgroundColor, '#ae9f94');assert.equal(notices.at(-1).dimmed, true);assert.equal(state.raf, 0);
  state.dialogs = [];mutate();assert.equal(root.style.backgroundColor, '#faf6ef');assert.equal(notices.at(-1).dimmed, false);
});
test('fullscreen canvas stays cream through slide transitions and opaque RN shells never paint white', () => {
  const { state, node, mutate, root } = setup();
  const shell = node('rgb(255, 255, 255)');state.dialogs = [shell];mutate();assert.equal(shell.style.backgroundColor, '#faf6ef');assert.equal(root.style.backgroundColor, '#faf6ef');
  state.dialogs = [node('transparent',390,844,[node('rgb(250, 246, 239)')])];mutate();assert.equal(root.style.backgroundColor, '#faf6ef');
});
test('topmost dialog controls stacked popup edges and hidden dialogs do not hold the backdrop', () => {
  const { state, node, mutate, root } = setup();
  const canvas = node('rgb(250, 246, 239)'), confirm = node('rgb(255, 255, 255)',300,240);
  state.dialogs = [canvas, confirm];mutate();assert.equal(root.style.backgroundColor, '#ae9f94');
  confirm.hidden = true;mutate();assert.equal(root.style.backgroundColor, '#faf6ef');
});
test('child appearance is accepted only from its visible trusted iframe', () => {
  const { state, node, mutate, root, handlers } = setup();const source = {};const frame = { ...node(), src: 'https://admin.example/session', contentWindow: source };
  state.frames = [frame];const receive = handlers.get('message');
  receive({ origin:'https://wrong.example', source, data:{type:'sfvga-overlay-state',dimmed:true} });assert.equal(root.style.backgroundColor, '#faf6ef');
  receive({ origin:'https://admin.example', source, data:{type:'sfvga-overlay-state',dimmed:true} });assert.equal(root.style.backgroundColor, '#ae9f94');
  frame.isConnected = false;mutate();assert.equal(root.style.backgroundColor, '#faf6ef');
});
test('can install in the head before body exists', () => {
  const { document, body, mutate, root } = setup(false);document.body = body;mutate();assert.equal(root.style.backgroundColor, '#faf6ef');
});
test('bottom sheets match the canvas at the bottom and only dim the top edge', () => {
  const { state, node, mutate, notices } = setup();
  const sheet = node('rgb(250, 246, 239)',390,244);sheet.offsetTop = 600;
  const backdrop = node('rgba(81, 53, 36, 0.45)',390,844,[sheet]);
  sheet.offsetParent = backdrop;
  state.dialogs = [backdrop];mutate();
  assert.equal(notices.at(-1).topColor, '#ae9f94');
  assert.equal(notices.at(-1).bottomColor, '#faf6ef');
  sheet.color = 'rgb(0, 0, 0)';mutate();
  assert.equal(notices.at(-1).bottomColor, '#000000');
});
test('a centered admin dialog uses its actual backdrop instead of an unrelated brown tint', () => {
  const { state, node, mutate, notices } = setup();
  const dialog = node('rgb(250, 246, 239)',300,240);
  const backdrop = node('rgba(0, 0, 0, 0.3)',390,844,[dialog]);
  dialog.parentElement = backdrop;dialog.offsetParent = backdrop;dialog.offsetTop = 300;
  state.dialogs = [dialog];mutate();
  assert.equal(notices.at(-1).topColor, '#afaca7');
  assert.equal(notices.at(-1).bottomColor, '#afaca7');
});
test('trusted embedded admin can set separate edges, but color values are validated', () => {
  const { state, node, handlers, notices } = setup();const source = {};
  state.frames = [{ ...node(), src:'https://admin.example/session', contentWindow:source }];
  const receive = data => handlers.get('message')({origin:'https://admin.example',source,data:{type:'sfvga-overlay-state',dimmed:true,...data}});
  receive({topColor:'#afaca7',bottomColor:'#faf6ef'});
  assert.equal(notices.at(-1).topColor, '#afaca7');assert.equal(notices.at(-1).bottomColor, '#faf6ef');
  receive({topColor:'url(https://untrusted.example)',bottomColor:'red'});
  assert.equal(notices.at(-1).topColor, '#ae9f94');assert.equal(notices.at(-1).bottomColor, '#ae9f94');
});
