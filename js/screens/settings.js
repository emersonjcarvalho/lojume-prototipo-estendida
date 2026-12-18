/* S-70 Printer (#/impressora), S-80 Team & permissions (#/equipe), S-81 Store settings (#/configuracoes) */
(function () {
  'use strict';

  var pairingDeviceId = null;
  var PAIRING_DELAY_MS = 1300;

  function ownerOnlyHtml(messageKey) {
    var esc = window.UI.esc;
    var t = window.t;
    return (
      '<div class="page-content stack-md">' +
        '<div class="empty-state">' +
          '<div class="empty-state__icon">' + window.UI.icon('shield', 24) + '</div>' +
          '<h1 style="font-size:20px;">' + esc(t('restock.ownerOnlyTitle')) + '</h1>' +
          '<p class="text-sm text-muted">' + esc(t(messageKey)) + '</p>' +
        '</div>' +
      '</div>'
    );
  }

  /* ========================================================================
     S-70 Printer pairing (fake Bluetooth)
     ======================================================================== */
  function renderPrinter(container, params, query) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    var paired = store.getPairedPrinter();
    var returnHash = query && query.return ? query.return : '';

    var statusHtml;
    if (paired) {
      statusHtml =
        '<div class="card card--highlight stack-sm">' +
          '<div class="row-wrap">' +
            window.UI.statusBadge('ok', t('printer.statusConnectedTitle'), 'check') +
          '</div>' +
          '<div class="row-between" style="gap:10px;flex-wrap:wrap;">' +
            '<div class="stack-xs">' +
              '<span class="font-bold" style="font-size:17px;">' + esc(paired.name) + '</span>' +
              '<span class="text-xs text-muted">' + esc(paired.subtitle) + '</span>' +
            '</div>' +
            '<button type="button" class="btn btn--secondary btn--sm" id="printer-disconnect-btn">' + esc(t('printer.disconnectBtn')) + '</button>' +
          '</div>' +
        '</div>';
    } else {
      statusHtml =
        '<div class="card stack-xs" style="background:var(--warn-bg);border-color:var(--warn-ink);color:var(--warn-ink);">' +
          '<div class="row-wrap font-bold">' + window.UI.icon('alert', 18) + '<span>' + esc(t('printer.statusDisconnectedTitle')) + '</span></div>' +
          '<p class="text-sm">' + esc(t('printer.statusDisconnectedDesc')) + '</p>' +
        '</div>';
    }

    var devices = (state.printer && state.printer.devices) || [];
    var deviceRows = '';
    for (var i = 0; i < devices.length; i++) {
      var d = devices[i];
      var isPaired = Boolean(paired && paired.id === d.id);
      var isPairing = pairingDeviceId === d.id;
      var action;
      if (isPaired) {
        action = window.UI.statusBadge('ok', t('printer.connectedBadge'), 'check');
      } else if (isPairing) {
        action = '<button type="button" class="btn btn--soft btn--sm" disabled>' + window.UI.icon('sync', 16) + '<span>' + esc(t('printer.pairingBtn')) + '</span></button>';
      } else {
        action =
          '<button type="button" class="btn btn--primary btn--sm" data-printer-connect="' + esc(d.id) + '"' + (pairingDeviceId ? ' disabled' : '') + '>' +
            window.UI.icon('bluetooth', 16) + '<span>' + esc(t('printer.connectBtn')) + '</span>' +
          '</button>';
      }
      deviceRows +=
        '<div class="list-item">' +
          '<div class="row-wrap" style="gap:12px;flex-wrap:nowrap;min-width:0;">' +
            '<span style="color:var(--primary);display:flex;flex-shrink:0;">' + window.UI.icon('printer', 22) + '</span>' +
            '<div class="stack-xs" style="min-width:0;">' +
              '<span class="font-bold" style="overflow-wrap:anywhere;">' + esc(d.name) + '</span>' +
              '<span class="text-xs text-muted">' + esc(d.subtitle) + '</span>' +
            '</div>' +
          '</div>' +
          '<div style="flex-shrink:0;">' + action + '</div>' +
        '</div>';
    }

    var width = state.receiptWidthMm === 58 ? 58 : 80;

    container.innerHTML =
      '<div class="page-content stack-lg">' +
        statusHtml +

        '<div class="stack-xs">' +
          '<div class="row-between">' +
            '<h2 class="section-title">' + esc(t('printer.devicesHeading')) + '</h2>' +
            '<button type="button" class="btn btn--soft btn--sm" id="printer-scan-btn">' +
              window.UI.icon('sync', 16) + '<span>' + esc(t('printer.scanDevicesBtn')) + '</span>' +
            '</button>' +
          '</div>' +
          '<div class="list-card">' + deviceRows + '</div>' +
        '</div>' +

        '<div class="stack-xs">' +
          '<h2 class="section-title">' + esc(t('printer.widthHeading')) + '</h2>' +
          '<div class="chip-row">' +
            '<button type="button" class="chip' + (width === 58 ? ' is-selected' : '') + '" data-printer-width="58">' + esc(t('receipt.width58')) + '</button>' +
            '<button type="button" class="chip' + (width === 80 ? ' is-selected' : '') + '" data-printer-width="80">' + esc(t('receipt.width80')) + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="stack-sm">' +
          '<button type="button" class="btn btn--primary btn--block" id="printer-test-btn"' + (paired ? '' : ' disabled') + '>' +
            window.UI.icon('printer', 18) + '<span>' + esc(t('printer.testPrintBtn')) + '</span>' +
          '</button>' +
          (returnHash
            ? '<button type="button" class="btn btn--secondary btn--block" id="printer-return-btn">' + esc(t('printer.backToReceiptBtn')) + '</button>'
            : '') +
        '</div>' +
      '</div>';

    var connectBtns = container.querySelectorAll('[data-printer-connect]');
    for (var c = 0; c < connectBtns.length; c++) {
      connectBtns[c].addEventListener('click', function () {
        var id = this.getAttribute('data-printer-connect');
        pairingDeviceId = id;
        renderPrinter(container, params, query);
        setTimeout(function () {
          pairingDeviceId = null;
          var dev = store.pairPrinter(id);
          if (dev) {
            window.UI.toast(t('printer.pairedToast', { name: dev.name }), 'ok');
          }
        }, PAIRING_DELAY_MS);
      });
    }

    var disconnectBtn = document.getElementById('printer-disconnect-btn');
    if (disconnectBtn) {
      disconnectBtn.addEventListener('click', function () {
        store.pairPrinter(null);
        window.UI.toast(t('printer.disconnectedToast'), 'ok');
      });
    }

    var scanBtn = document.getElementById('printer-scan-btn');
    if (scanBtn) {
      scanBtn.addEventListener('click', function () {
        window.UI.toast(t('printer.scanningToast'));
      });
    }

    var widthBtns = container.querySelectorAll('[data-printer-width]');
    for (var w = 0; w < widthBtns.length; w++) {
      widthBtns[w].addEventListener('click', function () {
        store.setReceiptWidth(parseInt(this.getAttribute('data-printer-width'), 10));
      });
    }

    var testBtn = document.getElementById('printer-test-btn');
    if (testBtn && paired) {
      testBtn.addEventListener('click', function () {
        window.LojumeScreens.openPrintSimulationModal(paired.name, {
          printingTitle: t('printer.testTicketTitle'),
          printingDesc: t('printer.testTicketBody', { width: store.getState().receiptWidthMm }),
          doneDesc: t('printer.testTicketBody', { width: store.getState().receiptWidthMm }),
          hideNewSale: true
        });
      });
    }

    var returnBtn = document.getElementById('printer-return-btn');
    if (returnBtn) {
      returnBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate(returnHash);
      });
    }
  }

  /* ========================================================================
     S-80 Team & permissions (owner edits, employee read-only notice)
     ======================================================================== */
  function renderTeam(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    if (state.profile !== 'dona') {
      container.innerHTML = ownerOnlyHtml('teamScreen.ownerOnly');
      return;
    }

    var perms = state.permissions || { maxDiscountWithoutApprovalPct: 10, cancelOwnWindowMinutes: 15 };

    function chips(attr, options, current) {
      var out = '';
      for (var i = 0; i < options.length; i++) {
        var o = options[i];
        out +=
          '<button type="button" class="chip' + (o.value === current ? ' is-selected' : '') + '" ' + attr + '="' + o.value + '">' +
            esc(o.label) +
          '</button>';
      }
      return out;
    }

    var discountOptions = [5, 10, 15, 20].map(function (pct) {
      return { value: pct, label: t('teamScreen.discountOption', { pct: pct }) };
    });
    var cancelOptions = [
      { value: 15, label: t('teamScreen.cancelWindow15') },
      { value: 30, label: t('teamScreen.cancelWindow30') },
      { value: 0, label: t('teamScreen.cancelWindow0') }
    ];

    container.innerHTML =
      '<div class="page-content stack-lg">' +
        '<div class="stack-xs">' +
          '<h2 class="section-title">' + esc(t('teamScreen.membersHeading')) + '</h2>' +
          '<div class="list-card">' +
            '<div class="list-item">' +
              '<div class="row-wrap" style="gap:12px;flex-wrap:nowrap;">' +
                '<span class="avatar avatar--primary">DD</span>' +
                '<div class="stack-xs">' +
                  '<span class="font-bold">' + esc(t('picker.deboraName')) + '</span>' +
                  '<span class="text-sm text-muted">' + esc(t('teamScreen.ownerAccessMeta')) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="list-item">' +
              '<div class="row-wrap" style="gap:12px;flex-wrap:nowrap;">' +
                '<span class="avatar">JF</span>' +
                '<div class="stack-xs">' +
                  '<span class="font-bold">' + esc(t('picker.jessicaName')) + '</span>' +
                  '<span class="text-sm text-muted">' + esc(t('teamScreen.employeeAccessMeta')) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="stack-md">' +
          '<h2 class="section-title">' + esc(t('teamScreen.rulesHeading')) + '</h2>' +
          '<div class="card stack-md">' +
            '<div class="stack-xs">' +
              '<span class="field__label">' + esc(t('teamScreen.discountLimitLabel')) + '</span>' +
              '<div class="chip-row">' + chips('data-perm-discount', discountOptions, perms.maxDiscountWithoutApprovalPct) + '</div>' +
            '</div>' +
            '<div class="stack-xs">' +
              '<span class="field__label">' + esc(t('teamScreen.cancelWindowLabel')) + '</span>' +
              '<div class="chip-row">' + chips('data-perm-cancel', cancelOptions, perms.cancelOwnWindowMinutes) + '</div>' +
            '</div>' +
            '<div class="row-between" style="gap:10px;flex-wrap:wrap;">' +
              '<span class="field__label">' + esc(t('teamScreen.costVisibilityLabel')) + '</span>' +
              window.UI.statusBadge('neutral', t('teamScreen.costLockedBadge'), 'shield') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var discBtns = container.querySelectorAll('[data-perm-discount]');
    for (var d = 0; d < discBtns.length; d++) {
      discBtns[d].addEventListener('click', function () {
        store.updatePermissions({ maxDiscountWithoutApprovalPct: parseInt(this.getAttribute('data-perm-discount'), 10) });
        window.UI.toast(t('teamScreen.savedToast'), 'ok');
      });
    }
    var cancelBtns = container.querySelectorAll('[data-perm-cancel]');
    for (var c = 0; c < cancelBtns.length; c++) {
      cancelBtns[c].addEventListener('click', function () {
        store.updatePermissions({ cancelOwnWindowMinutes: parseInt(this.getAttribute('data-perm-cancel'), 10) });
        window.UI.toast(t('teamScreen.savedToast'), 'ok');
      });
    }
  }

  /* ========================================================================
     S-81 Store settings (data shown on receipts)
     ======================================================================== */
  function renderStoreSettings(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    if (state.profile !== 'dona') {
      container.innerHTML = ownerOnlyHtml('settingsScreen.ownerOnly');
      return;
    }

    var info = store.getStoreInfo();

    function field(id, labelKey, value, multiline) {
      var control = multiline
        ? '<textarea class="input" id="' + id + '" rows="3" style="resize:vertical;">' + esc(value) + '</textarea>'
        : '<input type="text" class="input" id="' + id + '" value="' + esc(value) + '" autocomplete="off">';
      return (
        '<div class="field">' +
          '<label class="field__label" for="' + id + '">' + esc(t(labelKey)) + '</label>' +
          control +
        '</div>'
      );
    }

    container.innerHTML =
      '<div class="page-content page-content--has-sticky-cta stack-md">' +
        '<p class="text-sm text-muted">' + esc(t('settingsScreen.subtitle')) + '</p>' +
        '<div class="card stack-md">' +
          field('settings-name', 'settingsScreen.nameLabel', info.name, false) +
          field('settings-phone', 'settingsScreen.phoneLabel', info.phone, false) +
          field('settings-instagram', 'settingsScreen.instagramLabel', info.instagram, false) +
          field('settings-address', 'settingsScreen.addressLabel', info.address, false) +
          field('settings-policy', 'settingsScreen.policyLabel', info.exchangePolicy, true) +
        '</div>' +
      '</div>' +
      '<div class="sticky-cta-bar">' +
        '<div class="sticky-cta-bar__inner">' +
          '<button type="button" class="btn btn--primary btn--block" id="settings-save-btn">' +
            window.UI.icon('check', 18) + '<span>' + esc(t('settingsScreen.saveBtn')) + '</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    document.getElementById('settings-save-btn').addEventListener('click', function () {
      store.updateStoreSettings({
        name: document.getElementById('settings-name').value,
        phone: document.getElementById('settings-phone').value,
        instagram: document.getElementById('settings-instagram').value,
        address: document.getElementById('settings-address').value,
        exchangePolicy: document.getElementById('settings-policy').value
      });
      window.UI.toast(t('settingsScreen.savedToast'), 'ok');
    });
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderPrinter = renderPrinter;
  window.LojumeScreens.renderTeam = renderTeam;
  window.LojumeScreens.renderStoreSettings = renderStoreSettings;
})();
