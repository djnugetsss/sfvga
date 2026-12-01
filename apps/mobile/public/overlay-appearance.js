/* Keep popup backdrops continuous across embedded admin and the iPhone safe areas. */
(function () {
  var base = '#faf6ef', dim = '#ae9f94';
  var hostOrigin = document.currentScript && document.currentScript.dataset.memberOrigin;
  var frames = new Map(), scheduled = 0, previous;
  function visible(node) {
    return node.getClientRects().length > 0 && !node.closest('[aria-hidden="true"]') && getComputedStyle(node).visibility !== 'hidden';
  }
  function darkBoundary() {
    // Full-screen panels keep their canvas; transparent dialogs use the dimmed edge.
    var node = document.elementFromPoint(1, 1);
    while (node && node !== document.body && node !== document.documentElement) {
      var color = getComputedStyle(node).backgroundColor;
      var values = color.match(/[\d.]+/g);
      if (values && values.length >= 3) {
        var alpha = values.length > 3 ? Number(values[3]) : 1;
        if (alpha > 0) return alpha < 1 || (Number(values[0]) + Number(values[1]) + Number(values[2])) / 3 < 200;
      }
      node = node.parentElement;
    }
    return true;
  }
  function update() {
    scheduled = 0;
    var dialogs = Array.from(document.querySelectorAll('[role="dialog"],[role="alertdialog"],dialog[open]')).filter(visible);
    var fullScreen = dialogs.some(function (node) { var rect = node.getBoundingClientRect(); return rect.left <= 1 && rect.top <= 1 && rect.right >= innerWidth - 1 && rect.bottom >= innerHeight - 1; });
    var dimmed = dialogs.length > 0 && (!fullScreen || darkBoundary());
    frames.forEach(function (value, frame) {
      if (!frame.isConnected) frames.delete(frame);
      else if (visible(frame) && value) dimmed = true;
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
    if (frame) { frames.set(frame, event.data.dimmed); schedule(); }
  });
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open','style','class','role','hidden','aria-hidden','aria-modal'] });
  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  schedule();
}());
