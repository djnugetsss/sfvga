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
  function rgb(color) {
    var values = String(color).match(/[\d.]+/g);
    return values && values.length >= 3 ? values.map(Number) : [0, 0, 0, 0];
  }
  function hex(values) {
    return '#' + values.slice(0, 3).map(function (value) {
      return Math.round(value).toString(16).padStart(2, '0');
    }).join('');
  }
  function validColor(value) { return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value); }
  function layoutPosition(node) {
    var left = 0, top = 0, parent = node;
    // Ignore animation transforms: the modal's destination edge is known before paint.
    while (parent) {
      left += parent.offsetLeft || 0; top += parent.offsetTop || 0;
      parent = parent.offsetParent;
    }
    return { left: left, top: top };
  }
  function edgeColor(dialog, bottom) {
    var root = dialog;
    while (root && root !== document.body && !fullViewport(root)) root = root.parentElement;
    if (!root || root === document.body) return dim;
    var result = [250, 246, 239], x = innerWidth / 2, y = bottom ? innerHeight - 1 : 1;
    function paint(node) {
      if (!visible(node)) return;
      var position = layoutPosition(node);
      if (x < position.left || x >= position.left + node.offsetWidth ||
          y < position.top || y >= position.top + node.offsetHeight) return;
      var color = rgb(getComputedStyle(node).backgroundColor), alpha = color.length > 3 ? color[3] : 1;
      result = result.map(function (value, index) { return value * (1 - alpha) + color[index] * alpha; });
      Array.from(node.children).forEach(paint);
    }
    paint(root);
    return hex(result);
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
    var topColor = topDialog ? edgeColor(topDialog, false) : base;
    var bottomColor = topDialog ? edgeColor(topDialog, true) : base;
    frames.forEach(function (value, frame) {
      if (!frame.isConnected) frames.delete(frame);
      else if (!topDialog && visible(frame)) {
        topColor = value.topColor; bottomColor = value.bottomColor;
      }
    });
    var dimmed = topColor !== base || bottomColor !== base;
    var appearance = topColor + bottomColor;
    if (appearance === previous) return;
    previous = appearance;
    var color = topColor;
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
    meta.content = color;
    var payload = { type: 'sfvga-overlay-state', dimmed: dimmed, topColor: topColor, bottomColor: bottomColor };
    if (window.parent !== window && hostOrigin) window.parent.postMessage(payload, hostOrigin);
    window.webkit?.messageHandlers?.sfvgaAppearance?.postMessage(payload);
  }
  function schedule() { if (!scheduled) scheduled = requestAnimationFrame(update); }
  window.addEventListener('message', function (event) {
    if (event.data?.type !== 'sfvga-overlay-state' || typeof event.data.dimmed !== 'boolean') return;
    var frame = Array.from(document.querySelectorAll('iframe[title="SFVGA Admin dashboard"]')).find(function (node) {
      return node.contentWindow === event.source && new URL(node.src, location.href).origin === event.origin && visible(node);
    });
    if (frame) {
      frames.set(frame, {
        topColor: validColor(event.data.topColor) ? event.data.topColor : (event.data.dimmed ? dim : base),
        bottomColor: validColor(event.data.bottomColor) ? event.data.bottomColor : (event.data.dimmed ? dim : base),
      });
      update();
    }
  });
  // Mutation observers run before paint. Do not defer popup appearance by a frame.
  new MutationObserver(update).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['open','style','class','role','hidden','aria-hidden','aria-modal'] });
  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  update();
}());
