/* Keep fixed navigation behind the software keyboard, including embedded admin fields. */
(function () {
  var hostOrigin = document.currentScript && document.currentScript.dataset.memberOrigin;
  var viewport = window.visualViewport;
  var baseline = viewport ? viewport.height : innerHeight;
  var lastHeight = baseline, lastWidth = innerWidth, nativeVisible = null, nativeHeight = null, open = false;
  function editable(node) {
    if (!node || node.nodeType !== 1 || node.disabled || node.readOnly) return false;
    if (node.isContentEditable || node.tagName === 'TEXTAREA' || node.tagName === 'SELECT') return true;
    return node.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|reset|file|color|hidden)$/i.test(node.type);
  }
  function touch() { return matchMedia('(pointer: coarse)').matches || /SFVGAPreview/.test(navigator.userAgent); }
  function visibleHeight() {
    var height = viewport ? viewport.height : innerHeight;
    return nativeVisible && nativeHeight ? Math.min(height, nativeHeight) : height;
  }
  function apply(visible) {
    open = visible;
    var height = visibleHeight();
    document.documentElement.style.setProperty('--sfvga-visible-height', height + 'px');
    document.documentElement.toggleAttribute('data-sfvga-keyboard-open', visible);
    document.querySelectorAll('iframe[title="SFVGA Admin dashboard"]').forEach(function (frame) {
      frame.contentWindow?.postMessage({ type: 'sfvga-keyboard-state', visible: visible, viewportHeight: height }, new URL(frame.src, location.href).origin);
    });
  }
  document.addEventListener('focusin', function (event) {
    if (!touch() || !editable(event.target)) return;
    if (nativeVisible !== true) nativeVisible = null;
    // Hide before the first keyboard resize, rather than waiting for a scroll event.
    apply(true);
  });
  document.addEventListener('focusout', function () {
    requestAnimationFrame(function () {
      if (!editable(document.activeElement) && nativeVisible !== true) apply(false);
    });
  });
  function resized() {
    var height = visibleHeight();
    document.documentElement.style.setProperty('--sfvga-visible-height', height + 'px');
    if (Math.abs(innerWidth - lastWidth) > 80) baseline = height;
    else if (nativeVisible === null && touch()) {
      var editing = editable(document.activeElement) || document.activeElement?.tagName === 'IFRAME';
      if (baseline - height > 120 && editing) apply(true);
      else if (height - lastHeight > 120 || (!editing && baseline - height < 120)) apply(false);
    }
    if (!open) baseline = Math.max(height, baseline);
    lastHeight = height; lastWidth = innerWidth;
  }
  window.addEventListener('resize', resized);
  viewport?.addEventListener('resize', resized);
  window.addEventListener('sfvga-native-keyboard', function (event) {
    if (typeof event.detail?.visible !== 'boolean') return;
    nativeVisible = event.detail.visible;
    nativeHeight = Number.isFinite(event.detail.height) && event.detail.height > 100 ? event.detail.height : null;
    apply(nativeVisible);
  });
  window.addEventListener('message', function (event) {
    if (event.source !== window.parent || window.parent === window || event.origin !== hostOrigin ||
        event.data?.type !== 'sfvga-keyboard-state' || typeof event.data.visible !== 'boolean') return;
    nativeVisible = event.data.visible;
    nativeHeight = Number.isFinite(event.data.viewportHeight) && event.data.viewportHeight > 100 ? event.data.viewportHeight : null;
    apply(nativeVisible);
  });
  document.documentElement.style.setProperty('--sfvga-visible-height', baseline + 'px');
}());
