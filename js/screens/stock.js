/* S-30 Stock List (#/estoque), S-31 Product Grid (#/estoque/:slug), S-33 New Product (#/estoque/novo & sheet), S-34 Trip Purchase (#/compras), S-35 Replenishment List (#/reposicao) */
(function () {
  'use strict';

  var stockFilterState = {
    query: '',
    filter: 'all' /* 'all' | 'low' | 'zero' */
  };

  var selectedCellBySlug = {};
  var restockPeriod = '7d';
  var completedPurchaseSnapshot = null;

  function createFreshNewProductDraft() {
    return {
      hasPhoto: false,
      name: '',
      priceStr: '',
      costStr: '',
      colors: ['Preto', 'Bege'],
      customColorStr: '',
      activePreset: 'pp_gg',
      sizes: ['PP', 'P', 'M', 'G', 'GG'],
      errorMsg: ''
    };
  }

  var standaloneNewProductDraft = createFreshNewProductDraft();

  /* S-30 Stock List */
  function renderStockList(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var isOwner = state.profile === 'dona';
    var esc = window.UI.esc;
    var t = window.t;

    var searched = store.searchProducts(stockFilterState.query);
    var countAll = searched.length;
    var countLow = 0;
    var countZero = 0;

    for (var i = 0; i < searched.length; i++) {
      var sum = store.getProductSummary(searched[i]);
      if (sum.lowCount > 0) countLow += 1;
      if (sum.zeroCount > 0 || sum.totalPieces === 0) countZero += 1;
    }

    var filtered = [];
    for (var j = 0; j < searched.length; j++) {
      var p = searched[j];
      var s = store.getProductSummary(p);
      if (stockFilterState.filter === 'low' && s.lowCount === 0) continue;
      if (stockFilterState.filter === 'zero' && s.zeroCount === 0 && s.totalPieces > 0) continue;
      filtered.push({ product: p, summary: s });
    }

    var cardsHtml = '';
    if (filtered.length === 0) {
      cardsHtml =
        '<div class="empty-state">' +
          '<div class="empty-state__icon">' + window.UI.icon('box', 24) + '</div>' +
          '<p class="text-muted">' + esc(t('stock.emptyFilter')) + '</p>' +
        '</div>';
    } else {
      for (var k = 0; k < filtered.length; k++) {
        var item = filtered[k];
        var prod = item.product;
        var summary = item.summary;
        var sizeRange = prod.sizes.length > 1
          ? prod.sizes[0] + '–' + prod.sizes[prod.sizes.length - 1]
          : prod.sizes[0];

        var badges = '';
        if (summary.totalPieces === 0) {
          badges += window.UI.statusBadge('err', t('stock.outOfStockBadge'), 'alert');
        } else {
          if (summary.lowCount > 0) {
            badges += window.UI.statusBadge('warn', t('stock.lowBadgeCount', { count: summary.lowCount }), 'alert');
          }
          if (summary.zeroCount > 0) {
            badges += window.UI.statusBadge('err', t('stock.zeroBadgeCount', { count: summary.zeroCount }), 'alert');
          }
          if (summary.lowCount === 0 && summary.zeroCount === 0) {
            badges += window.UI.statusBadge('ok', t('stock.allOkBadge'), 'check');
          }
        }

        cardsHtml +=
          '<button type="button" class="card card--interactive stack-sm" data-product-slug="' + esc(prod.slug) + '">' +
            '<div class="row-between">' +
              window.ProductArt.thumb(prod.slug, prod.colors[0], 'product-thumb--lg') +
              '<div class="stack-xs" style="min-width:0;flex:1;margin-left:12px;">' +
                '<span class="font-bold" style="font-size:17px;">' + esc(prod.name) + '</span>' +
                '<span class="text-xs text-muted">' +
                  esc(t('stock.colorsAndSizesMeta', { colors: prod.colors.length, sizes: sizeRange })) +
                '</span>' +
              '</div>' +
              '<div class="row-wrap" style="flex-shrink:0;">' +
                '<span class="font-bold" style="font-size:17px;">' + esc(store.formatMoney(prod.priceCents)) + '</span>' +
                '<span class="text-muted">' + window.UI.icon('chevronRight', 18) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
              '<span class="text-sm font-bold">' + esc(t('stock.totalPiecesLabel', { count: summary.totalPieces })) + '</span>' +
              '<div class="row-wrap">' + badges + '</div>' +
            '</div>' +
          '</button>';
      }
    }

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="row-wrap" style="gap:8px;">' +
          '<button type="button" class="btn btn--primary btn--sm" id="stock-go-new-product">' +
            window.UI.icon('plus', 16) +
            '<span>' + esc(t('stock.newProductBtn')) + '</span>' +
          '</button>' +
          '<button type="button" class="btn btn--soft btn--sm" id="stock-go-trip">' +
            window.UI.icon('bag', 16) +
            '<span>' + esc(t('stock.tripEntryBtn')) + '</span>' +
          '</button>' +
          (isOwner
            ? '<button type="button" class="btn btn--secondary btn--sm" id="stock-go-restock">' +
                window.UI.icon('grid', 16) +
                '<span>' + esc(t('stock.restockListBtn')) + '</span>' +
              '</button>'
            : '') +
        '</div>' +

        '<div class="search-box">' +
          '<div class="search-box__field">' +
            '<span class="search-box__icon">' + window.UI.icon('search', 18) + '</span>' +
            '<input type="search" class="input search-box__input" id="stock-search-input" ' +
              'placeholder="' + esc(t('stock.searchPlaceholder')) + '" value="' + esc(stockFilterState.query) + '" autocomplete="off">' +
            (stockFilterState.query
              ? '<button type="button" class="search-box__clear" id="stock-search-clear" aria-label="' + esc(t('pos.clearSearch')) + '">' + window.UI.icon('close', 16) + '</button>'
              : '') +
          '</div>' +
        '</div>' +

        '<div class="chip-row" role="tablist">' +
          '<button type="button" class="chip' + (stockFilterState.filter === 'all' ? ' is-selected' : '') + '" data-stock-filter="all">' +
            esc(t('stock.filterAll', { count: countAll })) +
          '</button>' +
          '<button type="button" class="chip' + (stockFilterState.filter === 'low' ? ' is-selected' : '') + '" data-stock-filter="low">' +
            esc(t('stock.filterLow', { count: countLow })) +
          '</button>' +
          '<button type="button" class="chip' + (stockFilterState.filter === 'zero' ? ' is-selected' : '') + '" data-stock-filter="zero">' +
            esc(t('stock.filterZero', { count: countZero })) +
          '</button>' +
        '</div>' +

        '<div class="stack-sm">' + cardsHtml + '</div>' +
      '</div>';

    var goNewBtn = document.getElementById('stock-go-new-product');
    if (goNewBtn) {
      goNewBtn.addEventListener('click', function () {
        standaloneNewProductDraft = createFreshNewProductDraft();
        window.LojumeRouter.navigate('#/estoque/novo');
      });
    }

    var goTripBtn = document.getElementById('stock-go-trip');
    if (goTripBtn) {
      goTripBtn.addEventListener('click', function () {
        completedPurchaseSnapshot = null;
        window.LojumeRouter.navigate('#/compras');
      });
    }

    var goRestockBtn = document.getElementById('stock-go-restock');
    if (goRestockBtn) {
      goRestockBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/reposicao');
      });
    }

    var searchInput = document.getElementById('stock-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var pos = this.selectionStart;
        stockFilterState.query = this.value;
        renderStockList(container);
        var nextInput = document.getElementById('stock-search-input');
        if (nextInput) {
          nextInput.focus();
          try { nextInput.setSelectionRange(pos, pos); } catch (e) {}
        }
      });
    }

    var clearBtn = document.getElementById('stock-search-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        stockFilterState.query = '';
        renderStockList(container);
        var nextInput = document.getElementById('stock-search-input');
        if (nextInput) nextInput.focus();
      });
    }

    var filterBtns = container.querySelectorAll('[data-stock-filter]');
    for (var f = 0; f < filterBtns.length; f++) {
      filterBtns[f].addEventListener('click', function () {
        stockFilterState.filter = this.getAttribute('data-stock-filter');
        renderStockList(container);
      });
    }

    var prodBtns = container.querySelectorAll('[data-product-slug]');
    for (var pb = 0; pb < prodBtns.length; pb++) {
      prodBtns[pb].addEventListener('click', function () {
        var slug = this.getAttribute('data-product-slug');
        window.LojumeRouter.navigate('#/estoque/' + encodeURIComponent(slug));
      });
    }
  }

  function pickDefaultCell(product) {
    var store = window.LojumeStore;
    for (var c = 0; c < product.colors.length; c++) {
      for (var s = 0; s < product.sizes.length; s++) {
        if (store.getVariantStock(product, product.colors[c], product.sizes[s]) > 0) {
          return { color: product.colors[c], size: product.sizes[s] };
        }
      }
    }
    return { color: product.colors[0], size: product.sizes[0] };
  }

  /* S-31 Product Color x Size Grid */
  function renderProductGrid(container, params) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    var product = store.getProductBySlug(params.slug);
    if (!product) {
      window.LojumeRouter.navigate('#/estoque', true);
      return;
    }

    var summary = store.getProductSummary(product);
    var sel = selectedCellBySlug[product.slug];
    if (!sel || product.colors.indexOf(sel.color) === -1 || product.sizes.indexOf(sel.size) === -1) {
      sel = pickDefaultCell(product);
      selectedCellBySlug[product.slug] = sel;
    }

    var min = product.minStock || 2;
    var theadCols = '<th></th>';
    for (var s = 0; s < product.sizes.length; s++) {
      theadCols += '<th>' + esc(product.sizes[s]) + '</th>';
    }

    var tbodyRows = '';
    for (var c = 0; c < product.colors.length; c++) {
      var color = product.colors[c];
      var tds = '';
      for (var si = 0; si < product.sizes.length; si++) {
        var size = product.sizes[si];
        var qty = store.getVariantStock(product, color, size);
        var stateClass = 'matrix-cell--ok';
        var tagText = t('stock.cellOk');
        if (qty === 0) {
          stateClass = 'matrix-cell--zero';
          tagText = t('stock.cellZero');
        } else if (qty < min) {
          stateClass = 'matrix-cell--low';
          tagText = t('stock.cellLow');
        }
        var isSel = sel.color === color && sel.size === size;
        tds +=
          '<td>' +
            '<button type="button" class="matrix-cell ' + stateClass + (isSel ? ' is-selected' : '') + '" ' +
              'data-cell-color="' + esc(color) + '" data-cell-size="' + esc(size) + '">' +
              '<span class="matrix-cell__num">' + qty + '</span>' +
              '<span class="matrix-cell__tag">' + esc(tagText) + '</span>' +
            '</button>' +
          '</td>';
      }
      tbodyRows += '<tr><th scope="row">' + esc(color) + '</th>' + tds + '</tr>';
    }

    var selQty = store.getVariantStock(product, sel.color, sel.size);
    var selCode = store.getVariantCode(product, sel.color, sel.size);

    /* Cost & margin strictly restricted to Owner ('dona') */
    var ownerFinanceHtml = '';
    if (state.profile === 'dona') {
      ownerFinanceHtml =
        '<div class="card card--surface stack-sm" id="owner-cost-card">' +
          '<div class="text-xs font-bold text-muted">' + esc(t('stock.ownerFinanceTitle')) + '</div>' +
          '<div class="row-between">' +
            '<span class="text-sm">' + esc(t('stock.avgCostLabel')) + '</span>' +
            '<span class="font-bold">' + esc(store.formatMoney(product.costCents)) + '</span>' +
          '</div>' +
          '<div class="row-between">' +
            '<span class="text-sm">' + esc(t('stock.marginLabel')) + '</span>' +
            '<span class="font-bold" style="color:var(--ok-ink);">' + summary.marginPercent + '%</span>' +
          '</div>' +
          '<div class="row-between">' +
            '<span class="text-sm">' + esc(t('stock.stockValueLabel')) + '</span>' +
            '<span class="font-bold">' + esc(store.formatMoney(summary.stockCostCents)) + '</span>' +
          '</div>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="card stack-xs">' +
          '<div class="row-between">' +
            window.ProductArt.thumb(product.slug, sel.color, 'product-thumb--xl') +
            '<h1 style="font-size:22px;flex:1;margin-left:12px;">' + esc(product.name) + '</h1>' +
            '<span class="big-number" style="font-size:22px;color:var(--primary-ink);">' + esc(store.formatMoney(product.priceCents)) + '</span>' +
          '</div>' +
          '<p class="text-sm text-muted">' +
            esc(t('stock.minPerSizeMeta', { total: summary.totalPieces, min: min })) +
          '</p>' +
        '</div>' +

        '<div class="stack-xs">' +
          '<div class="text-xs text-muted">' + esc(t('stock.matrixCaption')) + '</div>' +
          '<div class="matrix-wrap">' +
            '<table class="matrix-table">' +
              '<thead><tr>' + theadCols + '</tr></thead>' +
              '<tbody>' + tbodyRows + '</tbody>' +
            '</table>' +
          '</div>' +
          '<div class="row-wrap text-xs" style="padding-top:4px;">' +
            window.UI.statusBadge('ok', t('stock.legendOk'), 'check') +
            window.UI.statusBadge('warn', t('stock.legendLow'), 'alert') +
            window.UI.statusBadge('err', t('stock.legendZero'), 'alert') +
          '</div>' +
        '</div>' +

        '<div class="card stack-xs" style="border-color:var(--primary);">' +
          '<span class="text-sm font-bold">' +
            esc(state.profile === 'dona'
              ? t('stock.selectedVariantBar', {
                  color: sel.color,
                  size: sel.size,
                  qty: selQty,
                  code: selCode
                })
              : t('stock.selectedVariantBarNoCode', {
                  color: sel.color,
                  size: sel.size,
                  qty: selQty
                })) +
          '</span>' +
        '</div>' +

        ownerFinanceHtml +

        '<div class="stack-sm">' +
          '<button type="button" class="btn btn--primary btn--block" id="sell-selected-variant-btn">' +
            window.UI.icon('tag', 20) +
            '<span>' + esc(t('stock.sellPieceBtn')) + ' (' + esc(sel.color + ' · ' + sel.size) + ')</span>' +
          '</button>' +
          '<button type="button" class="btn btn--secondary btn--block" id="product-labels-btn">' +
            window.UI.icon('barcode', 20) +
            '<span>' + esc(t('stock.labelsBtn')) + '</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    var cellBtns = container.querySelectorAll('[data-cell-color]');
    for (var cb = 0; cb < cellBtns.length; cb++) {
      cellBtns[cb].addEventListener('click', function () {
        selectedCellBySlug[product.slug] = {
          color: this.getAttribute('data-cell-color'),
          size: this.getAttribute('data-cell-size')
        };
        renderProductGrid(container, params);
      });
    }

    var sellBtn = document.getElementById('sell-selected-variant-btn');
    if (sellBtn) {
      sellBtn.addEventListener('click', function () {
        var curQty = store.getVariantStock(product, sel.color, sel.size);
        var cartQty = store.getCartQtyForVariant(product.slug, sel.color, sel.size);
        var doAdd = function () {
          store.addCartItem(product.slug, sel.color, sel.size, 1);
          window.UI.toast(t('pos.addedToast', { product: product.name, color: sel.color, size: sel.size }), 'ok');
          window.LojumeRouter.navigate('#/vender');
        };
        if (curQty - cartQty <= 0) {
          window.UI.confirmZeroStock(product.name, sel.color, sel.size, doAdd);
        } else {
          doAdd();
        }
      });
    }

    var labelsBtn = document.getElementById('product-labels-btn');
    if (labelsBtn) {
      labelsBtn.addEventListener('click', function () {
        store.clearManualLabels();
        store.fillManualLabelsFromStock(product.slug);
        window.LojumeRouter.navigate('#/etiquetas?produto=' + encodeURIComponent(product.slug));
      });
    }
  }

  /* ========================================================================
     S-33 New Product with Grid (shared form for #/estoque/novo and S-34 sheet)
     ======================================================================== */
  function buildNewProductFormHtml(draft, inSheet) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;

    var priceCents = store.parseMoneyInput(draft.priceStr);
    var costCents = store.parseMoneyInput(draft.costStr);
    var showCostField = store.getState().profile === 'dona' || inSheet;
    var belowCost = priceCents > 0 && costCents > 0 && priceCents < costCents;

    var suggestions = window.STR.newProduct.colorSuggestions || [];
    var allColorPool = suggestions.slice();
    for (var dc = 0; dc < draft.colors.length; dc++) {
      if (allColorPool.indexOf(draft.colors[dc]) === -1) {
        allColorPool.push(draft.colors[dc]);
      }
    }

    var colorChipsHtml = '';
    for (var i = 0; i < allColorPool.length; i++) {
      var col = allColorPool[i];
      var isColSel = draft.colors.indexOf(col) !== -1;
      colorChipsHtml +=
        '<button type="button" class="chip' + (isColSel ? ' is-selected' : ' chip--outline') + '" data-np-color="' + esc(col) + '">' +
          esc(col) +
        '</button>';
    }

    var presets = store.getSizePresets();
    var presetChipsHtml = '';
    var activePresetSizes = [];
    for (var p = 0; p < presets.length; p++) {
      var pr = presets[p];
      var isPrSel = draft.activePreset === pr.id;
      if (isPrSel) activePresetSizes = pr.sizes;
      presetChipsHtml +=
        '<button type="button" class="chip' + (isPrSel ? ' is-selected' : '') + '" data-np-preset="' + esc(pr.id) + '">' +
          esc(t('newProduct.presets.' + pr.id)) +
        '</button>';
    }

    var sizeToggleChips = '';
    for (var s = 0; s < activePresetSizes.length; s++) {
      var sz = activePresetSizes[s];
      var isSzSel = draft.sizes.indexOf(sz) !== -1;
      sizeToggleChips +=
        '<button type="button" class="chip' + (isSzSel ? ' is-selected' : ' chip--outline') + '" data-np-size="' + esc(sz) + '">' +
          esc(sz) +
        '</button>';
    }

    var comboCount = draft.colors.length * draft.sizes.length;
    var previewInnerHtml = '';
    if (comboCount === 0) {
      previewInnerHtml = '<p class="text-sm text-muted">' + esc(t('newProduct.previewEmpty')) + '</p>';
    } else {
      var previewBadges = '';
      var maxShown = 18;
      var shown = 0;
      for (var pc = 0; pc < draft.colors.length; pc++) {
        for (var ps = 0; ps < draft.sizes.length; ps++) {
          if (shown < maxShown) {
            previewBadges +=
              '<span class="badge badge--info">' + esc(draft.colors[pc] + ' · ' + draft.sizes[ps]) + '</span>';
          }
          shown += 1;
        }
      }
      if (shown > maxShown) {
        previewBadges += '<span class="badge badge--neutral">+' + (shown - maxShown) + '</span>';
      }
      previewInnerHtml =
        '<div class="text-xs text-muted">' +
          esc(t('newProduct.previewSubtitle', { colors: draft.colors.length, sizes: draft.sizes.length })) +
        '</div>' +
        '<div class="row-wrap">' + previewBadges + '</div>';
    }

    return (
      '<div class="stack-md">' +
        (inSheet
          ? '<div class="row-between">' +
              '<h3 style="font-size:20px;">' + esc(t('newProduct.title')) + '</h3>' +
              '<button type="button" class="icon-btn" id="np-sheet-close" aria-label="' + esc(t('nav.close')) + '">' + window.UI.icon('close', 20) + '</button>' +
            '</div>'
          : '') +

        '<div class="field">' +
          '<span class="field__label">' + esc(t('newProduct.photoLabel')) + '</span>' +
          '<button type="button" class="photo-drop-stub' + (draft.hasPhoto ? ' is-filled' : '') + '" id="np-photo-toggle">' +
            (draft.hasPhoto
              ? window.ProductArt.thumb(draft.name || 'peca', draft.colors[0] || '', 'product-thumb--xl')
              : window.UI.icon('camera', 22)) +
            '<span>' + esc(draft.hasPhoto ? t('newProduct.photoAddedBtn') : t('newProduct.photoAddBtn')) + '</span>' +
          '</button>' +
        '</div>' +

        '<div class="field">' +
          '<label class="field__label" for="np-name-input">' + esc(t('newProduct.nameLabel')) + '</label>' +
          '<input type="text" class="input" id="np-name-input" placeholder="' + esc(t('newProduct.namePlaceholder')) + '" value="' + esc(draft.name) + '" autocomplete="off">' +
        '</div>' +

        '<div class="row-wrap" style="gap:12px;align-items:flex-start;">' +
          '<div class="field" style="flex:1;min-width:136px;">' +
            '<label class="field__label" for="np-price-input">' + esc(t('newProduct.priceLabel')) + '</label>' +
            '<input type="text" inputmode="decimal" class="input" id="np-price-input" placeholder="' + esc(t('newProduct.pricePlaceholder')) + '" value="' + esc(draft.priceStr) + '" autocomplete="off">' +
          '</div>' +
          (showCostField
            ? '<div class="field" style="flex:1;min-width:136px;">' +
                '<label class="field__label" for="np-cost-input">' + esc(t('newProduct.costLabel')) + '</label>' +
                '<input type="text" inputmode="decimal" class="input" id="np-cost-input" placeholder="' + esc(t('newProduct.costPlaceholder')) + '" value="' + esc(draft.costStr) + '" autocomplete="off">' +
              '</div>'
            : '') +
        '</div>' +

        '<div id="np-below-cost-alert"' + (belowCost ? '' : ' style="display:none;"') + '>' +
          '<div class="card row-wrap" style="background:var(--warn-bg);border-color:var(--warn-ink);color:var(--warn-ink);padding:12px 14px;">' +
            window.UI.icon('alert', 18) +
            '<span class="text-sm font-bold">' + esc(t('newProduct.priceBelowCostAlert')) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="stack-xs">' +
          '<span class="field__label">' + esc(t('newProduct.colorsLabel')) + '</span>' +
          '<div class="chip-row">' + colorChipsHtml + '</div>' +
          '<div class="row-between" style="gap:8px;margin-top:4px;">' +
            '<input type="text" class="input" id="np-custom-color" placeholder="' + esc(t('newProduct.colorInputPlaceholder')) + '" value="' + esc(draft.customColorStr) + '" autocomplete="off">' +
            '<button type="button" class="btn btn--soft btn--sm" id="np-add-color-btn" style="flex-shrink:0;">' +
              esc(t('newProduct.addColorBtn')) +
            '</button>' +
          '</div>' +
        '</div>' +

        '<div class="stack-xs">' +
          '<span class="field__label">' + esc(t('newProduct.sizesPresetLabel')) + '</span>' +
          '<div class="chip-row">' + presetChipsHtml + '</div>' +
        '</div>' +

        '<div class="stack-xs">' +
          '<span class="text-xs font-bold text-muted">' + esc(t('newProduct.sizesActiveLabel')) + '</span>' +
          '<div class="chip-row">' + sizeToggleChips + '</div>' +
        '</div>' +

        '<div class="card card--surface stack-xs">' +
          '<span class="font-bold text-sm">' + esc(t('newProduct.previewTitle', { count: comboCount })) + '</span>' +
          previewInnerHtml +
        '</div>' +

        (draft.errorMsg
          ? '<div class="field__error">' + window.UI.icon('alert', 15) + '<span>' + esc(draft.errorMsg) + '</span></div>'
          : '') +

        '<button type="button" class="btn btn--primary btn--block" id="np-save-btn">' +
          esc(inSheet ? t('newProduct.saveAndUseInPurchaseBtn') : t('newProduct.saveBtn')) +
        '</button>' +
      '</div>'
    );
  }

  function bindNewProductFormEvents(rootEl, draft, rerender, onSaved, inSheet) {
    var store = window.LojumeStore;
    var t = window.t;

    var closeBtn = rootEl.querySelector('#np-sheet-close');
    if (closeBtn) closeBtn.addEventListener('click', window.UI.closeModal);

    var photoBtn = rootEl.querySelector('#np-photo-toggle');
    if (photoBtn) {
      photoBtn.addEventListener('click', function () {
        draft.hasPhoto = !draft.hasPhoto;
        rerender();
      });
    }

    function updatePriceBelowCostBanner() {
      var pCents = store.parseMoneyInput(draft.priceStr);
      var cCents = store.parseMoneyInput(draft.costStr);
      var alertEl = rootEl.querySelector('#np-below-cost-alert');
      if (alertEl) {
        alertEl.style.display = (pCents > 0 && cCents > 0 && pCents < cCents) ? '' : 'none';
      }
    }

    var nameInput = rootEl.querySelector('#np-name-input');
    if (nameInput) {
      nameInput.addEventListener('input', function () {
        draft.name = this.value;
        draft.errorMsg = '';
      });
    }

    var priceInput = rootEl.querySelector('#np-price-input');
    if (priceInput) {
      priceInput.addEventListener('input', function () {
        draft.priceStr = this.value;
        draft.errorMsg = '';
        updatePriceBelowCostBanner();
      });
    }

    var costInput = rootEl.querySelector('#np-cost-input');
    if (costInput) {
      costInput.addEventListener('input', function () {
        draft.costStr = this.value;
        updatePriceBelowCostBanner();
      });
    }

    var colorBtns = rootEl.querySelectorAll('[data-np-color]');
    for (var c = 0; c < colorBtns.length; c++) {
      colorBtns[c].addEventListener('click', function () {
        var col = this.getAttribute('data-np-color');
        var idx = draft.colors.indexOf(col);
        if (idx === -1) {
          draft.colors.push(col);
        } else {
          draft.colors.splice(idx, 1);
        }
        draft.errorMsg = '';
        rerender();
      });
    }

    var customColorInput = rootEl.querySelector('#np-custom-color');
    var addColorBtn = rootEl.querySelector('#np-add-color-btn');
    function commitCustomColor() {
      var val = String(draft.customColorStr || '').trim();
      if (!val) return;
      var formatted = val.charAt(0).toUpperCase() + val.slice(1);
      if (draft.colors.indexOf(formatted) === -1) {
        draft.colors.push(formatted);
      }
      draft.customColorStr = '';
      draft.errorMsg = '';
      rerender();
    }

    if (customColorInput) {
      customColorInput.addEventListener('input', function () {
        draft.customColorStr = this.value;
      });
      customColorInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitCustomColor();
        }
      });
    }
    if (addColorBtn) {
      addColorBtn.addEventListener('click', commitCustomColor);
    }

    var presetBtns = rootEl.querySelectorAll('[data-np-preset]');
    for (var p = 0; p < presetBtns.length; p++) {
      presetBtns[p].addEventListener('click', function () {
        var pid = this.getAttribute('data-np-preset');
        draft.activePreset = pid;
        var presets = store.getSizePresets();
        for (var k = 0; k < presets.length; k++) {
          if (presets[k].id === pid) {
            draft.sizes = presets[k].sizes.slice();
            break;
          }
        }
        draft.errorMsg = '';
        rerender();
      });
    }

    var sizeBtns = rootEl.querySelectorAll('[data-np-size]');
    for (var s = 0; s < sizeBtns.length; s++) {
      sizeBtns[s].addEventListener('click', function () {
        var sz = this.getAttribute('data-np-size');
        var idx = draft.sizes.indexOf(sz);
        if (idx === -1) {
          draft.sizes.push(sz);
        } else {
          draft.sizes.splice(idx, 1);
        }
        draft.errorMsg = '';
        rerender();
      });
    }

    var saveBtn = rootEl.querySelector('#np-save-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var cleanName = String(draft.name || '').trim();
        var priceCents = store.parseMoneyInput(draft.priceStr);
        var costCents = store.parseMoneyInput(draft.costStr);

        if (!cleanName) {
          draft.errorMsg = t('newProduct.validationName');
          rerender();
          return;
        }
        if (priceCents <= 0) {
          draft.errorMsg = t('newProduct.validationPrice');
          rerender();
          return;
        }
        if (draft.colors.length === 0 || draft.sizes.length === 0) {
          draft.errorMsg = t('newProduct.validationGrid');
          rerender();
          return;
        }

        var created = store.createProduct({
          name: cleanName,
          priceCents: priceCents,
          costCents: costCents,
          colors: draft.colors,
          sizes: draft.sizes,
          hasPhoto: draft.hasPhoto
        });

        if (created) {
          var combos = created.colors.length * created.sizes.length;
          window.UI.toast(t('newProduct.savedToast', { name: created.name, count: combos }), 'ok');
          if (typeof onSaved === 'function') {
            onSaved(created, costCents);
          }
        }
      });
    }
  }

  /* S-33 Standalone Route (#/estoque/novo) */
  function renderNewProduct(container) {
    container.innerHTML =
      '<div class="page-content">' +
        '<div class="card">' +
          buildNewProductFormHtml(standaloneNewProductDraft, false) +
        '</div>' +
      '</div>';

    bindNewProductFormEvents(
      container,
      standaloneNewProductDraft,
      function () { renderNewProduct(container); },
      function (created) {
        standaloneNewProductDraft = createFreshNewProductDraft();
        window.LojumeRouter.navigate('#/estoque/' + encodeURIComponent(created.slug));
      },
      false
    );
  }

  /* S-33 Sheet Modal for S-34 "+ Produto novo" */
  function openNewProductSheet(onCreated) {
    var sheetDraft = createFreshNewProductDraft();

    function renderSheet() {
      var html = buildNewProductFormHtml(sheetDraft, true);
      var box = window.UI.openModal(html, { variant: 'sheet' });
      if (!box) return;
      bindNewProductFormEvents(
        box,
        sheetDraft,
        renderSheet,
        function (created, costCents) {
          window.UI.closeModal();
          if (typeof onCreated === 'function') onCreated(created, costCents);
        },
        true
      );
    }

    renderSheet();
  }

  /* ========================================================================
     S-34 Wholesale Trip Purchase / Stock Entry (#/compras)
     ======================================================================== */
  function openExistingProductPickerSheet(onPicked) {
    var store = window.LojumeStore;
    var draft = store.getPurchaseDraft();
    var esc = window.UI.esc;
    var t = window.t;
    var qStr = '';

    function renderPicker() {
      var list = store.searchProducts(qStr);
      var inDraftMap = {};
      for (var d = 0; d < draft.lines.length; d++) {
        inDraftMap[draft.lines[d].productSlug] = true;
      }

      var rows = '';
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        var sum = store.getProductSummary(p);
        var already = Boolean(inDraftMap[p.slug]);
        rows +=
          '<button type="button" class="list-item list-item--clickable" data-pick-trip-slug="' + esc(p.slug) + '">' +
            window.ProductArt.thumb(p.slug, p.colors[0], 'product-thumb--sm') +
            '<div class="stack-xs" style="flex:1;margin-left:10px;">' +
              '<span class="font-bold">' + esc(p.name) + '</span>' +
              '<span class="text-xs text-muted">' +
                esc(t('stock.totalPiecesLabel', { count: sum.totalPieces }) + ' · ' + store.formatMoney(p.priceCents)) +
              '</span>' +
            '</div>' +
            (already
              ? window.UI.statusBadge('info', t('tripPurchase.alreadyInListBadge'), 'check')
              : '<span style="color:var(--primary);">' + window.UI.icon('plus', 18) + '</span>') +
          '</button>';
      }

      var html =
        '<div class="row-between">' +
          '<h3 style="font-size:20px;">' + esc(t('tripPurchase.pickExistingTitle')) + '</h3>' +
          '<button type="button" class="icon-btn" id="trip-pick-close" aria-label="' + esc(t('nav.close')) + '">' + window.UI.icon('close', 20) + '</button>' +
        '</div>' +
        '<div class="search-box">' +
          '<div class="search-box__field">' +
            '<span class="search-box__icon">' + window.UI.icon('search', 18) + '</span>' +
            '<input type="search" class="input search-box__input" id="trip-pick-search" placeholder="' + esc(t('tripPurchase.pickExistingSearch')) + '" value="' + esc(qStr) + '" autocomplete="off">' +
          '</div>' +
        '</div>' +
        '<div class="list-card">' + rows + '</div>';

      var box = window.UI.openModal(html, { variant: 'sheet' });
      if (!box) return;

      var closeBtn = document.getElementById('trip-pick-close');
      if (closeBtn) closeBtn.addEventListener('click', window.UI.closeModal);

      var searchEl = document.getElementById('trip-pick-search');
      if (searchEl) {
        searchEl.addEventListener('input', function () {
          var pos = this.selectionStart;
          qStr = this.value;
          renderPicker();
          var next = document.getElementById('trip-pick-search');
          if (next) {
            next.focus();
            try { next.setSelectionRange(pos, pos); } catch (e) {}
          }
        });
      }

      var pickBtns = box.querySelectorAll('[data-pick-trip-slug]');
      for (var b = 0; b < pickBtns.length; b++) {
        pickBtns[b].addEventListener('click', function () {
          var slug = this.getAttribute('data-pick-trip-slug');
          window.UI.closeModal();
          if (typeof onPicked === 'function') onPicked(slug);
        });
      }
    }

    renderPicker();
  }

  function renderTripPurchase(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    /* Show post-completion screen with direct "Imprimir etiquetas desta compra (N)" CTA */
    if (completedPurchaseSnapshot) {
      var snap = completedPurchaseSnapshot;
      var piecesText = window.UI.formatPiecesLabel(snap.totalPieces);
      container.innerHTML =
        '<div class="page-content stack-lg" style="padding-top:24px;">' +
          '<div class="stack-sm" style="text-align:center;align-items:center;">' +
            '<div class="empty-state__icon" style="width:64px;height:64px;background:var(--ok-bg);color:var(--ok-ink);">' +
              window.UI.icon('checkCircle', 34) +
            '</div>' +
            (snap.savedOffline
              ? window.UI.statusBadge('warn', t('sync.savedOnDeviceBadge'), 'wifiOff')
              : window.UI.statusBadge('ok', t('sales.statusCompleted'), 'check')) +
            '<h1 style="font-size:24px;">' +
              esc(snap.savedOffline ? t('tripPurchase.completedOfflineHeading') : t('tripPurchase.completedHeading')) +
            '</h1>' +
            '<p class="text-sm text-muted">' +
              esc(t('tripPurchase.completedSub', { location: snap.location, date: snap.dateStr })) +
            '</p>' +
          '</div>' +

          '<div class="card stack-sm">' +
            '<div class="row-between">' +
              '<span class="text-muted font-bold">' + esc(t('tripPurchase.totalsPiecesLabel')) + '</span>' +
              '<span class="font-bold" style="font-size:18px;">' + esc(piecesText) + '</span>' +
            '</div>' +
            '<div class="row-between" style="padding-top:8px;border-top:1px solid var(--line);">' +
              '<span class="text-muted font-bold">' + esc(t('tripPurchase.totalsValueLabel')) + '</span>' +
              '<span class="big-number">' + esc(store.formatMoney(snap.totalCostCents)) + '</span>' +
            '</div>' +
          '</div>' +

          '<div class="stack-sm">' +
            '<button type="button" class="btn btn--primary btn--block" id="trip-done-labels-btn">' +
              window.UI.icon('barcode', 20) +
              '<span>' + esc(t('tripPurchase.printLabelsPurchaseBtn', { count: snap.totalPieces })) + '</span>' +
            '</button>' +
            '<button type="button" class="btn btn--soft btn--block" id="trip-done-stock-btn">' +
              window.UI.icon('box', 18) +
              '<span>' + esc(t('tripPurchase.goStockBtn')) + '</span>' +
            '</button>' +
            '<button type="button" class="btn btn--secondary btn--block" id="trip-done-new-btn">' +
              esc(t('tripPurchase.newEntryBtn')) +
            '</button>' +
          '</div>' +
        '</div>';

      var labelsBtn = document.getElementById('trip-done-labels-btn');
      var stockBtn = document.getElementById('trip-done-stock-btn');
      var newEntryBtn = document.getElementById('trip-done-new-btn');

      if (labelsBtn) {
        labelsBtn.addEventListener('click', function () {
          completedPurchaseSnapshot = null;
          store.setLabelSource('purchase');
          window.LojumeRouter.navigate('#/etiquetas?origem=compra');
        });
      }
      if (stockBtn) {
        stockBtn.addEventListener('click', function () {
          completedPurchaseSnapshot = null;
          window.LojumeRouter.navigate('#/estoque');
        });
      }
      if (newEntryBtn) {
        newEntryBtn.addEventListener('click', function () {
          completedPurchaseSnapshot = null;
          renderTripPurchase(container);
        });
      }
      return;
    }

    var draft = store.getPurchaseDraft();
    var calc = store.calculatePurchaseDraft();

    var linesHtml = '';
    if (calc.lines.length === 0) {
      linesHtml =
        '<div class="empty-state">' +
          '<div class="empty-state__icon">' + window.UI.icon('bag', 24) + '</div>' +
          '<div class="font-bold">' + esc(t('tripPurchase.emptyLinesTitle')) + '</div>' +
          '<p class="text-sm text-muted">' + esc(t('tripPurchase.emptyLinesHint')) + '</p>' +
        '</div>';
    } else {
      for (var i = 0; i < calc.lines.length; i++) {
        var ls = calc.lines[i];
        var prod = ls.product;
        var l = ls.line;

        var thSizes = '<th></th>';
        for (var s = 0; s < prod.sizes.length; s++) {
          thSizes += '<th>' + esc(prod.sizes[s]) + '</th>';
        }

        var trRows = '';
        var colorCostInputsHtml = '';
        for (var c = 0; c < prod.colors.length; c++) {
          var col = prod.colors[c];
          var tds = '';
          for (var si = 0; si < prod.sizes.length; si++) {
            var sz = prod.sizes[si];
            var qVal = (l.qtys[col] && l.qtys[col][sz]) ? l.qtys[col][sz] : 0;
            tds +=
              '<td>' +
                '<input type="number" min="0" inputmode="numeric" class="mini-qty-input" ' +
                  'data-trip-qty-slug="' + esc(prod.slug) + '" data-trip-qty-color="' + esc(col) + '" data-trip-qty-size="' + esc(sz) + '" ' +
                  'value="' + (qVal > 0 ? qVal : '') + '" placeholder="0" aria-label="' + esc(prod.name + ' ' + col + ' ' + sz) + '">' +
              '</td>';
          }
          trRows += '<tr><th scope="row">' + esc(col) + '</th>' + tds + '</tr>';

          var cCost = typeof l.costsByColor[col] === 'number' ? l.costsByColor[col] : (l.bulkCostCents || 0);
          colorCostInputsHtml +=
            '<div class="row-between" style="gap:8px;">' +
              '<span class="text-xs text-muted">' + esc(t('tripPurchase.colorCostLabel', { color: col })) + '</span>' +
              '<input type="text" inputmode="decimal" class="input" style="width:118px;min-height:40px;padding:6px 10px;text-align:right;font-weight:700;" ' +
                'data-trip-colcost-slug="' + esc(prod.slug) + '" data-trip-colcost-color="' + esc(col) + '" ' +
                'value="' + esc(store.formatDecimal(cCost)) + '" aria-label="' + esc(t('tripPurchase.colorCostLabel', { color: col })) + '">' +
            '</div>';
        }

        var bulkCostFormatted = store.formatDecimal(l.bulkCostCents || 0);

        linesHtml +=
          '<div class="card stack-md" data-trip-card="' + esc(prod.slug) + '">' +
            '<div class="row-between">' +
              window.ProductArt.thumb(prod.slug, prod.colors[0], 'product-thumb--lg') +
              '<div class="stack-xs" style="flex:1;margin-left:12px;">' +
                '<div class="row-wrap">' +
                  '<span class="font-bold" style="font-size:17px;">' + esc(prod.name) + '</span>' +
                  (l.isNewProduct ? window.UI.statusBadge('info', t('today.newTag'), 'plus') : '') +
                '</div>' +
                '<span class="text-xs text-muted">' + esc(t('tripPurchase.salePriceMeta', { price: store.formatMoney(prod.priceCents) })) + '</span>' +
              '</div>' +
              '<button type="button" class="icon-btn" data-trip-remove="' + esc(prod.slug) + '" aria-label="' + esc(t('tripPurchase.removeLineAria')) + '">' +
                window.UI.icon('trash', 18) +
              '</button>' +
            '</div>' +

            '<div class="matrix-wrap">' +
              '<table class="matrix-table">' +
                '<thead><tr>' + thSizes + '</tr></thead>' +
                '<tbody>' + trRows + '</tbody>' +
              '</table>' +
            '</div>' +

            '<div class="card card--surface stack-sm" style="padding:12px;">' +
              '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
                '<span class="text-sm font-bold">' + esc(t('tripPurchase.bulkCostLabel')) + '</span>' +
                '<div class="row-wrap" style="gap:6px;">' +
                  '<input type="text" inputmode="decimal" class="input" style="width:106px;min-height:42px;padding:6px 10px;text-align:right;font-weight:700;" ' +
                    'data-trip-bulk-input="' + esc(prod.slug) + '" value="' + esc(bulkCostFormatted) + '" aria-label="' + esc(t('tripPurchase.bulkCostLabel')) + '">' +
                  '<button type="button" class="btn btn--soft btn--sm" style="min-height:42px;" data-trip-apply-all="' + esc(prod.slug) + '">' +
                    esc(t('tripPurchase.applyCostAllBtn')) +
                  '</button>' +
                '</div>' +
              '</div>' +
              (prod.colors.length > 1 ? '<div class="stack-xs" style="padding-top:6px;border-top:1px solid var(--line);">' + colorCostInputsHtml + '</div>' : '') +
            '</div>' +

            '<div data-trip-alert="' + esc(prod.slug) + '"' + (ls.priceBelowCost ? '' : ' style="display:none;"') + '>' +
              '<div class="card row-wrap" style="background:var(--warn-bg);border-color:var(--warn-ink);color:var(--warn-ink);padding:10px 12px;">' +
                window.UI.icon('alert', 16) +
                '<span class="text-xs font-bold">' +
                  esc(t('tripPurchase.priceBelowCostAlert', {
                    sale: store.formatMoney(prod.priceCents),
                    cost: store.formatMoney(ls.maxColorCostCents)
                  })) +
                '</span>' +
              '</div>' +
            '</div>' +

            '<div class="row-between text-sm" style="padding-top:4px;border-top:1px solid var(--line);">' +
              '<span class="text-muted">' + esc(t('pos.subtotalLabel')) + '</span>' +
              '<span class="font-bold" data-trip-line-summary="' + esc(prod.slug) + '">' +
                esc(t('tripPurchase.lineSummary', {
                  pieces: window.UI.formatPiecesLabel(ls.linePieces),
                  cost: store.formatMoney(ls.lineCostCents)
                })) +
              '</span>' +
            '</div>' +
          '</div>';
      }
    }

    var piecesTotalLabel = window.UI.formatPiecesLabel(calc.totalPieces);

    container.innerHTML =
      '<div class="page-content page-content--has-sticky-cta stack-md">' +
        (!state.isOnline
          ? '<div class="card row-between" style="background:var(--warn-bg);border-color:var(--warn-ink);color:var(--warn-ink);padding:12px 14px;">' +
              '<span class="text-sm font-bold">' + esc(t('tripPurchase.offlineSavedNote')) + '</span>' +
              window.UI.statusBadge('warn', t('sync.savedOnDeviceBadge'), 'wifiOff') +
            '</div>'
          : '') +

        '<div class="card stack-sm">' +
          '<div class="row-wrap" style="gap:12px;align-items:flex-start;">' +
            '<div class="field" style="flex:1.4;min-width:170px;">' +
              '<label class="field__label" for="trip-location-input">' + esc(t('tripPurchase.locationLabel')) + '</label>' +
              '<input type="text" class="input" id="trip-location-input" placeholder="' + esc(t('tripPurchase.locationPlaceholder')) + '" value="' + esc(draft.location) + '" autocomplete="off">' +
            '</div>' +
            '<div class="field" style="flex:1;min-width:126px;">' +
              '<label class="field__label" for="trip-date-input">' + esc(t('tripPurchase.dateLabel')) + '</label>' +
              '<input type="text" class="input" id="trip-date-input" value="' + esc(draft.dateStr) + '" autocomplete="off">' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="row-between" style="gap:10px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn--soft" style="flex:1;" id="trip-add-existing-btn">' +
            esc(t('tripPurchase.addExistingBtn')) +
          '</button>' +
          '<button type="button" class="btn btn--secondary" style="flex:1;" id="trip-add-new-btn">' +
            esc(t('tripPurchase.addNewBtn')) +
          '</button>' +
        '</div>' +

        '<div class="stack-md">' + linesHtml + '</div>' +

        '<div class="card card--highlight row-between">' +
          '<div class="stack-xs">' +
            '<span class="text-sm text-muted font-bold">' + esc(t('tripPurchase.totalsPiecesLabel')) + '</span>' +
            '<span class="font-bold" style="font-size:18px;" id="trip-totals-pieces">' + esc(piecesTotalLabel) + '</span>' +
          '</div>' +
          '<div class="stack-xs" style="text-align:right;">' +
            '<span class="text-sm text-muted font-bold">' + esc(t('tripPurchase.totalsValueLabel')) + '</span>' +
            '<span class="big-number" id="trip-totals-cost">' + esc(store.formatMoney(calc.totalCostCents)) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="sticky-cta-bar">' +
        '<div class="sticky-cta-bar__inner">' +
          '<button type="button" class="btn btn--primary btn--block" id="trip-complete-btn"' + (calc.totalPieces === 0 ? ' disabled' : '') + '>' +
            esc(calc.totalPieces > 0
              ? t('tripPurchase.completeBtn', { pieces: piecesTotalLabel, amount: store.formatMoney(calc.totalCostCents) })
              : t('tripPurchase.completeDisabledBtn')) +
          '</button>' +
        '</div>' +
      '</div>';

    function refreshLiveTotalsInDom() {
      var fresh = store.calculatePurchaseDraft();
      var freshPiecesText = window.UI.formatPiecesLabel(fresh.totalPieces);
      var tpEl = document.getElementById('trip-totals-pieces');
      var tcEl = document.getElementById('trip-totals-cost');
      var ctaEl = document.getElementById('trip-complete-btn');
      if (tpEl) tpEl.textContent = freshPiecesText;
      if (tcEl) tcEl.textContent = store.formatMoney(fresh.totalCostCents);
      if (ctaEl) {
        ctaEl.disabled = fresh.totalPieces === 0;
        ctaEl.textContent = fresh.totalPieces > 0
          ? t('tripPurchase.completeBtn', { pieces: freshPiecesText, amount: store.formatMoney(fresh.totalCostCents) })
          : t('tripPurchase.completeDisabledBtn');
      }
      for (var m = 0; m < fresh.lines.length; m++) {
        var fl = fresh.lines[m];
        var sumEl = container.querySelector('[data-trip-line-summary="' + fl.product.slug + '"]');
        if (sumEl) {
          sumEl.textContent = t('tripPurchase.lineSummary', {
            pieces: window.UI.formatPiecesLabel(fl.linePieces),
            cost: store.formatMoney(fl.lineCostCents)
          });
        }
        var alEl = container.querySelector('[data-trip-alert="' + fl.product.slug + '"]');
        if (alEl) {
          alEl.style.display = fl.priceBelowCost ? '' : 'none';
        }
      }
    }

    var locInput = document.getElementById('trip-location-input');
    var dtInput = document.getElementById('trip-date-input');
    if (locInput) {
      locInput.addEventListener('input', function () {
        store.setPurchaseHeader(this.value, null, true);
      });
    }
    if (dtInput) {
      dtInput.addEventListener('input', function () {
        store.setPurchaseHeader(null, this.value, true);
      });
    }

    var addExBtn = document.getElementById('trip-add-existing-btn');
    if (addExBtn) {
      addExBtn.addEventListener('click', function () {
        openExistingProductPickerSheet(function (slug) {
          store.addPurchaseLine(slug);
        });
      });
    }

    var addNewBtn = document.getElementById('trip-add-new-btn');
    if (addNewBtn) {
      addNewBtn.addEventListener('click', function () {
        openNewProductSheet(function (created, costCents) {
          store.addPurchaseLine(created.slug, {
            costCents: costCents > 0 ? costCents : 0,
            isNewProduct: true
          });
        });
      });
    }

    var removeBtns = container.querySelectorAll('[data-trip-remove]');
    for (var rb = 0; rb < removeBtns.length; rb++) {
      removeBtns[rb].addEventListener('click', function () {
        store.removePurchaseLine(this.getAttribute('data-trip-remove'));
      });
    }

    var qtyInputs = container.querySelectorAll('[data-trip-qty-slug]');
    for (var qi = 0; qi < qtyInputs.length; qi++) {
      qtyInputs[qi].addEventListener('input', function () {
        var sg = this.getAttribute('data-trip-qty-slug');
        var cl = this.getAttribute('data-trip-qty-color');
        var sz = this.getAttribute('data-trip-qty-size');
        store.setPurchaseVariantQty(sg, cl, sz, parseInt(this.value || '0', 10), true);
        refreshLiveTotalsInDom();
      });
    }

    var colCostInputs = container.querySelectorAll('[data-trip-colcost-slug]');
    for (var ci = 0; ci < colCostInputs.length; ci++) {
      colCostInputs[ci].addEventListener('input', function () {
        var sg = this.getAttribute('data-trip-colcost-slug');
        var cl = this.getAttribute('data-trip-colcost-color');
        store.setPurchaseColorCost(sg, cl, store.parseMoneyInput(this.value), true);
        refreshLiveTotalsInDom();
      });
    }

    var bulkInputs = container.querySelectorAll('[data-trip-bulk-input]');
    for (var bi = 0; bi < bulkInputs.length; bi++) {
      bulkInputs[bi].addEventListener('input', function () {
        var sg = this.getAttribute('data-trip-bulk-input');
        var prod = store.getProductBySlug(sg);
        var cents = store.parseMoneyInput(this.value);
        if (prod && prod.colors.length === 1) {
          store.setPurchaseColorCost(sg, prod.colors[0], cents, true);
        }
        var dRef = store.getPurchaseDraft();
        for (var dl = 0; dl < dRef.lines.length; dl++) {
          if (dRef.lines[dl].productSlug === sg) {
            dRef.lines[dl].bulkCostCents = cents;
            break;
          }
        }
        refreshLiveTotalsInDom();
      });
    }

    var applyAllBtns = container.querySelectorAll('[data-trip-apply-all]');
    for (var ab = 0; ab < applyAllBtns.length; ab++) {
      applyAllBtns[ab].addEventListener('click', function () {
        var sg = this.getAttribute('data-trip-apply-all');
        var inp = container.querySelector('[data-trip-bulk-input="' + sg + '"]');
        var cents = inp ? store.parseMoneyInput(inp.value) : 0;
        var prod = store.getProductBySlug(sg);
        store.applyPurchaseBulkCost(sg, cents);
        if (prod) {
          window.UI.toast(t('tripPurchase.costAppliedToast', {
            amount: store.formatMoney(cents),
            product: prod.name
          }), 'ok');
        }
      });
    }

    var completeBtn = document.getElementById('trip-complete-btn');
    if (completeBtn) {
      completeBtn.addEventListener('click', function () {
        var record = store.completeTripPurchase();
        if (record) {
          completedPurchaseSnapshot = record;
          window.UI.toast(t('tripPurchase.completedToast', {
            pieces: window.UI.formatPiecesLabel(record.totalPieces)
          }), 'ok');
          var liveContainer = document.getElementById('screen-container') || container;
          renderTripPurchase(liveContainer);
        }
      });
    }
  }

  /* ========================================================================
     S-35 Replenishment List — Owner (#/reposicao)
     ======================================================================== */
  function renderRestockList(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    if (state.profile !== 'dona') {
      container.innerHTML =
        '<div class="page-content stack-md">' +
          '<div class="empty-state">' +
            '<div class="empty-state__icon">' + window.UI.icon('shield', 24) + '</div>' +
            '<h1 style="font-size:20px;">' + esc(t('restock.ownerOnlyTitle')) + '</h1>' +
            '<p class="text-sm text-muted">' + esc(t('restock.ownerOnlyDesc')) + '</p>' +
          '</div>' +
        '</div>';
      return;
    }

    var rep = store.getReplenishmentList(restockPeriod);

    var groupsHtml = '';
    if (rep.groups.length === 0) {
      groupsHtml =
        '<div class="empty-state">' +
          '<div class="empty-state__icon">' + window.UI.icon('checkCircle', 24) + '</div>' +
          '<p class="text-muted">' + esc(t('restock.emptyText')) + '</p>' +
        '</div>';
    } else {
      for (var i = 0; i < rep.groups.length; i++) {
        var g = rep.groups[i];
        var vRows = '';
        for (var j = 0; j < g.variants.length; j++) {
          var v = g.variants[j];
          var stockBadge = v.currentStock === 0
            ? window.UI.statusBadge('err', t('restock.stockNowZero'), 'alert')
            : window.UI.statusBadge('warn', t('restock.stockNowLow', { qty: v.currentStock }), 'alert');
          vRows +=
            '<div class="list-item">' +
              window.ProductArt.thumb(g.product.slug, v.color, 'product-thumb--sm') +
              '<div class="stack-xs" style="flex:1;margin-left:10px;">' +
                '<span class="font-bold">' + esc(v.color + ' · Tam. ' + v.size) + '</span>' +
                '<div>' + stockBadge + '</div>' +
              '</div>' +
              '<span class="badge badge--info">' +
                window.UI.icon('tag', 13) +
                '<span>' + esc(t('restock.soldCountLabel', { qty: v.soldQty })) + '</span>' +
              '</span>' +
            '</div>';
        }
        groupsHtml +=
          '<div class="stack-xs">' +
            '<div class="row-between">' +
              '<span class="section-title">' + esc(g.product.name) + '</span>' +
              '<span class="text-xs text-muted">' + esc(t('stock.avgCostLabel') + ': ' + store.formatMoney(g.product.costCents)) + '</span>' +
            '</div>' +
            '<div class="list-card">' + vRows + '</div>' +
          '</div>';
      }
    }

    container.innerHTML =
      '<div class="page-content page-content--has-sticky-cta stack-md">' +
        '<div class="stack-xs">' +
          '<p class="text-sm text-muted">' + esc(t('restock.subtitle')) + '</p>' +
          '<div class="chip-row">' +
            '<button type="button" class="chip' + (restockPeriod === '7d' ? ' is-selected' : '') + '" data-restock-period="7d">' + esc(t('restock.period7d')) + '</button>' +
            '<button type="button" class="chip' + (restockPeriod === 'today' ? ' is-selected' : '') + '" data-restock-period="today">' + esc(t('restock.periodToday')) + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="card card--surface row-between">' +
          '<span class="text-sm font-bold">' +
            esc(t('restock.summaryCard', {
              variants: rep.totalVariants,
              sold: window.UI.formatPiecesLabel(rep.totalSold)
            })) +
          '</span>' +
          '<button type="button" class="btn btn--soft btn--sm" id="restock-share-btn">' +
            window.UI.icon('share', 16) +
            '<span>' + esc(t('restock.shareBtn')) + '</span>' +
          '</button>' +
        '</div>' +

        '<div class="stack-md">' + groupsHtml + '</div>' +
      '</div>' +
      '<div class="sticky-cta-bar">' +
        '<div class="sticky-cta-bar__inner">' +
          '<button type="button" class="btn btn--primary btn--block" id="restock-start-trip-btn"' + (rep.groups.length === 0 ? ' disabled' : '') + '>' +
            window.UI.icon('bag', 18) +
            '<span>' + esc(t('restock.startTripBtn')) + '</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    var periodBtns = container.querySelectorAll('[data-restock-period]');
    for (var pb = 0; pb < periodBtns.length; pb++) {
      periodBtns[pb].addEventListener('click', function () {
        restockPeriod = this.getAttribute('data-restock-period');
        renderRestockList(container);
      });
    }

    var shareBtn = document.getElementById('restock-share-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        window.UI.toast(t('restock.sharedToast'), 'ok');
      });
    }

    var startTripBtn = document.getElementById('restock-start-trip-btn');
    if (startTripBtn) {
      startTripBtn.addEventListener('click', function () {
        completedPurchaseSnapshot = null;
        var count = store.prefillTripFromReplenishment(restockPeriod);
        window.UI.toast(t('restock.prefilledToast', { count: count }), 'ok');
        window.LojumeRouter.navigate('#/compras');
      });
    }
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderStockList = renderStockList;
  window.LojumeScreens.renderProductGrid = renderProductGrid;
  window.LojumeScreens.renderNewProduct = renderNewProduct;
  window.LojumeScreens.openNewProductSheet = openNewProductSheet;
  window.LojumeScreens.renderTripPurchase = renderTripPurchase;
  window.LojumeScreens.renderRestockList = renderRestockList;
})();
