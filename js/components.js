/* Shared UI components, SVG icons, sheets, dialogs, toasts, and push banner */
(function () {
  'use strict';

  function esc(val) {
    if (val == null) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* Outline (line) SVG icon paths on 24x24 viewBox */
  var ICON_PATHS = {
    home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5z"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/>',
    receipt: '<path d="M5 3h14v18l-2.5-1.8L14 21l-2-1.8L10 21l-2.5-1.8L5 21V3z"/><line x1="8.5" y1="8" x2="15.5" y2="8"/><line x1="8.5" y1="12" x2="15.5" y2="12"/><line x1="8.5" y1="16" x2="12.5" y2="16"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="21" x2="12" y2="12"/>',
    more: '<circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.35" y2="16.35"/>',
    barcode: '<path d="M3 6v12M7 6v12M10 6v12M14 6v12M17 6v12M21 6v12"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    percent: '<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><polyline points="16 9 10.5 14.5 8 12"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1"/>',
    wifiOff: '<line x1="2" y1="2" x2="22" y2="22"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1"/>',
    sync: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    chat: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    pix: '<polygon points="12 2 22 12 12 22 2 12 12 2"/><circle cx="12" cy="12" r="2"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    bag: '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    exchange: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    bluetooth: '<polyline points="6.5 6.5 17.5 17.5 12 23 12 1 17.5 6.5 6.5 17.5"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'
  };

  function icon(name, size) {
    var px = size || 20;
    var body = ICON_PATHS[name] || ICON_PATHS.tag;
    return (
      '<svg width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      body +
      '</svg>'
    );
  }

  /*
   * Solid blue clothing-tag brand mark + bold "Lojume" wordmark.
   * Uses a rounded garment price-tag silhouette with eyelet hole (not a water drop).
   */
  function brandLogoHtml(compact) {
    var cls = 'brand-logo' + (compact ? ' brand-logo--compact' : '');
    var svgMark =
      '<svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<path d="M4 7.5A3.5 3.5 0 0 1 7.5 4h8.38a3.5 3.5 0 0 1 2.47 1.03l9.62 9.62a3.5 3.5 0 0 1 0 4.95l-7.37 7.37a3.5 3.5 0 0 1-4.95 0l-9.62-9.62A3.5 3.5 0 0 1 5 14.88L4 7.5z" fill="var(--primary)"/>' +
      '<circle cx="10.5" cy="10.5" r="2.3" fill="#ffffff"/>' +
      '</svg>';

    return (
      '<button type="button" class="' + cls + '" data-logo-tap="1" title="' + esc(window.t('brand.name')) + '" aria-label="' + esc(window.t('brand.name')) + '">' +
      '<span class="brand-logo__mark">' + svgMark + '</span>' +
      '<span class="brand-logo__word">' + esc(window.t('brand.name')) + '</span>' +
      '</button>'
    );
  }

  /* Status badge — always icon + text, never color alone */
  function statusBadge(kind, text, iconName) {
    var defaultIcons = {
      ok: 'check',
      warn: 'alert',
      err: 'alert',
      info: 'clock',
      neutral: 'clock'
    };
    var ic = iconName || defaultIcons[kind] || 'check';
    return (
      '<span class="badge badge--' + esc(kind) + '">' +
      icon(ic, 14) +
      '<span>' + esc(text) + '</span>' +
      '</span>'
    );
  }

  /* Toast snackbar */
  function toast(message, kind) {
    var container = document.getElementById('toast-root');
    if (!container) return;
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' toast--' + kind : '');
    el.setAttribute('role', 'status');
    el.innerHTML = '<span>' + esc(message) + '</span>';
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    }, 3000);
  }

  /* Push-like notification banner at top */
  var activePushTimer = null;
  function showPushBanner(text, targetHash) {
    var root = document.getElementById('push-root');
    if (!root) return;
    if (activePushTimer) {
      clearTimeout(activePushTimer);
      activePushTimer = null;
    }
    root.innerHTML =
      '<div class="push-banner" role="alert">' +
      '<div class="push-banner__icon">' + icon('bell', 20) + '</div>' +
      '<div class="push-banner__body" id="push-banner-goto">' +
      '<div class="push-banner__eyebrow">' + esc(window.t('demo.pushBannerEyebrow')) + '</div>' +
      '<div class="push-banner__text">' + esc(text) + '</div>' +
      '</div>' +
      '<button type="button" class="icon-btn" id="push-banner-close" aria-label="' + esc(window.t('nav.close')) + '">' +
      icon('close', 18) +
      '</button>' +
      '</div>';

    var gotoEl = document.getElementById('push-banner-goto');
    var closeEl = document.getElementById('push-banner-close');
    if (gotoEl) {
      gotoEl.addEventListener('click', function () {
        root.innerHTML = '';
        if (targetHash) window.LojumeRouter.navigate(targetHash);
      });
    }
    if (closeEl) {
      closeEl.addEventListener('click', function () {
        root.innerHTML = '';
      });
    }
    activePushTimer = setTimeout(function () {
      root.innerHTML = '';
      activePushTimer = null;
    }, 5200);
  }

  /* Modal / Sheet / Side Panel manager */
  var activeModalCleanup = null;

  function closeModal() {
    var root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    if (typeof activeModalCleanup === 'function') {
      var fn = activeModalCleanup;
      activeModalCleanup = null;
      fn();
    }
  }

  function openModal(innerHtml, options) {
    var opts = options || {};
    var root = document.getElementById('modal-root');
    if (!root) return null;

    var variant = opts.variant || 'sheet'; /* 'sheet' | 'dialog' | 'side' */
    var backdropClass = 'overlay-backdrop';
    var boxClass = 'sheet';
    if (variant === 'dialog') {
      backdropClass += ' overlay-backdrop--center';
      boxClass = 'dialog-box';
    } else if (variant === 'side') {
      backdropClass += ' overlay-backdrop--side';
      boxClass = 'side-panel';
    }

    root.innerHTML =
      '<div class="' + backdropClass + '" id="active-modal-backdrop">' +
      '<div class="' + boxClass + '" role="dialog" aria-modal="true" id="active-modal-box">' +
      innerHtml +
      '</div>' +
      '</div>';

    var backdrop = document.getElementById('active-modal-backdrop');
    var box = document.getElementById('active-modal-box');

    if (backdrop && opts.dismissOnBackdrop !== false) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          if (typeof opts.onRequestClose === 'function') {
            opts.onRequestClose();
          } else {
            closeModal();
          }
        }
      });
    }

    activeModalCleanup = opts.onClose || null;
    return box;
  }

  function isModalOpen() {
    var root = document.getElementById('modal-root');
    return Boolean(root && root.innerHTML.trim() !== '');
  }

  /* Reusable Zero-Stock Confirmation Dialog */
  function confirmZeroStock(productName, color, size, onConfirm) {
    var html =
      '<div class="row-between">' +
      '<h3>' + esc(window.t('zeroStockDialog.title')) + '</h3>' +
      '<button type="button" class="icon-btn" id="zero-stock-close" aria-label="' + esc(window.t('nav.close')) + '">' + icon('close', 20) + '</button>' +
      '</div>' +
      '<div>' + statusBadge('warn', window.t('pos.noStockWarnBadge'), 'alert') + '</div>' +
      '<p>' + esc(window.t('zeroStockDialog.message', { product: productName, color: color, size: size })) + '</p>' +
      '<div class="stack-sm">' +
      '<button type="button" class="btn btn--primary btn--block" id="zero-stock-confirm">' + esc(window.t('zeroStockDialog.confirm')) + '</button>' +
      '<button type="button" class="btn btn--secondary btn--block" id="zero-stock-cancel">' + esc(window.t('zeroStockDialog.cancel')) + '</button>' +
      '</div>';

    openModal(html, { variant: 'dialog' });

    var btnConfirm = document.getElementById('zero-stock-confirm');
    var btnCancel = document.getElementById('zero-stock-cancel');
    var btnClose = document.getElementById('zero-stock-close');

    if (btnConfirm) {
      btnConfirm.addEventListener('click', function () {
        closeModal();
        if (typeof onConfirm === 'function') onConfirm();
      });
    }
    if (btnCancel) btnCancel.addEventListener('click', closeModal);
    if (btnClose) btnClose.addEventListener('click', closeModal);
  }

  function formatPiecesLabel(count) {
    if (count === 1) return window.t('pos.piecesOne');
    return window.t('pos.piecesMany', { count: count });
  }

  /* Deterministic Code-128-style inline SVG barcode with digits/code below (S-61) */
  function formatNumericBarcodeDigits(codeText) {
    var raw = String(codeText || 'LOJUME');
    var hash = 2166136261;
    for (var i = 0; i < raw.length; i++) {
      hash ^= raw.charCodeAt(i);
      hash = Math.imul ? Math.imul(hash, 16777619) : (hash * 16777619);
    }
    var numStr = String(Math.abs(hash) % 1000000000);
    while (numStr.length < 9) numStr = '0' + numStr;
    return '789' + numStr;
  }

  function renderBarcodeSvg(codeText, barHeight) {
    var raw = String(codeText || 'LOJUME').toUpperCase();
    var digits = formatNumericBarcodeDigits(raw);
    var h = barHeight || 30;
    var patterns = [
      [2, 1, 2, 2, 2, 2],
      [2, 2, 2, 1, 2, 2],
      [2, 2, 2, 2, 2, 1],
      [1, 2, 1, 2, 2, 3],
      [1, 2, 1, 3, 2, 2],
      [1, 3, 1, 2, 2, 2],
      [1, 2, 2, 2, 1, 3],
      [1, 2, 2, 3, 1, 2],
      [1, 3, 2, 2, 1, 2],
      [2, 2, 1, 2, 1, 3],
      [2, 2, 1, 3, 1, 2],
      [2, 3, 1, 2, 1, 2],
      [1, 1, 2, 2, 3, 2],
      [1, 2, 2, 1, 3, 2],
      [1, 2, 2, 2, 3, 1],
      [1, 1, 3, 2, 2, 2]
    ];

    var modules = [2, 1, 1, 2, 1, 4]; /* Start B guard */
    var payload = raw + digits.slice(-4);
    for (var i = 0; i < payload.length; i++) {
      var pat = patterns[payload.charCodeAt(i) % patterns.length];
      for (var p = 0; p < pat.length; p++) {
        modules.push(pat[p]);
      }
    }
    modules.push(2, 3, 3, 1, 1, 1, 2); /* Stop guard */

    var x = 2;
    var rects = '';
    for (var m = 0; m < modules.length; m++) {
      var w = modules[m];
      if (m % 2 === 0) {
        rects += '<rect x="' + x + '" y="0" width="' + w + '" height="' + h + '" fill="#172026"/>';
      }
      x += w;
    }
    var totalW = x + 2;

    return (
      '<div class="barcode-graphic">' +
        '<svg viewBox="0 0 ' + totalW + ' ' + h + '" preserveAspectRatio="none" class="barcode-graphic__svg" aria-hidden="true">' +
          rects +
        '</svg>' +
        '<div class="barcode-graphic__digits">' + esc(digits + ' · ' + raw) + '</div>' +
      '</div>'
    );
  }

  window.UI = {
    esc: esc,
    icon: icon,
    brandLogoHtml: brandLogoHtml,
    statusBadge: statusBadge,
    toast: toast,
    showPushBanner: showPushBanner,
    openModal: openModal,
    closeModal: closeModal,
    isModalOpen: isModalOpen,
    confirmZeroStock: confirmZeroStock,
    formatPiecesLabel: formatPiecesLabel,
    renderBarcodeSvg: renderBarcodeSvg
  };
})();
