/* Keep popup backdrops continuous across embedded admin and the iPhone safe areas. */
(function () {
  var base = '#faf6ef', dim = '#ae9f94';
  var hostOrigin = document.currentScript && document.currentScript.dataset.memberOrigin;
  var frames = new Map(), scheduled = 0, previous;
  function visible(node) {
    return node.getClientRects().length > 0 && !node.closest('[aria-hidden="true"]') && getComputedStyle(node).visibility !== 'hidden';
  }
  function fullViewport(node) {
    // Layout dimensions remain stable while a fullscreen modal slides in/out.
    return node.offsetWidth >= innerWidth - 2 && node.offsetHeight >= innerHeight - 2;
  }
  function darkBoundary(dialog) {
    var nodes = [dialog];
    while (nodes.length) {
      var node = nodes.shift();
      if (!fullViewport(node)) continue;
      var values = getComputedStyle(node).backgroundColor.match(/[\d.]+/g);
      if (values && values.length >= 3) {
        var alpha = values.length > 3 ? Number(values[3]) : 1;
        if (alpha > 0) return alpha < 1 || (Number(values[0]) + Number(values[1]) + Number(values[2])) / 3 < 200;
      }
      nodes.push.apply(nodes, Array.from(node.children));
    }
    return true;
  }
  function update() {
    if (scheduled) cancelAnimationFrame(scheduled);
    scheduled = 0;
    if (!document.body) return;
    // React Native Web adds role=dialog only AFTER its opening animation.
    // aria-modal exists from the first mounted frame, including fade/slide transitions.
    var dialogs = Array.from(document.querySelectorAll('[aria-modal="true"],[role="dialog"],[role="alertdialog"],dialog[open]')).filter(visible);
    dialogs.forEach(function (node) {
      if (fullViewport(node) && getComputedStyle(node).backgroundColor === 'rgb(255, 255, 255)') {
        // RN Web's opaque Modal shell defaults to white underneath its content.
        node.style.backgroundColor = base;
      }
    });
    var topDialog = dialogs[dialogs.length - 1];
    var dimmed = Boolean(topDialog && (!fullViewport(topDialog) || darkBoundary(topDialog)));
    frames.forEach(function (value, frame) {
      if (!frame.isConnected) frames.delete(frame);
      else if (!topDialog && visible(frame) && value) dimmed = true;
    });
    if (dimmed === previous) return;
    previous = dimmed;
    var color = dimmed ? dim : base;
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
    meta.content = color;
    var payload = { type: 'sfvga-overlay-state', dimmed: dimmed };
    if (window.parent !== window && hostOrigin) window.parent.postMessage(payload, hostOrigin);
    window.webkit?.messageHandlers?.sfvgaAppearance?.postMessage(payload);
  }
  function schedule() { if (!scheduled) scheduled = requestAnimationFrame(update); }
  window.addEventListener('message', function (event) {
    if (event.data?.type !== 'sfvga-overlay-state' || typeof event.data.dimmed !== 'boolean') return;
    var frame = Array.from(document.querySelectorAll('iframe[title="SFVGA Admin dashboard"]')).find(function (node) {
      return node.contentWindow === event.source && new URL(node.src, location.href).origin === event.origin && visible(node);
    });
    if (frame) { frames.set(frame, event.data.dimmed); update(); }
  });
  // Mutation observers run before paint. Do not defer popup appearance by a frame.
  new MutationObserver(update).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['open','style','class','role','hidden','aria-hidden','aria-modal'] });
  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  update();
}());
