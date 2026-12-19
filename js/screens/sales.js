/* S-20 Sales List (#/vendas), S-21 Sale Detail (#/vendas/:id), S-22 Cancel Sale (#/vendas/:id/cancelar), S-23 Exchange/Return (#/vendas/:id/troca & #/troca) */
(function () {
  'use strict';

  var salesUi = {
    query: '',
    filter: 'all' /* 'all' | 'balcao' | 'whatsapp' | 'instagram' | 'pending' */
  };

  var cancelDraft = {
    saleId: null,
    reasonKey: '',
    note: '',
    waitingApproval: false,
    approvedByOwner: false,
    errorMsg: '',
    timerId: null
  };

  var exchangeFromSaleDraft = {
    saleId: null,
    qtysByIndex: {}
  };

  var standaloneExchangeDraft = {
    query: '',
    activeSlug: null,
    activeColor: null,
    activeSize: null,
    returnedItems: []
  };

  function getSaleStatusBadge(sale) {
    var t = window.t;
    if (sale.syncStatus === 'pending') {
      return window.UI.statusBadge('warn', t('sales.statusPending'), 'clock');
    }
    if (sale.syncStatus === 'cancelled') {
      return window.UI.statusBadge('err', t('sales.statusCancelled'), 'alert');
    }
    return window.UI.statusBadge('ok', t('sales.statusCompleted'), 'check');
  }

  /* S-20 Sales List */
  function renderSalesList(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    var q = store.normalizeText(salesUi.query);
    var hasAnyPending = false;
    var filtered = [];
    var filteredSumCents = 0;

    for (var i = 0; i < state.sales.length; i++) {
      var s = state.sales[i];
      if (s.syncStatus === 'pending') hasAnyPending = true;

      if (salesUi.filter === 'pending' && s.syncStatus !== 'pending') continue;
      if (
        salesUi.filter !== 'all' &&
        salesUi.filter !== 'pending' &&
        s.channel !== salesUi.filter
      ) {
        continue;
      }

      if (q) {
        var itemNames = [];
        for (var ii = 0; ii < s.items.length; ii++) {
          itemNames.push(s.items[ii].productName + ' ' + s.items[ii].color + ' ' + s.items[ii].size);
        }
        var hay = store.normalizeText(
          s.number + ' ' +
          (s.provisionalNumber || '') + ' ' +
          s.seller + ' ' +
          (s.customer ? s.customer.name : '') + ' ' +
          itemNames.join(' ')
        );
        if (hay.indexOf(q) === -1) continue;
      }

      filtered.push(s);
      if (s.syncStatus !== 'cancelled') {
        var refund = (s.exchangeInfo && s.exchangeInfo.refundCents) || 0;
        filteredSumCents += Math.max(0, s.totalCents - refund);
      }
    }

    var listHtml = '';
    if (filtered.length === 0) {
      listHtml =
        '<div class="empty-state">' +
          '<div class="empty-state__icon">' + window.UI.icon('receipt', 24) + '</div>' +
          '<p class="text-muted">' + esc(t('sales.emptySales')) + '</p>' +
        '</div>';
    } else {
      var rows = '';
      for (var j = 0; j < filtered.length; j++) {
        var sale = filtered[j];
        var chLabel = t('pos.channels.' + sale.channel);
        var custName = sale.customer ? sale.customer.name : t('pos.customerConsumer');
        var pieceCount = 0;
        for (var pc = 0; pc < sale.items.length; pc++) pieceCount += sale.items[pc].qty;

        var exchangeBadge = sale.isExchange
          ? window.UI.statusBadge('info', t('sales.statusExchange'), 'exchange')
          : '';

        rows +=
          '<button type="button" class="list-item list-item--clickable" data-sale-id="' + esc(sale.id) + '">' +
            '<div class="stack-xs" style="min-width:0;flex:1;">' +
              '<div class="row-wrap">' +
                '<span class="font-bold" style="font-size:16px;">' + esc(sale.number) + '</span>' +
                '<span class="text-xs text-muted">' + esc(sale.timeStr) + '</span>' +
                getSaleStatusBadge(sale) +
                exchangeBadge +
              '</div>' +
              '<div class="text-sm text-muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
                esc(sale.seller + ' · ' + chLabel + ' · ' + custName + ' · ' + window.UI.formatPiecesLabel(pieceCount)) +
              '</div>' +
            '</div>' +
            '<div class="row-wrap" style="flex-shrink:0;">' +
              '<span class="font-bold" style="font-size:16px;">' + esc(store.formatMoney(sale.totalCents)) + '</span>' +
              '<span class="text-muted">' + window.UI.icon('chevronRight', 18) + '</span>' +
            '</div>' +
          '</button>';
      }
      listHtml = '<div class="list-card">' + rows + '</div>';
    }

    var filterDefs = [
      { id: 'all', label: t('sales.filterAll') },
      { id: 'balcao', label: t('sales.filterBalcao') },
      { id: 'whatsapp', label: t('sales.filterWhatsapp') },
      { id: 'instagram', label: t('sales.filterInstagram') }
    ];
    if (hasAnyPending || salesUi.filter === 'pending') {
      filterDefs.push({ id: 'pending', label: t('sales.filterPending') });
    }

    var filterChipsHtml = '';
    for (var f = 0; f < filterDefs.length; f++) {
      var fd = filterDefs[f];
      filterChipsHtml +=
        '<button type="button" class="chip' + (salesUi.filter === fd.id ? ' is-selected' : '') + '" data-sales-filter="' + esc(fd.id) + '">' +
          esc(fd.label) +
        '</button>';
    }

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
          '<div class="text-sm font-bold text-muted">' +
            esc(t('sales.summaryBar', { count: filtered.length, total: store.formatMoney(filteredSumCents) })) +
          '</div>' +
          '<button type="button" class="btn btn--soft btn--sm" id="sales-standalone-exchange-btn">' +
            window.UI.icon('exchange', 16) +
            '<span>' + esc(t('sales.standaloneExchangeBtn')) + '</span>' +
          '</button>' +
        '</div>' +

        '<div class="search-box">' +
          '<div class="search-box__field">' +
            '<span class="search-box__icon">' + window.UI.icon('search', 18) + '</span>' +
            '<input type="search" class="input search-box__input" id="sales-search-input" ' +
              'placeholder="' + esc(t('sales.searchPlaceholder')) + '" value="' + esc(salesUi.query) + '" autocomplete="off">' +
            (salesUi.query
              ? '<button type="button" class="search-box__clear" id="sales-search-clear" aria-label="' + esc(t('pos.clearSearch')) + '">' + window.UI.icon('close', 16) + '</button>'
              : '') +
          '</div>' +
        '</div>' +

        '<div class="chip-row">' + filterChipsHtml + '</div>' +

        listHtml +
      '</div>';

    var standaloneBtn = document.getElementById('sales-standalone-exchange-btn');
    if (standaloneBtn) {
      standaloneBtn.addEventListener('click', function () {
        standaloneExchangeDraft.returnedItems = [];
        standaloneExchangeDraft.activeSlug = null;
        standaloneExchangeDraft.query = '';
        window.LojumeRouter.navigate('#/troca');
      });
    }

    var searchInput = document.getElementById('sales-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var pos = this.selectionStart;
        salesUi.query = this.value;
        renderSalesList(container);
        var nextEl = document.getElementById('sales-search-input');
        if (nextEl) {
          nextEl.focus();
          try { nextEl.setSelectionRange(pos, pos); } catch (e) {}
        }
      });
    }

    var clearBtn = document.getElementById('sales-search-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        salesUi.query = '';
        renderSalesList(container);
        var nextEl = document.getElementById('sales-search-input');
        if (nextEl) nextEl.focus();
      });
    }

    var chipBtns = container.querySelectorAll('[data-sales-filter]');
    for (var cb = 0; cb < chipBtns.length; cb++) {
      chipBtns[cb].addEventListener('click', function () {
        salesUi.filter = this.getAttribute('data-sales-filter');
        renderSalesList(container);
      });
    }

    var saleBtns = container.querySelectorAll('[data-sale-id]');
    for (var sb = 0; sb < saleBtns.length; sb++) {
      saleBtns[sb].addEventListener('click', function () {
        window.LojumeRouter.navigate('#/vendas/' + encodeURIComponent(this.getAttribute('data-sale-id')));
      });
    }
  }

  /* S-21 Sale Detail */
  function renderSaleDetail(container, params) {
    var store = window.LojumeStore;
    var sale = store.getSaleById(params.id);
    if (!sale) {
      window.LojumeRouter.navigate('#/vendas', true);
      return;
    }

    var esc = window.UI.esc;
    var t = window.t;
    var chLabel = t('pos.channels.' + sale.channel);
    var custName = sale.customer
      ? (sale.customer.name + (sale.customer.phone ? ' · ' + sale.customer.phone : ''))
      : t('pos.customerConsumer');
    var isCancelled = sale.syncStatus === 'cancelled';

    var cancelledBannerHtml = '';
    if (isCancelled && sale.cancelInfo) {
      cancelledBannerHtml =
        '<div class="card stack-xs" style="background:var(--err-bg);border-color:var(--err-ink);color:var(--err-ink);">' +
          '<div class="row-wrap font-bold">' +
            window.UI.icon('alert', 18) +
            '<span>' + esc(t('sales.cancelledCardTitle')) + '</span>' +
          '</div>' +
          '<div class="text-sm">' +
            esc(t('sales.cancelledMetaLine', {
              by: sale.cancelInfo.cancelledBy,
              time: sale.cancelInfo.timeStr,
              reason: sale.cancelInfo.reason
            })) +
          '</div>' +
        '</div>';
    }

    var returnedExchangeSection = '';
    if (sale.isExchange && sale.exchangeInfo && Array.isArray(sale.exchangeInfo.returnedItems)) {
      var retRows = '';
      for (var r = 0; r < sale.exchangeInfo.returnedItems.length; r++) {
        var rit = sale.exchangeInfo.returnedItems[r];
        retRows +=
          '<div class="list-item">' +
            window.ProductArt.thumb(rit.productSlug || rit.productName, rit.color, 'product-thumb--sm') +
            '<div class="stack-xs" style="flex:1;margin-left:10px;">' +
              '<span class="font-bold">' + esc(rit.productName + ' · ' + rit.color + ' · ' + rit.size) + '</span>' +
              '<span class="text-xs text-muted">' +
                esc(t('pos.unitTimesQty', { qty: rit.qty, price: store.formatMoney(rit.unitCreditCents) })) +
              '</span>' +
            '</div>' +
            '<span class="font-bold" style="color:var(--primary-ink);">−' + esc(store.formatMoney(rit.lineCreditCents)) + '</span>' +
          '</div>';
      }
      returnedExchangeSection =
        '<div class="stack-xs">' +
          '<h2 class="section-title">' + esc(t('sales.returnedItemsHeading')) + '</h2>' +
          '<div class="list-card">' + retRows + '</div>' +
        '</div>';
    }

    var totalPieces = 0;
    var itemRows = '';
    for (var i = 0; i < sale.items.length; i++) {
      var it = sale.items[i];
      totalPieces += it.qty;
      var lineNet = it.qty * it.unitPriceCents - (it.discountCents || 0);
      itemRows +=
        '<div class="list-item">' +
          window.ProductArt.thumb(it.productSlug || it.productName, it.color, 'product-thumb--sm') +
          '<div class="stack-xs" style="flex:1;margin-left:10px;">' +
            '<span class="font-bold">' + esc(it.productName + ' · ' + it.color + ' · ' + it.size) + '</span>' +
            '<span class="text-xs text-muted">' +
              esc(t('pos.unitTimesQty', { qty: it.qty, price: store.formatMoney(it.unitPriceCents) })) +
            '</span>' +
          '</div>' +
          '<span class="font-bold">' + esc(store.formatMoney(lineNet)) + '</span>' +
        '</div>';
    }

    var itemsSectionHtml = sale.items.length > 0
      ? '<div class="stack-xs">' +
          '<h2 class="section-title">' + esc(t('sales.itemsHeading', { pieces: window.UI.formatPiecesLabel(totalPieces) })) + '</h2>' +
          '<div class="list-card">' + itemRows + '</div>' +
        '</div>'
      : '';

    var payRows = '';
    if (sale.payments.length === 0 && sale.isExchange) {
      payRows =
        '<div class="text-sm text-muted">' + esc(t('completed.noExtraPayment')) + '</div>';
    } else {
      for (var p = 0; p < sale.payments.length; p++) {
        var pay = sale.payments[p];
        payRows +=
          '<div class="row-between text-sm">' +
            '<span>' + esc(t('payment.methods.' + pay.method)) + '</span>' +
            '<span class="font-bold">' + esc(store.formatMoney(pay.amountCents)) + '</span>' +
          '</div>';
      }
    }

    var allDiscount = (sale.itemDiscountsCents || 0) + (sale.orderDiscountCents || 0);
    if (!sale.isExchange && allDiscount === 0 && sale.subtotalCents > sale.totalCents) {
      allDiscount = sale.subtotalCents - sale.totalCents;
    }

    var exchangeCreditCents = (sale.exchangeInfo && sale.exchangeInfo.creditCents) || 0;
    var exchangeRefundCents = (sale.exchangeInfo && sale.exchangeInfo.refundCents) || 0;

    var actionsHtml;
    if (isCancelled) {
      actionsHtml =
        '<div class="stack-sm">' +
          '<button type="button" class="btn btn--primary btn--block" id="detail-cancel-receipt-btn">' +
            window.UI.icon('receipt', 18) +
            '<span>' + esc(t('sales.cancelReceiptBtn')) + '</span>' +
          '</button>' +
        '</div>';
    } else {
      actionsHtml =
        '<div class="stack-sm">' +
          '<button type="button" class="btn btn--primary btn--block" id="detail-reprint-btn">' +
            window.UI.icon('printer', 18) +
            '<span>' + esc(sale.isExchange ? t('sales.reprintExchangeBtn') : t('sales.reprintBtn')) + '</span>' +
          '</button>' +
          '<div class="row-between" style="gap:10px;">' +
            (sale.items.length > 0
              ? '<button type="button" class="btn btn--secondary" style="flex:1;" id="detail-exchange-btn">' +
                  esc(t('sales.exchangeBtn')) +
                '</button>'
              : '') +
            '<button type="button" class="btn btn--danger" style="flex:1;" id="detail-cancel-btn">' +
              esc(t('sales.cancelSaleBtn')) +
            '</button>' +
          '</div>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="page-content stack-md">' +
        cancelledBannerHtml +

        '<div class="card stack-sm">' +
          '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
            '<h1 style="font-size:22px;">' + esc(sale.number) + '</h1>' +
            '<div class="row-wrap">' +
              getSaleStatusBadge(sale) +
              (sale.isExchange ? window.UI.statusBadge('info', t('sales.statusExchange'), 'exchange') : '') +
            '</div>' +
          '</div>' +
          '<div class="stack-xs text-sm text-muted">' +
            '<div>' + esc(t('sales.dateMeta', { time: sale.dateStr + ' ' + sale.timeStr })) + '</div>' +
            '<div>' + esc(t('sales.sellerMeta', { seller: sale.seller })) + '</div>' +
            '<div>' + esc(t('sales.channelMeta', { channel: chLabel })) + '</div>' +
            '<div>' + esc(t('sales.customerMeta', { customer: custName })) + '</div>' +
            (sale.exchangeInfo && sale.exchangeInfo.originSaleNumber
              ? '<div>' + esc(t('sales.exchangeOriginMeta', { num: sale.exchangeInfo.originSaleNumber })) + '</div>'
              : '') +
          '</div>' +
        '</div>' +

        returnedExchangeSection +
        itemsSectionHtml +

        '<div class="card stack-sm">' +
          '<h2 class="section-title">' + esc(t('sales.paymentsHeading')) + '</h2>' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('pos.subtotalLabel')) + '</span>' +
            '<span>' + esc(store.formatMoney(sale.subtotalCents)) + '</span>' +
          '</div>' +
          (allDiscount > 0
            ? '<div class="row-between text-sm">' +
                '<span class="text-muted">' + esc(t('pos.discountLabel')) + '</span>' +
                '<span style="color:var(--ok-ink);font-weight:700;">-' + esc(store.formatMoney(allDiscount)) + '</span>' +
              '</div>'
            : '') +
          (exchangeCreditCents > 0
            ? '<div class="row-between text-sm">' +
                '<span class="text-muted">' + esc(t('pos.exchangeCreditRow')) + '</span>' +
                '<span style="color:var(--primary-ink);font-weight:700;">−' + esc(store.formatMoney(exchangeCreditCents)) + '</span>' +
              '</div>'
            : '') +
          '<div class="row-between" style="padding:8px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);">' +
            '<span class="font-bold">' + esc(t('receipt.totalRow')) + '</span>' +
            '<span class="big-number" style="font-size:24px;">' + esc(store.formatMoney(sale.totalCents)) + '</span>' +
          '</div>' +
          payRows +
          (exchangeRefundCents > 0
            ? '<div class="row-between text-sm" style="color:var(--ok-ink);font-weight:700;">' +
                '<span>' + esc(t('pos.exchangeRefundRow')) + '</span>' +
                '<span>' + esc(store.formatMoney(exchangeRefundCents)) + '</span>' +
              '</div>'
            : '') +
          (sale.changeCents > 0
            ? '<div class="row-between text-sm" style="color:var(--ok-ink);font-weight:700;">' +
                '<span>' + esc(t('receipt.changeRow')) + '</span>' +
                '<span>' + esc(store.formatMoney(sale.changeCents)) + '</span>' +
              '</div>'
            : '') +
        '</div>' +

        actionsHtml +
      '</div>';

    var reprintBtn = document.getElementById('detail-reprint-btn');
    var cancelReceiptBtn = document.getElementById('detail-cancel-receipt-btn');
    var exchangeBtn = document.getElementById('detail-exchange-btn');
    var cancelBtn = document.getElementById('detail-cancel-btn');

    if (reprintBtn) {
      reprintBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/recibo/' + encodeURIComponent(sale.id) + '?via=2');
      });
    }
    if (cancelReceiptBtn) {
      cancelReceiptBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/recibo/' + encodeURIComponent(sale.id) + '?tipo=cancelamento');
      });
    }
    if (exchangeBtn) {
      exchangeBtn.addEventListener('click', function () {
        exchangeFromSaleDraft.saleId = null;
        window.LojumeRouter.navigate('#/vendas/' + encodeURIComponent(sale.id) + '/troca');
      });
    }
    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        cancelDraft.saleId = null;
        window.LojumeRouter.navigate('#/vendas/' + encodeURIComponent(sale.id) + '/cancelar');
      });
    }
  }

  /* S-22 Cancel Sale Screen (#/vendas/:id/cancelar) */
  function renderCancelSale(container, params) {
    var store = window.LojumeStore;
    var state = store.getState();
    var sale = store.getSaleById(params.id);
    if (!sale || sale.syncStatus === 'cancelled') {
      window.LojumeRouter.navigate(sale ? '#/vendas/' + encodeURIComponent(sale.id) : '#/vendas', true);
      return;
    }

    if (cancelDraft.saleId !== sale.id) {
      if (cancelDraft.timerId) {
        clearTimeout(cancelDraft.timerId);
      }
      cancelDraft = {
        saleId: sale.id,
        reasonKey: '',
        note: '',
        waitingApproval: false,
        approvedByOwner: false,
        errorMsg: '',
        timerId: null
      };
    }

    var esc = window.UI.esc;
    var t = window.t;
    var canDirect = store.canEmployeeCancelDirectly(sale);
    var requiresOwnerApproval = !canDirect && !cancelDraft.approvedByOwner;
    var windowMin = (state.permissions && typeof state.permissions.cancelOwnWindowMinutes === 'number')
      ? state.permissions.cancelOwnWindowMinutes
      : 15;

    var reasonKeys = ['erro', 'desistiu', 'outro'];
    var reasonChips = '';
    for (var i = 0; i < reasonKeys.length; i++) {
      var rk = reasonKeys[i];
      reasonChips +=
        '<button type="button" class="chip' + (cancelDraft.reasonKey === rk ? ' is-selected' : '') + '" data-cancel-reason="' + esc(rk) + '">' +
          esc(t('cancelSale.reasons.' + rk)) +
        '</button>';
    }

    var approvalBlockHtml = '';
    if (requiresOwnerApproval) {
      approvalBlockHtml =
        '<div class="card stack-sm" style="background:var(--warn-bg);border-color:var(--warn-ink);color:var(--warn-ink);">' +
          '<div class="row-wrap font-bold">' +
            window.UI.icon('alert', 18) +
            '<span>' + esc(t('cancelSale.needsApprovalTitle')) + '</span>' +
          '</div>' +
          '<p class="text-sm">' + esc(t('cancelSale.needsApprovalDesc', { minutes: windowMin })) + '</p>' +
          '<button type="button" class="btn btn--primary btn--block" id="cancel-request-approval-btn"' + (cancelDraft.waitingApproval ? ' disabled' : '') + '>' +
            esc(cancelDraft.waitingApproval ? t('cancelSale.waitingApprovalBtn') : t('cancelSale.requestApprovalBtn')) +
          '</button>' +
        '</div>';
    } else if (!canDirect && cancelDraft.approvedByOwner) {
      approvalBlockHtml =
        '<div>' + window.UI.statusBadge('ok', t('cancelSale.approvedBadge'), 'check') + '</div>';
    }

    var isOther = cancelDraft.reasonKey === 'outro';

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="card stack-xs">' +
          '<h1 style="font-size:22px;">' + esc(t('cancelSale.heading', { num: sale.number })) + '</h1>' +
          '<p class="text-sm text-muted">' + esc(t('cancelSale.subtitle')) + '</p>' +
          '<div class="row-between" style="padding-top:8px;border-top:1px solid var(--line);margin-top:4px;">' +
            '<span class="text-sm text-muted">' + esc(t('receipt.totalRow')) + '</span>' +
            '<span class="big-number" style="font-size:22px;">' + esc(store.formatMoney(sale.totalCents)) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="card stack-md">' +
          '<div class="stack-xs">' +
            '<span class="field__label">' + esc(t('cancelSale.reasonLabel')) + '</span>' +
            '<div class="chip-row">' + reasonChips + '</div>' +
          '</div>' +

          '<div class="field">' +
            '<label class="field__label" for="cancel-reason-note">' +
              esc(isOther ? t('cancelSale.noteLabel') : t('cancelSale.noteLabelOptional')) +
            '</label>' +
            '<input type="text" class="input" id="cancel-reason-note" ' +
              'placeholder="' + esc(isOther ? t('cancelSale.notePlaceholderOther') : t('cancelSale.notePlaceholderOptional')) + '" ' +
              'value="' + esc(cancelDraft.note) + '" autocomplete="off">' +
          '</div>' +

          (cancelDraft.errorMsg
            ? '<div class="field__error">' + window.UI.icon('alert', 15) + '<span>' + esc(cancelDraft.errorMsg) + '</span></div>'
            : '') +
        '</div>' +

        approvalBlockHtml +

        '<div class="stack-sm">' +
          '<button type="button" class="btn btn--danger btn--block" id="cancel-confirm-btn"' + (requiresOwnerApproval ? ' disabled' : '') + '>' +
            esc(t('cancelSale.confirmCancelBtn')) +
          '</button>' +
          '<button type="button" class="btn btn--secondary btn--block" id="cancel-back-btn">' +
            esc(t('cancelSale.backBtn')) +
          '</button>' +
        '</div>' +
      '</div>';

    var reasonBtns = container.querySelectorAll('[data-cancel-reason]');
    for (var r = 0; r < reasonBtns.length; r++) {
      reasonBtns[r].addEventListener('click', function () {
        cancelDraft.reasonKey = this.getAttribute('data-cancel-reason');
        cancelDraft.errorMsg = '';
        renderCancelSale(container, params);
        if (cancelDraft.reasonKey === 'outro') {
          var noteEl = document.getElementById('cancel-reason-note');
          if (noteEl) noteEl.focus();
        }
      });
    }

    var noteInput = document.getElementById('cancel-reason-note');
    if (noteInput) {
      noteInput.addEventListener('input', function () {
        cancelDraft.note = this.value;
        cancelDraft.errorMsg = '';
      });
    }

    var reqBtn = document.getElementById('cancel-request-approval-btn');
    if (reqBtn) {
      reqBtn.addEventListener('click', function () {
        if (cancelDraft.waitingApproval) return;
        cancelDraft.waitingApproval = true;
        renderCancelSale(container, params);
        cancelDraft.timerId = setTimeout(function () {
          cancelDraft.timerId = null;
          cancelDraft.waitingApproval = false;
          cancelDraft.approvedByOwner = true;
          window.UI.toast(t('cancelSale.approvedToast', { num: sale.number }), 'ok');
          var liveContainer = document.getElementById('screen-container');
          if (liveContainer && window.LojumeRouter.getCurrent().pattern === '/vendas/:id/cancelar') {
            renderCancelSale(liveContainer, params);
          }
        }, 2000);
      });
    }

    var confirmBtn = document.getElementById('cancel-confirm-btn');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', function () {
        if (!cancelDraft.reasonKey) {
          cancelDraft.errorMsg = t('cancelSale.reasonRequiredError');
          renderCancelSale(container, params);
          return;
        }
        var cleanNote = String(cancelDraft.note || '').trim();
        if (cancelDraft.reasonKey === 'outro' && !cleanNote) {
          cancelDraft.errorMsg = t('cancelSale.otherTextRequiredError');
          renderCancelSale(container, params);
          var ni = document.getElementById('cancel-reason-note');
          if (ni) ni.focus();
          return;
        }

        var baseLabel = t('cancelSale.reasons.' + cancelDraft.reasonKey);
        var fullReason = cancelDraft.reasonKey === 'outro'
          ? cleanNote
          : (cleanNote ? baseLabel + ' — ' + cleanNote : baseLabel);

        var done = store.cancelSale(sale.id, fullReason, cancelDraft.approvedByOwner);
        if (done) {
          cancelDraft.saleId = null;
          window.UI.toast(t('cancelSale.cancelledToast', { num: sale.number }), 'ok');
          window.LojumeRouter.navigate('#/vendas/' + encodeURIComponent(sale.id));
        }
      });
    }

    var backBtn = document.getElementById('cancel-back-btn');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/vendas/' + encodeURIComponent(sale.id));
      });
    }
  }

  /* S-23 Exchange / Return Screen (both #/vendas/:id/troca and #/troca) */
  function renderExchangeScreen(container, params) {
    if (params && params.id) {
      renderExchangeFromSale(container, params.id);
    } else {
      renderStandaloneExchange(container);
    }
  }

  function renderExchangeFromSale(container, saleId) {
    var store = window.LojumeStore;
    var sale = store.getSaleById(saleId);
    if (!sale || sale.syncStatus === 'cancelled') {
      window.LojumeRouter.navigate('#/vendas', true);
      return;
    }

    if (exchangeFromSaleDraft.saleId !== sale.id) {
      exchangeFromSaleDraft.saleId = sale.id;
      exchangeFromSaleDraft.qtysByIndex = {};
      /* Pre-select single-item sale for 1-tap convenience */
      if (sale.items.length === 1) {
        var maxSingle = Math.max(0, sale.items[0].qty - (sale.items[0].exchangedQty || 0));
        if (maxSingle > 0) {
          exchangeFromSaleDraft.qtysByIndex[0] = 1;
        }
      }
    }

    var esc = window.UI.esc;
    var t = window.t;

    var totalCreditCents = 0;
    var totalPiecesReturning = 0;
    var rowsHtml = '';

    for (var i = 0; i < sale.items.length; i++) {
      var it = sale.items[i];
      var maxQty = Math.max(0, it.qty - (it.exchangedQty || 0));
      var selQty = Math.min(maxQty, exchangeFromSaleDraft.qtysByIndex[i] || 0);
      var unitCredit = store.getSaleItemUnitPaidCents(sale, i);
      var lineCred = selQty * unitCredit;

      totalCreditCents += lineCred;
      totalPiecesReturning += selQty;

      var controlHtml;
      if (maxQty <= 0) {
        controlHtml = window.UI.statusBadge('neutral', '0', 'check');
      } else if (maxQty === 1) {
        controlHtml =
          '<button type="button" class="chip' + (selQty === 1 ? ' is-selected' : ' chip--outline') + '" data-ex-toggle="' + i + '">' +
            (selQty === 1 ? window.UI.icon('check', 16) : '') +
            '<span>' + esc(t('exchange.returnCheckboxLabel')) + '</span>' +
          '</button>';
      } else {
        controlHtml =
          '<div class="qty-stepper">' +
            '<button type="button" class="qty-stepper__btn" data-ex-dec="' + i + '" aria-label="' + esc(t('pos.decreaseQty')) + '">−</button>' +
            '<span class="qty-stepper__val">' + selQty + '</span>' +
            '<button type="button" class="qty-stepper__btn" data-ex-inc="' + i + '" data-ex-max="' + maxQty + '" aria-label="' + esc(t('pos.increaseQty')) + '">+</button>' +
          '</div>';
      }

      rowsHtml +=
        '<div class="cart-line"' + (selQty > 0 ? ' style="border-color:var(--primary);background:var(--soft);"' : '') + '>' +
          '<div class="row-between" style="flex-wrap:wrap;">' +
            window.ProductArt.thumb(it.productSlug || it.productName, it.color, 'product-thumb--sm') +
            '<div class="stack-xs" style="min-width:0;flex:1;margin-left:10px;">' +
              '<span class="font-bold">' + esc(it.productName + ' · ' + it.color + ' · ' + it.size) + '</span>' +
              '<span class="text-xs text-muted">' +
                esc(t('exchange.unitValueMeta', { price: store.formatMoney(unitCredit) })) +
              '</span>' +
            '</div>' +
            controlHtml +
          '</div>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="page-content page-content--has-sticky-cta stack-md">' +
        '<div class="card stack-xs">' +
          '<h1 style="font-size:21px;">' + esc(t('exchange.fromSaleHeading', { num: sale.number })) + '</h1>' +
          '<p class="text-sm text-muted">' + esc(t('exchange.fromSaleDesc')) + '</p>' +
        '</div>' +

        '<div class="stack-sm">' + rowsHtml + '</div>' +

        '<div class="card card--highlight row-between">' +
          '<div class="stack-xs">' +
            '<span class="text-sm font-bold">' + esc(t('exchange.creditSummaryLabel')) + '</span>' +
            '<span class="text-xs text-muted">' +
              esc(t('exchange.piecesReturningCount', { pieces: window.UI.formatPiecesLabel(totalPiecesReturning) })) +
            '</span>' +
          '</div>' +
          '<span class="big-number" style="color:var(--primary-ink);">' + esc(store.formatMoney(totalCreditCents)) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="sticky-cta-bar">' +
        '<div class="sticky-cta-bar__inner">' +
          '<button type="button" class="btn btn--primary btn--block" id="ex-apply-pos-btn"' + (totalPiecesReturning === 0 ? ' disabled' : '') + '>' +
            esc(totalPiecesReturning > 0
              ? t('exchange.applyToPosBtn', { amount: store.formatMoney(totalCreditCents) })
              : t('exchange.noReturnedSelected')) +
          '</button>' +
        '</div>' +
      '</div>';

    var toggleBtns = container.querySelectorAll('[data-ex-toggle]');
    for (var tb = 0; tb < toggleBtns.length; tb++) {
      toggleBtns[tb].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-ex-toggle'), 10);
        exchangeFromSaleDraft.qtysByIndex[idx] = exchangeFromSaleDraft.qtysByIndex[idx] ? 0 : 1;
        renderExchangeFromSale(container, saleId);
      });
    }

    var decBtns = container.querySelectorAll('[data-ex-dec]');
    for (var db = 0; db < decBtns.length; db++) {
      decBtns[db].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-ex-dec'), 10);
        var cur = exchangeFromSaleDraft.qtysByIndex[idx] || 0;
        exchangeFromSaleDraft.qtysByIndex[idx] = Math.max(0, cur - 1);
        renderExchangeFromSale(container, saleId);
      });
    }

    var incBtns = container.querySelectorAll('[data-ex-inc]');
    for (var ib = 0; ib < incBtns.length; ib++) {
      incBtns[ib].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-ex-inc'), 10);
        var mx = parseInt(this.getAttribute('data-ex-max'), 10);
        var cur = exchangeFromSaleDraft.qtysByIndex[idx] || 0;
        exchangeFromSaleDraft.qtysByIndex[idx] = Math.min(mx, cur + 1);
        renderExchangeFromSale(container, saleId);
      });
    }

    var applyBtn = document.getElementById('ex-apply-pos-btn');
    if (applyBtn) {
      applyBtn.addEventListener('click', function () {
        var returnedItems = [];
        for (var k = 0; k < sale.items.length; k++) {
          var qty = exchangeFromSaleDraft.qtysByIndex[k] || 0;
          if (qty > 0) {
            var item = sale.items[k];
            returnedItems.push({
              productSlug: item.productSlug,
              productName: item.productName,
              color: item.color,
              size: item.size,
              qty: qty,
              unitCreditCents: store.getSaleItemUnitPaidCents(sale, k)
            });
          }
        }
        if (store.startExchange({
          originSaleId: sale.id,
          originSaleNumber: sale.number,
          returnedItems: returnedItems
        })) {
          exchangeFromSaleDraft.saleId = null;
          window.UI.toast(t('exchange.creditAppliedToast', { amount: store.formatMoney(totalCreditCents) }), 'ok');
          window.LojumeRouter.navigate('#/vender');
        }
      });
    }
  }

  function renderStandaloneExchange(container) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;

    var matched = store.searchProducts(standaloneExchangeDraft.query);
    var activeProd = standaloneExchangeDraft.activeSlug
      ? store.getProductBySlug(standaloneExchangeDraft.activeSlug)
      : (matched[0] || null);

    if (activeProd) {
      standaloneExchangeDraft.activeSlug = activeProd.slug;
      if (!standaloneExchangeDraft.activeColor || activeProd.colors.indexOf(standaloneExchangeDraft.activeColor) === -1) {
        standaloneExchangeDraft.activeColor = activeProd.colors[0];
      }
      if (!standaloneExchangeDraft.activeSize || activeProd.sizes.indexOf(standaloneExchangeDraft.activeSize) === -1) {
        standaloneExchangeDraft.activeSize = activeProd.sizes[0];
      }
    }

    var productChips = '';
    for (var i = 0; i < matched.length; i++) {
      var p = matched[i];
      productChips +=
        '<button type="button" class="chip' + (activeProd && activeProd.slug === p.slug ? ' is-selected' : ' chip--outline') + '" data-stex-prod="' + esc(p.slug) + '">' +
          esc(p.name) +
        '</button>';
    }

    var pickerHtml = '';
    if (activeProd) {
      var cChips = '';
      for (var c = 0; c < activeProd.colors.length; c++) {
        var col = activeProd.colors[c];
        cChips +=
          '<button type="button" class="chip' + (col === standaloneExchangeDraft.activeColor ? ' is-selected' : '') + '" data-stex-color="' + esc(col) + '">' +
            esc(col) +
          '</button>';
      }
      var sChips = '';
      for (var s = 0; s < activeProd.sizes.length; s++) {
        var sz = activeProd.sizes[s];
        sChips +=
          '<button type="button" class="chip' + (sz === standaloneExchangeDraft.activeSize ? ' is-selected' : '') + '" data-stex-size="' + esc(sz) + '">' +
            esc(sz) +
          '</button>';
      }
      pickerHtml =
        '<div class="card stack-md">' +
          '<div class="row-between">' +
            '<span class="row-wrap" style="flex-wrap:nowrap;gap:10px;align-items:center;">' + window.ProductArt.thumb(activeProd.slug, standaloneExchangeDraft.activeColor || activeProd.colors[0], 'product-thumb--lg') +
            '<span class="font-bold" style="font-size:17px;">' + esc(activeProd.name) + '</span></span>' +
            '<span class="font-bold" style="color:var(--primary-ink);">' + esc(store.formatMoney(activeProd.priceCents)) + '</span>' +
          '</div>' +
          '<div class="stack-xs">' +
            '<span class="field__label">' + esc(t('exchange.pickColorLabel')) + '</span>' +
            '<div class="chip-row">' + cChips + '</div>' +
          '</div>' +
          '<div class="stack-xs">' +
            '<span class="field__label">' + esc(t('exchange.pickSizeLabel')) + '</span>' +
            '<div class="chip-row">' + sChips + '</div>' +
          '</div>' +
          '<button type="button" class="btn btn--soft btn--block" id="stex-add-piece-btn">' +
            window.UI.icon('plus', 18) +
            '<span>' + esc(t('exchange.addReturnPieceBtn')) + ' (' + esc(store.formatMoney(activeProd.priceCents)) + ')</span>' +
          '</button>' +
        '</div>';
    }

    var totalCredit = 0;
    var totalPieces = 0;
    var listHtml = '';
    for (var r = 0; r < standaloneExchangeDraft.returnedItems.length; r++) {
      var ri = standaloneExchangeDraft.returnedItems[r];
      totalPieces += ri.qty;
      totalCredit += ri.qty * ri.unitCreditCents;
      listHtml +=
        '<div class="list-item">' +
          window.ProductArt.thumb(ri.productSlug || ri.productName, ri.color, 'product-thumb--sm') +
          '<div class="stack-xs" style="flex:1;margin-left:10px;">' +
            '<span class="font-bold">' + esc(ri.productName + ' · ' + ri.color + ' · ' + ri.size) + '</span>' +
            '<span class="text-xs text-muted">' + esc(t('pos.unitTimesQty', { qty: ri.qty, price: store.formatMoney(ri.unitCreditCents) })) + '</span>' +
          '</div>' +
          '<div class="row-wrap">' +
            '<span class="font-bold">' + esc(store.formatMoney(ri.qty * ri.unitCreditCents)) + '</span>' +
            '<button type="button" class="icon-btn" data-stex-remove="' + r + '" aria-label="' + esc(t('pos.removeItem')) + '">' +
              window.UI.icon('trash', 18) +
            '</button>' +
          '</div>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="page-content page-content--has-sticky-cta stack-md">' +
        '<div class="card stack-xs">' +
          '<h1 style="font-size:21px;">' + esc(t('exchange.standaloneHeading')) + '</h1>' +
          '<p class="text-sm text-muted">' + esc(t('exchange.standaloneDesc')) + '</p>' +
        '</div>' +

        '<div class="search-box">' +
          '<div class="search-box__field">' +
            '<span class="search-box__icon">' + window.UI.icon('search', 18) + '</span>' +
            '<input type="search" class="input search-box__input" id="stex-search" ' +
              'placeholder="' + esc(t('exchange.searchReturnPlaceholder')) + '" value="' + esc(standaloneExchangeDraft.query) + '" autocomplete="off">' +
          '</div>' +
        '</div>' +

        '<div class="chip-row">' + productChips + '</div>' +

        pickerHtml +

        (standaloneExchangeDraft.returnedItems.length > 0
          ? '<div class="stack-xs">' +
              '<h2 class="section-title">' + esc(t('exchange.returnedListHeading')) + '</h2>' +
              '<div class="list-card">' + listHtml + '</div>' +
            '</div>'
          : '') +

        '<div class="card card--highlight row-between">' +
          '<span class="font-bold">' + esc(t('exchange.creditSummaryLabel')) + '</span>' +
          '<span class="big-number" style="color:var(--primary-ink);">' + esc(store.formatMoney(totalCredit)) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="sticky-cta-bar">' +
        '<div class="sticky-cta-bar__inner">' +
          '<button type="button" class="btn btn--primary btn--block" id="stex-apply-btn"' + (totalPieces === 0 ? ' disabled' : '') + '>' +
            esc(totalPieces > 0
              ? t('exchange.applyToPosBtn', { amount: store.formatMoney(totalCredit) })
              : t('exchange.noReturnedSelected')) +
          '</button>' +
        '</div>' +
      '</div>';

    var searchEl = document.getElementById('stex-search');
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        var pos = this.selectionStart;
        standaloneExchangeDraft.query = this.value;
        renderStandaloneExchange(container);
        var next = document.getElementById('stex-search');
        if (next) {
          next.focus();
          try { next.setSelectionRange(pos, pos); } catch (e) {}
        }
      });
    }

    var prodBtns = container.querySelectorAll('[data-stex-prod]');
    for (var pb = 0; pb < prodBtns.length; pb++) {
      prodBtns[pb].addEventListener('click', function () {
        standaloneExchangeDraft.activeSlug = this.getAttribute('data-stex-prod');
        renderStandaloneExchange(container);
      });
    }

    var colBtns = container.querySelectorAll('[data-stex-color]');
    for (var cb = 0; cb < colBtns.length; cb++) {
      colBtns[cb].addEventListener('click', function () {
        standaloneExchangeDraft.activeColor = this.getAttribute('data-stex-color');
        renderStandaloneExchange(container);
      });
    }

    var szBtns = container.querySelectorAll('[data-stex-size]');
    for (var sb = 0; sb < szBtns.length; sb++) {
      szBtns[sb].addEventListener('click', function () {
        standaloneExchangeDraft.activeSize = this.getAttribute('data-stex-size');
        renderStandaloneExchange(container);
      });
    }

    var addPieceBtn = document.getElementById('stex-add-piece-btn');
    if (addPieceBtn && activeProd) {
      addPieceBtn.addEventListener('click', function () {
        var col = standaloneExchangeDraft.activeColor;
        var sz = standaloneExchangeDraft.activeSize;
        var found = false;
        for (var k = 0; k < standaloneExchangeDraft.returnedItems.length; k++) {
          var ex = standaloneExchangeDraft.returnedItems[k];
          if (ex.productSlug === activeProd.slug && ex.color === col && ex.size === sz) {
            ex.qty += 1;
            found = true;
            break;
          }
        }
        if (!found) {
          standaloneExchangeDraft.returnedItems.push({
            productSlug: activeProd.slug,
            productName: activeProd.name,
            color: col,
            size: sz,
            qty: 1,
            unitCreditCents: activeProd.priceCents
          });
        }
        renderStandaloneExchange(container);
      });
    }

    var remBtns = container.querySelectorAll('[data-stex-remove]');
    for (var rm = 0; rm < remBtns.length; rm++) {
      remBtns[rm].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-stex-remove'), 10);
        standaloneExchangeDraft.returnedItems.splice(idx, 1);
        renderStandaloneExchange(container);
      });
    }

    var applyBtn = document.getElementById('stex-apply-btn');
    if (applyBtn) {
      applyBtn.addEventListener('click', function () {
        if (store.startExchange({
          originSaleId: null,
          originSaleNumber: null,
          returnedItems: standaloneExchangeDraft.returnedItems
        })) {
          standaloneExchangeDraft.returnedItems = [];
          window.UI.toast(t('exchange.creditAppliedToast', { amount: store.formatMoney(totalCredit) }), 'ok');
          window.LojumeRouter.navigate('#/vender');
        }
      });
    }
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderSalesList = renderSalesList;
  window.LojumeScreens.renderSaleDetail = renderSaleDetail;
  window.LojumeScreens.renderCancelSale = renderCancelSale;
  window.LojumeScreens.renderExchangeScreen = renderExchangeScreen;
})();
