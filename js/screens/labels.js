/* S-60 Labels selection (#/etiquetas) and S-61 Labels preview (#/etiquetas/previa) */
(function () {
  'use strict';

  var A4_LABELS_PER_SHEET = 24;
  var THERMAL_PREVIEW_LIMIT = 6;

  var labelsUi = {
    query: '',
    activeSlug: null,
    lastQuery: null
  };

  var FIELD_DEFS = [
    { key: 'store', labelKey: 'labels.fieldStore' },
    { key: 'product', labelKey: 'labels.fieldProduct' },
    { key: 'color', labelKey: 'labels.fieldColor' },
    { key: 'size', labelKey: 'labels.fieldSize' },
    { key: 'price', labelKey: 'labels.fieldPrice' },
    { key: 'barcode', labelKey: 'labels.fieldBarcode' }
  ];

  var PAPER_IDS = ['40x25', '50x30', '60x40', 'a4'];

  function getManualCountForProduct(state, slug) {
    var total = 0;
    var prefix = slug + '__';
    var qtys = state.labelConfig.manualQtys || {};
    for (var key in qtys) {
      if (Object.prototype.hasOwnProperty.call(qtys, key) && key.indexOf(prefix) === 0) {
        total += qtys[key];
      }
    }
    return total;
  }

  function buildCountSummary(count, paperSize) {
    var t = window.t;
    if (paperSize === 'a4') {
      var sheets = Math.max(1, Math.ceil(count / A4_LABELS_PER_SHEET));
      return sheets === 1
        ? t('labels.countSummaryA4One', { count: count })
        : t('labels.countSummaryA4Many', { count: count, sheets: sheets });
    }
    return t('labels.countSummaryRoll', { count: count, paper: t('labels.papers.' + paperSize) });
  }

  /* Apply deep-link hints once per navigation (?origem=compra | ?produto=slug) */
  function applyQueryHints(query) {
    if (!query || query === labelsUi.lastQuery) return;
    labelsUi.lastQuery = query;
    var store = window.LojumeStore;
    var state = store.getState();

    if (query.origem === 'compra' && state.labelConfig.source !== 'purchase') {
      store.setLabelSource('purchase');
    }
    if (query.produto) {
      var prod = store.getProductBySlug(query.produto);
      if (prod) {
        labelsUi.activeSlug = prod.slug;
        if (state.labelConfig.source !== 'manual') {
          store.setLabelSource('manual');
        }
      }
    }
  }

  /* S-60 */
  function renderLabelsSelection(container, params, query) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;

    applyQueryHints(query);

    var state = store.getState();
    var cfg = state.labelConfig;
    var items = store.getLabelItems();
    var totalCount = items.length;
    var purchase = state.lastPurchase;

    var sourceHtml =
      '<div class="stack-xs">' +
        '<span class="field__label">' + esc(t('labels.sourceLabel')) + '</span>' +
        '<div class="chip-row">' +
          '<button type="button" class="chip' + (cfg.source === 'purchase' ? ' is-selected' : '') + '" data-label-source="purchase">' +
            window.UI.icon('bag', 16) + '<span>' + esc(t('labels.sourcePurchase')) + '</span>' +
          '</button>' +
          '<button type="button" class="chip' + (cfg.source === 'manual' ? ' is-selected' : '') + '" data-label-source="manual">' +
            window.UI.icon('grid', 16) + '<span>' + esc(t('labels.sourceManual')) + '</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    var sourceBodyHtml = '';
    if (cfg.source === 'purchase') {
      if (purchase && Array.isArray(purchase.items) && purchase.items.length > 0) {
        sourceBodyHtml =
          '<div class="card card--highlight stack-xs" id="labels-purchase-card">' +
            '<span class="font-bold">' + esc(t('labels.purchaseCardTitle', { location: purchase.location, date: purchase.dateStr })) + '</span>' +
            '<span class="text-sm text-muted">' + esc(t('labels.purchaseCardSub', { count: totalCount })) + '</span>' +
          '</div>';
      } else {
        sourceBodyHtml =
          '<div class="card card--surface">' +
            '<p class="text-sm text-muted">' + esc(t('labels.noPurchaseYet')) + '</p>' +
          '</div>';
      }
    } else {
      sourceBodyHtml = buildManualPickerHtml(state);
    }

    var fieldsHtml = '';
    for (var f = 0; f < FIELD_DEFS.length; f++) {
      var fd = FIELD_DEFS[f];
      var on = Boolean(cfg.fields[fd.key]);
      fieldsHtml +=
        '<button type="button" class="chip' + (on ? ' is-selected' : '') + '" data-label-field="' + fd.key + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          (on ? window.UI.icon('check', 16) : '') +
          '<span>' + esc(t(fd.labelKey)) + '</span>' +
        '</button>';
    }

    var papersHtml = '';
    for (var p = 0; p < PAPER_IDS.length; p++) {
      var pid = PAPER_IDS[p];
      papersHtml +=
        '<button type="button" class="chip' + (cfg.paperSize === pid ? ' is-selected' : '') + '" data-label-paper="' + pid + '">' +
          esc(t('labels.papers.' + pid)) +
        '</button>';
    }

    container.innerHTML =
      '<div class="page-content page-content--has-sticky-cta stack-lg">' +
        sourceHtml +
        sourceBodyHtml +

        '<div class="stack-xs">' +
          '<span class="field__label">' + esc(t('labels.fieldsLabel')) + '</span>' +
          '<div class="chip-row">' + fieldsHtml + '</div>' +
        '</div>' +

        '<div class="stack-xs">' +
          '<span class="field__label">' + esc(t('labels.paperSizeLabel')) + '</span>' +
          '<div class="chip-row">' + papersHtml + '</div>' +
          '<span class="field__hint">' + esc(cfg.paperSize === 'a4' ? t('labels.paperDescA4') : t('labels.paperDescThermal')) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="sticky-cta-bar">' +
        '<div class="sticky-cta-bar__inner">' +
          '<button type="button" class="btn btn--primary btn--block" id="labels-go-preview"' + (totalCount === 0 ? ' disabled' : '') + '>' +
            window.UI.icon('barcode', 18) +
            '<span>' + esc(totalCount === 0 ? t('labels.goPreviewDisabled') : t('labels.goPreviewBtn', { count: totalCount })) + '</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    bindSelectionEvents(container);
  }

  function buildManualPickerHtml(state) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;

    var products = store.searchProducts(labelsUi.query);
    var rows = '';
    for (var i = 0; i < products.length; i++) {
      var p = products[i];
      var picked = getManualCountForProduct(state, p.slug);
      var isActive = labelsUi.activeSlug === p.slug;
      var panel = '';
      if (isActive) {
        var colorsHtml = '';
        for (var c = 0; c < p.colors.length; c++) {
          var col = p.colors[c];
          var sizesHtml = '';
          for (var s = 0; s < p.sizes.length; s++) {
            var sz = p.sizes[s];
            var key = p.slug + '__' + col + '__' + sz;
            var qty = state.labelConfig.manualQtys[key] || 0;
            sizesHtml +=
              '<label class="stack-xs" style="align-items:center;">' +
                '<span class="text-xs font-bold">' + esc(sz) + '</span>' +
                '<input type="number" inputmode="numeric" min="0" class="mini-qty-input" ' +
                  'data-label-qty-slug="' + esc(p.slug) + '" data-label-qty-color="' + esc(col) + '" data-label-qty-size="' + esc(sz) + '" ' +
                  'value="' + qty + '" aria-label="' + esc(p.name + ' ' + col + ' ' + sz) + '">' +
              '</label>';
          }
          colorsHtml +=
            '<div class="stack-xs">' +
              '<span class="text-sm font-bold">' + esc(col) + '</span>' +
              '<div class="row-wrap" style="gap:8px;">' + sizesHtml + '</div>' +
            '</div>';
        }
        panel =
          '<div class="stack-sm" style="padding:4px 16px 16px;">' +
            colorsHtml +
            '<div class="row-wrap">' +
              '<button type="button" class="btn btn--soft btn--sm" data-label-fill="' + esc(p.slug) + '">' + esc(t('labels.fillFromStockBtn')) + '</button>' +
            '</div>' +
          '</div>';
      }
      rows +=
        '<div style="border-bottom:1px solid var(--line);">' +
          '<button type="button" class="list-item list-item--clickable" style="border-bottom:0;" data-label-product="' + esc(p.slug) + '" aria-expanded="' + (isActive ? 'true' : 'false') + '">' +
            '<span class="font-bold">' + esc(p.name) + '</span>' +
            '<span class="row-wrap">' +
              (picked > 0 ? window.UI.statusBadge('info', window.UI.formatPiecesLabel(picked), 'barcode') : '') +
              '<span class="text-muted">' + window.UI.icon('chevronRight', 18) + '</span>' +
            '</span>' +
          '</button>' +
          panel +
        '</div>';
    }
    if (!rows) {
      rows = '<div class="empty-state"><p class="text-muted">' + esc(t('customersScreen.emptySearch', { query: labelsUi.query })) + '</p></div>';
    }

    return (
      '<div class="stack-sm">' +
        '<div class="search-box">' +
          '<div class="search-box__field">' +
            '<span class="search-box__icon">' + window.UI.icon('search', 18) + '</span>' +
            '<input type="search" class="input search-box__input" id="labels-search-input" ' +
              'placeholder="' + esc(t('labels.manualSearchPlaceholder')) + '" value="' + esc(labelsUi.query) + '" autocomplete="off">' +
          '</div>' +
        '</div>' +
        '<div class="list-card" id="labels-product-list">' + rows + '</div>' +
        '<div class="row-wrap">' +
          '<button type="button" class="btn btn--secondary btn--sm" id="labels-clear-btn">' + esc(t('labels.clearManualBtn')) + '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function bindSelectionEvents(container) {
    var store = window.LojumeStore;
    var i;

    var sourceBtns = container.querySelectorAll('[data-label-source]');
    for (i = 0; i < sourceBtns.length; i++) {
      sourceBtns[i].addEventListener('click', function () {
        store.setLabelSource(this.getAttribute('data-label-source'));
      });
    }

    var fieldBtns = container.querySelectorAll('[data-label-field]');
    for (i = 0; i < fieldBtns.length; i++) {
      fieldBtns[i].addEventListener('click', function () {
        store.toggleLabelField(this.getAttribute('data-label-field'));
      });
    }

    var paperBtns = container.querySelectorAll('[data-label-paper]');
    for (i = 0; i < paperBtns.length; i++) {
      paperBtns[i].addEventListener('click', function () {
        store.setLabelPaperSize(this.getAttribute('data-label-paper'));
      });
    }

    var productBtns = container.querySelectorAll('[data-label-product]');
    for (i = 0; i < productBtns.length; i++) {
      productBtns[i].addEventListener('click', function () {
        var slug = this.getAttribute('data-label-product');
        labelsUi.activeSlug = labelsUi.activeSlug === slug ? null : slug;
        window.LojumeApp.rerender();
      });
    }

    var qtyInputs = container.querySelectorAll('[data-label-qty-slug]');
    for (i = 0; i < qtyInputs.length; i++) {
      qtyInputs[i].addEventListener('change', function () {
        store.setManualLabelQty(
          this.getAttribute('data-label-qty-slug'),
          this.getAttribute('data-label-qty-color'),
          this.getAttribute('data-label-qty-size'),
          this.value
        );
      });
      qtyInputs[i].addEventListener('focus', function () {
        this.select();
      });
    }

    var fillBtns = container.querySelectorAll('[data-label-fill]');
    for (i = 0; i < fillBtns.length; i++) {
      fillBtns[i].addEventListener('click', function () {
        store.fillManualLabelsFromStock(this.getAttribute('data-label-fill'));
      });
    }

    var clearBtn = document.getElementById('labels-clear-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        store.clearManualLabels();
      });
    }

    var searchInput = document.getElementById('labels-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        labelsUi.query = this.value;
        var listEl = document.getElementById('labels-product-list');
        if (!listEl) return;
        var holder = document.createElement('div');
        holder.innerHTML = buildManualPickerHtml(store.getState());
        var nextList = holder.querySelector('#labels-product-list');
        if (nextList) {
          listEl.innerHTML = nextList.innerHTML;
          bindListEvents(listEl);
        }
      });
    }

    var goBtn = document.getElementById('labels-go-preview');
    if (goBtn) {
      goBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/etiquetas/previa');
      });
    }
  }

  /* Re-bind product rows after the filtered list is replaced while typing in search */
  function bindListEvents(listEl) {
    var store = window.LojumeStore;
    var productBtns = listEl.querySelectorAll('[data-label-product]');
    for (var i = 0; i < productBtns.length; i++) {
      productBtns[i].addEventListener('click', function () {
        var slug = this.getAttribute('data-label-product');
        labelsUi.activeSlug = labelsUi.activeSlug === slug ? null : slug;
        window.LojumeApp.rerender();
      });
    }
    var qtyInputs = listEl.querySelectorAll('[data-label-qty-slug]');
    for (var q = 0; q < qtyInputs.length; q++) {
      qtyInputs[q].addEventListener('change', function () {
        store.setManualLabelQty(
          this.getAttribute('data-label-qty-slug'),
          this.getAttribute('data-label-qty-color'),
          this.getAttribute('data-label-qty-size'),
          this.value
        );
      });
    }
    var fillBtns = listEl.querySelectorAll('[data-label-fill]');
    for (var f = 0; f < fillBtns.length; f++) {
      fillBtns[f].addEventListener('click', function () {
        store.fillManualLabelsFromStock(this.getAttribute('data-label-fill'));
      });
    }
  }

  function buildLabelCardHtml(item, cfg, storeName) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var f = cfg.fields;
    var cls = 'label-tag-card';
    if (cfg.paperSize === '40x25') cls += ' label-tag-card--40x25';
    if (cfg.paperSize === '60x40') cls += ' label-tag-card--60x40';

    var variantParts = [];
    if (f.color) variantParts.push(item.color);
    if (f.size) variantParts.push(item.size);

    return (
      '<div class="' + cls + '">' +
        (f.store ? '<div class="label-tag-card__store">' + esc(storeName) + '</div>' : '') +
        (f.product ? '<div class="label-tag-card__product">' + esc(item.productName) + '</div>' : '') +
        (variantParts.length ? '<div class="label-tag-card__variant">' + esc(variantParts.join(' · ')) + '</div>' : '') +
        (f.price ? '<div class="label-tag-card__price">' + esc(store.formatMoney(item.priceCents)) + '</div>' : '') +
        (f.barcode ? window.UI.renderBarcodeSvg(item.code, cfg.paperSize === '40x25' ? 20 : 28) : '') +
      '</div>'
    );
  }

  /* S-61 */
  function renderLabelsPreview(container) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;
    var state = store.getState();
    var cfg = state.labelConfig;
    var items = store.getLabelItems();
    var count = items.length;

    if (count === 0) {
      container.innerHTML =
        '<div class="page-content stack-md">' +
          '<div class="empty-state">' +
            '<div class="empty-state__icon">' + window.UI.icon('barcode', 24) + '</div>' +
            '<p class="text-muted">' + esc(t('labels.goPreviewDisabled')) + '</p>' +
            '<button type="button" class="btn btn--primary" id="labels-prev-back">' + esc(t('labels.editSelectionBtn')) + '</button>' +
          '</div>' +
        '</div>';
      document.getElementById('labels-prev-back').addEventListener('click', function () {
        window.LojumeRouter.navigate('#/etiquetas');
      });
      return;
    }

    var isA4 = cfg.paperSize === 'a4';
    var limit = isA4 ? A4_LABELS_PER_SHEET : THERMAL_PREVIEW_LIMIT;
    var shown = Math.min(count, limit);
    var storeName = store.getStoreInfo().name;

    var cards = '';
    for (var i = 0; i < shown; i++) {
      cards += buildLabelCardHtml(items[i], cfg, storeName);
    }

    var gridClass = 'labels-preview-grid' +
      (isA4 ? ' labels-preview-grid--a4' : (cfg.paperSize === '60x40' ? ' labels-preview-grid--large' : ''));
    var gridHtml = '<div class="' + gridClass + '" id="labels-preview-grid">' + cards + '</div>';
    if (isA4) {
      gridHtml = '<div class="a4-sheet-frame">' + gridHtml + '</div>';
    }

    var truncatedHtml = count > shown
      ? '<p class="text-xs text-muted">' + esc(t('labels.previewTruncated', { shown: shown, count: count })) + '</p>'
      : '';

    container.innerHTML =
      '<div class="page-content page-content--has-sticky-cta stack-md">' +
        '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
          '<div class="stack-xs">' +
            '<span class="font-bold" style="font-size:18px;" id="labels-count-summary">' + esc(buildCountSummary(count, cfg.paperSize)) + '</span>' +
            '<span class="text-xs text-muted">' + esc(t('labels.papers.' + cfg.paperSize)) + '</span>' +
          '</div>' +
          '<button type="button" class="btn btn--soft btn--sm" id="labels-edit-btn">' + esc(t('labels.editSelectionBtn')) + '</button>' +
        '</div>' +
        gridHtml +
        truncatedHtml +
      '</div>' +
      '<div class="sticky-cta-bar">' +
        '<div class="sticky-cta-bar__inner" style="display:flex;gap:10px;">' +
          '<button type="button" class="btn btn--primary" style="flex:1;" id="labels-print-btn">' +
            window.UI.icon('printer', 18) +
            '<span>' + esc(t('labels.printBtn')) + '</span>' +
          '</button>' +
          '<button type="button" class="btn btn--secondary" style="flex:1;" id="labels-pdf-btn">' +
            window.UI.icon('download', 18) +
            '<span>' + esc(t('labels.downloadPdfBtn')) + '</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    document.getElementById('labels-edit-btn').addEventListener('click', function () {
      window.LojumeRouter.navigate('#/etiquetas');
    });

    document.getElementById('labels-print-btn').addEventListener('click', function () {
      var printer = store.getPairedPrinter();
      var printerName = printer ? printer.name : t('printer.title');
      window.LojumeScreens.openPrintSimulationModal(printerName, {
        printingTitle: t('labels.printingLabelsTitle', { count: count }),
        printingDesc: t('labels.printingLabelsDesc'),
        doneDesc: t('labels.printLabelsDoneDesc', { count: count }),
        hideNewSale: true
      });
    });

    document.getElementById('labels-pdf-btn').addEventListener('click', function () {
      window.UI.toast(t('labels.pdfDownloadedToast', { count: count }), 'ok');
    });
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderLabelsSelection = renderLabelsSelection;
  window.LojumeScreens.renderLabelsPreview = renderLabelsPreview;
})();
