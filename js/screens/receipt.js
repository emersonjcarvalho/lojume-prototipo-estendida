/* S-16 Sale Completed (#/venda-concluida/:id) and S-17 Thermal Receipt Preview (#/recibo/:id) */
(function () {
  'use strict';

  function countSalePieces(sale) {
    var total = 0;
    for (var i = 0; i < sale.items.length; i++) {
      total += sale.items[i].qty;
    }
    return total;
  }

  function formatPaymentsSummary(sale) {
    var store = window.LojumeStore;
    var t = window.t;
    if (!sale.payments || sale.payments.length === 0) {
      return t('completed.noExtraPayment');
    }
    var parts = [];
    for (var i = 0; i < sale.payments.length; i++) {
      var p = sale.payments[i];
      parts.push(t('payment.methods.' + p.method) + ' ' + store.formatMoney(p.amountCents));
    }
    return parts.join(' · ');
  }

  /* S-16 Sale Completed */
  function renderSaleCompleted(container, params) {
    var store = window.LojumeStore;
    var sale = store.getSaleById(params.id);
    if (!sale) {
      window.LojumeRouter.navigate('#/vendas', true);
      return;
    }

    var esc = window.UI.esc;
    var t = window.t;
    var piecesText = window.UI.formatPiecesLabel(countSalePieces(sale));
    var channelLabel = t('pos.channels.' + sale.channel);
    var customerLabel = sale.customer ? sale.customer.name : t('pos.customerConsumer');
    var isPending = sale.syncStatus === 'pending';
    var isExchange = Boolean(sale.isExchange);
    var exchangeCredit = (sale.exchangeInfo && sale.exchangeInfo.creditCents) || 0;
    var exchangeRefund = (sale.exchangeInfo && sale.exchangeInfo.refundCents) || 0;

    var heroHeaderHtml;
    if (isPending) {
      heroHeaderHtml =
        '<div class="stack-sm" style="text-align:center;align-items:center;">' +
          '<div class="empty-state__icon" style="width:64px;height:64px;background:var(--warn-bg);color:var(--warn-ink);">' +
            window.UI.icon('clock', 32) +
          '</div>' +
          window.UI.statusBadge('warn', t('sales.statusPending'), 'clock') +
          '<h1 style="font-size:24px;">' + esc(t('completed.offlineSavedHeading', { num: sale.number })) + '</h1>' +
          '<p class="text-sm text-muted">' + esc(t('completed.offlineSavedSub')) + '</p>' +
        '</div>';
    } else {
      var headingKey = isExchange ? 'completed.exchangeRegisteredHeading' : 'completed.registeredHeading';
      heroHeaderHtml =
        '<div class="stack-sm" style="text-align:center;align-items:center;">' +
          '<div class="empty-state__icon" style="width:64px;height:64px;background:var(--ok-bg);color:var(--ok-ink);">' +
            window.UI.icon('checkCircle', 34) +
          '</div>' +
          '<div class="row-wrap" style="justify-content:center;">' +
            window.UI.statusBadge('ok', t('sales.statusCompleted'), 'check') +
            (isExchange ? window.UI.statusBadge('info', t('sales.statusExchange'), 'exchange') : '') +
          '</div>' +
          '<h1 style="font-size:26px;">' + esc(t(headingKey, { num: sale.number })) + '</h1>' +
          '<p class="text-sm text-muted">' +
            esc(t('completed.onlineSub', { pieces: piecesText, seller: sale.seller, channel: channelLabel })) +
          '</p>' +
        '</div>';
    }

    var changeBlockHtml = '';
    if (exchangeRefund > 0) {
      changeBlockHtml =
        '<div class="card row-between" style="background:var(--ok-bg);border-color:var(--ok-ink);color:var(--ok-ink);">' +
          '<span class="font-bold">' + esc(t('completed.exchangeRefundHighlight')) + '</span>' +
          '<span class="big-number">' + esc(store.formatMoney(exchangeRefund)) + '</span>' +
        '</div>';
    } else if (sale.changeCents > 0) {
      changeBlockHtml =
        '<div class="card row-between" style="background:var(--ok-bg);border-color:var(--ok-ink);color:var(--ok-ink);">' +
          '<span class="font-bold">' + esc(t('completed.changeHighlight')) + '</span>' +
          '<span class="big-number">' + esc(store.formatMoney(sale.changeCents)) + '</span>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="page-content stack-lg" style="padding-top:24px;">' +
        heroHeaderHtml +

        '<div class="card stack-sm">' +
          (exchangeCredit > 0
            ? '<div class="row-between text-sm">' +
                '<span class="text-muted">' + esc(t('completed.exchangeCreditRow')) + '</span>' +
                '<span class="font-bold" style="color:var(--primary-ink);">−' + esc(store.formatMoney(exchangeCredit)) + '</span>' +
              '</div>'
            : '') +
          '<div class="row-between">' +
            '<span class="text-muted font-bold">' + esc(isExchange ? t('completed.exchangePaidLabel') : t('completed.totalPaidLabel')) + '</span>' +
            '<span class="big-number big-number--xl">' + esc(store.formatMoney(sale.totalCents)) + '</span>' +
          '</div>' +
          '<div class="row-between text-sm" style="padding-top:8px;border-top:1px solid var(--line);">' +
            '<span class="text-muted">' + esc(t('completed.paymentsRow')) + '</span>' +
            '<span class="font-bold">' + esc(formatPaymentsSummary(sale)) + '</span>' +
          '</div>' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('completed.customerRow')) + '</span>' +
            '<span class="font-bold">' + esc(customerLabel) + '</span>' +
          '</div>' +
        '</div>' +

        changeBlockHtml +

        '<div class="stack-sm">' +
          '<button type="button" class="btn btn--primary btn--block" id="completed-print-btn">' +
            window.UI.icon('printer', 20) +
            '<span>' + esc(t('completed.printReceiptBtn')) + '</span>' +
          '</button>' +
          '<button type="button" class="btn btn--soft btn--block" id="completed-whatsapp-btn">' +
            window.UI.icon('chat', 20) +
            '<span>' + esc(t('completed.sendWhatsappBtn')) + '</span>' +
          '</button>' +
          '<button type="button" class="btn btn--secondary btn--block" id="completed-new-sale-btn">' +
            window.UI.icon('plus', 20) +
            '<span>' + esc(t('completed.newSaleBtn')) + '</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    var printBtn = document.getElementById('completed-print-btn');
    var waBtn = document.getElementById('completed-whatsapp-btn');
    var newSaleBtn = document.getElementById('completed-new-sale-btn');

    if (printBtn) {
      printBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/recibo/' + encodeURIComponent(sale.id));
      });
    }
    if (waBtn) {
      waBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/recibo/' + encodeURIComponent(sale.id) + '?share=1');
      });
    }
    if (newSaleBtn) {
      newSaleBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/vender');
      });
    }
  }

  /* Simulated Bluetooth thermal print modal (1.5s "Imprimindo…" -> "Pronto") */
  function openPrintSimulationModal(printerName, doneOptions) {
    var esc = window.UI.esc;
    var t = window.t;
    var opts = doneOptions || {};
    var timerId = null;
    var pName = printerName || 'Bluetooth';

    var htmlPrinting =
      '<div class="stack-md" style="text-align:center;align-items:center;padding:8px 0;">' +
        '<div class="empty-state__icon">' + window.UI.icon('printer', 26) + '</div>' +
        '<h3 style="font-size:22px;">' + esc(opts.printingTitle || t('receipt.printingTitle')) + '</h3>' +
        '<p class="text-sm text-muted">' + esc(opts.printingDesc || t('receipt.printingDesc', { printer: pName })) + '</p>' +
      '</div>';

    window.UI.openModal(htmlPrinting, {
      variant: 'dialog',
      dismissOnBackdrop: false,
      onClose: function () {
        if (timerId) {
          clearTimeout(timerId);
          timerId = null;
        }
      }
    });

    timerId = setTimeout(function () {
      timerId = null;
      var primaryDoneBtn = opts.hideNewSale
        ? ''
        : '<button type="button" class="btn btn--primary btn--block" id="print-done-new-sale">' +
            esc(t('receipt.newSaleBtn')) +
          '</button>';

      var htmlDone =
        '<div class="stack-md" style="text-align:center;align-items:center;padding:8px 0;">' +
          '<div class="empty-state__icon" style="background:var(--ok-bg);color:var(--ok-ink);">' +
            window.UI.icon('checkCircle', 28) +
          '</div>' +
          '<h3 style="font-size:22px;">' + esc(t('receipt.printDoneTitle')) + '</h3>' +
          '<p class="text-sm text-muted">' + esc(opts.doneDesc || t('receipt.printDoneDesc')) + '</p>' +
          '<div class="stack-sm" style="width:100%;">' +
            primaryDoneBtn +
            '<button type="button" class="btn ' + (opts.hideNewSale ? 'btn--primary' : 'btn--secondary') + ' btn--block" id="print-done-close">' +
              esc(t('nav.close')) +
            '</button>' +
          '</div>' +
        '</div>';

      window.UI.openModal(htmlDone, { variant: 'dialog' });
      var newSaleEl = document.getElementById('print-done-new-sale');
      var closeEl = document.getElementById('print-done-close');
      if (newSaleEl) {
        newSaleEl.addEventListener('click', function () {
          window.UI.closeModal();
          window.LojumeRouter.navigate('#/vender');
        });
      }
      if (closeEl) {
        closeEl.addEventListener('click', window.UI.closeModal);
      }
    }, 1500);
  }

  /* Fake Share Sheet with WhatsApp option -> toast "Recibo enviado para Ana Souza" */
  function openSharePdfSheet(sale) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    var defaultRecipient = (sale && sale.customer) ? sale.customer.name : 'Ana Souza';
    var recipientChoices = [];
    if (sale && sale.customer) {
      recipientChoices.push(sale.customer.name);
    }
    for (var i = 0; i < state.customers.length; i++) {
      var nm = state.customers[i].name;
      if (recipientChoices.indexOf(nm) === -1) {
        recipientChoices.push(nm);
      }
    }
    if (recipientChoices.length === 0) {
      recipientChoices.push('Ana Souza');
    }

    var optionsHtml = '';
    for (var r = 0; r < recipientChoices.length; r++) {
      var nameOpt = recipientChoices[r];
      optionsHtml +=
        '<option value="' + esc(nameOpt) + '"' + (nameOpt === defaultRecipient ? ' selected' : '') + '>' +
          esc(nameOpt) +
        '</option>';
    }

    var cleanNum = sale ? sale.number.replace('#', '') : 'Caixa';
    var html =
      '<div class="row-between">' +
        '<h3 style="font-size:20px;">' + esc(t('receipt.shareSheetTitle')) + '</h3>' +
        '<button type="button" class="icon-btn" id="share-sheet-close" aria-label="' + esc(t('nav.close')) + '">' + window.UI.icon('close', 20) + '</button>' +
      '</div>' +
      '<div class="card card--surface row-wrap" style="gap:10px;">' +
        '<span style="color:var(--primary);display:flex;">' + window.UI.icon('receipt', 22) + '</span>' +
        '<span class="font-bold text-sm">' + esc(t('receipt.shareFileName', { num: cleanNum })) + '</span>' +
      '</div>' +
      '<div class="field">' +
        '<label class="field__label" for="share-recipient-select">' + esc(t('receipt.shareRecipientLabel')) + '</label>' +
        '<select class="input" id="share-recipient-select">' + optionsHtml + '</select>' +
      '</div>' +
      '<div class="stack-sm">' +
        '<button type="button" class="btn btn--primary btn--block" id="share-whatsapp-send">' +
          window.UI.icon('chat', 20) +
          '<span>' + esc(t('receipt.shareWhatsappBtn')) + '</span>' +
        '</button>' +
        '<button type="button" class="btn btn--secondary btn--block" id="share-copy-btn">' +
          window.UI.icon('share', 18) +
          '<span>' + esc(t('receipt.shareCopyBtn')) + '</span>' +
        '</button>' +
      '</div>';

    window.UI.openModal(html, { variant: 'sheet' });

    var closeBtn = document.getElementById('share-sheet-close');
    var sendWaBtn = document.getElementById('share-whatsapp-send');
    var copyBtn = document.getElementById('share-copy-btn');

    if (closeBtn) closeBtn.addEventListener('click', window.UI.closeModal);

    if (sendWaBtn) {
      sendWaBtn.addEventListener('click', function () {
        var selEl = document.getElementById('share-recipient-select');
        var recipient = selEl ? selEl.value : defaultRecipient;
        window.UI.closeModal();
        window.UI.toast(t('receipt.whatsappSentToast', { name: recipient }), 'ok');
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        window.UI.closeModal();
        window.UI.toast(t('receipt.shareCopiedToast'), 'ok');
      });
    }
  }

  /* S-17 Receipt Preview (Standard Sale, 2ª Via, Exchange TROCA, and Cancellation) */
  function renderReceiptPreview(container, params, query) {
    var store = window.LojumeStore;
    var state = store.getState();
    var sale = store.getSaleById(params.id);
    if (!sale) {
      window.LojumeRouter.navigate('#/vendas', true);
      return;
    }

    var esc = window.UI.esc;
    var t = window.t;
    var storeInfo = store.getStoreInfo();
    var isDuplicate = Boolean(query && query.via === '2');
    var isCancelledReceipt = sale.syncStatus === 'cancelled' || Boolean(query && query.tipo === 'cancelamento');
    var isExchangeReceipt = Boolean(sale.isExchange) && !isCancelledReceipt;
    var widthMm = state.receiptWidthMm === 58 ? 58 : 80;
    var totalPieces = countSalePieces(sale);
    var customerName = sale.customer ? sale.customer.name : t('pos.customerConsumer');
    var channelLabel = t('pos.channels.' + sale.channel);
    var pairedPrinter = store.getPairedPrinter();

    var headerTitleText = t('receipt.headerTitle');
    if (isCancelledReceipt) {
      headerTitleText = t('receipt.headerCancelTitle');
    } else if (isExchangeReceipt) {
      headerTitleText = t('receipt.headerExchangeTitle');
    }

    var returnedExchangeBlock = '';
    if (isExchangeReceipt && sale.exchangeInfo && Array.isArray(sale.exchangeInfo.returnedItems)) {
      var retHtml = '';
      for (var r = 0; r < sale.exchangeInfo.returnedItems.length; r++) {
        var rit = sale.exchangeInfo.returnedItems[r];
        retHtml +=
          '<div style="margin-bottom:6px;">' +
            '<div class="font-bold">' + esc(rit.productName) + '</div>' +
            '<div class="receipt-row">' +
              '<span>' + esc(t('receipt.itemSubline', { color: rit.color, size: rit.size, qty: rit.qty, unit: store.formatMoney(rit.unitCreditCents) })) + '</span>' +
              '<span>-' + esc(store.formatMoney(rit.lineCreditCents)) + '</span>' +
            '</div>' +
          '</div>';
      }
      returnedExchangeBlock =
        '<div class="font-bold" style="margin-bottom:4px;">' + esc(t('receipt.returnedItemsSection')) + '</div>' +
        retHtml +
        '<hr class="receipt-divider">';
    }

    var itemBlocks = '';
    for (var i = 0; i < sale.items.length; i++) {
      var it = sale.items[i];
      var lineGross = it.qty * it.unitPriceCents;
      var lineDisc = it.discountCents || 0;
      var lineNet = lineGross - lineDisc;

      itemBlocks +=
        '<div style="margin-bottom:6px;">' +
          '<div class="font-bold">' + esc(it.productName) + '</div>' +
          '<div class="receipt-row">' +
            '<span>' + esc(t('receipt.itemSubline', { color: it.color, size: it.size, qty: it.qty, unit: store.formatMoney(it.unitPriceCents) })) + '</span>' +
            '<span>' + esc(store.formatMoney(lineNet)) + '</span>' +
          '</div>' +
          (lineDisc > 0
            ? '<div class="text-xs">' + esc(t('receipt.itemDiscountLine', { amount: store.formatMoney(lineDisc) })) + '</div>'
            : '') +
        '</div>';
    }

    var itemsHeadingText = t('receipt.itemsSection');
    if (isCancelledReceipt) {
      itemsHeadingText = t('receipt.returnedSectionCancel');
    } else if (isExchangeReceipt) {
      itemsHeadingText = t('receipt.newItemsSection');
    }

    var allDiscountCents = (sale.itemDiscountsCents || 0) + (sale.orderDiscountCents || 0);
    if (!sale.isExchange && allDiscountCents === 0 && sale.subtotalCents > sale.totalCents) {
      allDiscountCents = sale.subtotalCents - sale.totalCents;
    }

    var exchangeCreditCents = (sale.exchangeInfo && sale.exchangeInfo.creditCents) || 0;
    var exchangeRefundCents = (sale.exchangeInfo && sale.exchangeInfo.refundCents) || 0;

    var paymentRows = '';
    if (sale.payments.length === 0 && isExchangeReceipt) {
      paymentRows = '<div>' + esc(t('receipt.noExtraPaymentLine')) + '</div>';
    } else {
      for (var p = 0; p < sale.payments.length; p++) {
        var pay = sale.payments[p];
        paymentRows +=
          '<div class="receipt-row">' +
            '<span>' + esc(t('payment.methods.' + pay.method)) + '</span>' +
            '<span>' + esc(store.formatMoney(pay.amountCents)) + '</span>' +
          '</div>';
      }
    }

    var backOrNewBtn = (isDuplicate || isCancelledReceipt)
      ? '<button type="button" class="btn btn--secondary btn--block" id="receipt-back-sale-btn">' +
          esc(t('receipt.backToSaleBtn')) +
        '</button>'
      : '<button type="button" class="btn btn--secondary btn--block" id="receipt-new-sale-btn">' +
          esc(t('receipt.newSaleBtn')) +
        '</button>';

    var noPrinterBannerHtml = '';
    var printOrConnectBtnHtml;
    if (pairedPrinter) {
      noPrinterBannerHtml =
        '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
          '<span class="field__label">' + esc(t('receipt.widthLabel')) + '</span>' +
          '<div class="row-wrap">' +
            window.UI.statusBadge('ok', t('receipt.pairedPrinterTag', { name: pairedPrinter.name }), 'printer') +
            '<button type="button" class="chip' + (widthMm === 58 ? ' is-selected' : '') + '" data-receipt-mm="58">' + esc(t('receipt.width58')) + '</button>' +
            '<button type="button" class="chip' + (widthMm === 80 ? ' is-selected' : '') + '" data-receipt-mm="80">' + esc(t('receipt.width80')) + '</button>' +
          '</div>' +
        '</div>';

      printOrConnectBtnHtml =
        '<button type="button" class="btn btn--primary" style="flex:1;" id="receipt-print-btn">' +
          window.UI.icon('printer', 18) +
          '<span>' + esc(t('receipt.printBtn')) + '</span>' +
        '</button>';
    } else {
      noPrinterBannerHtml =
        '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
          '<span class="field__label">' + esc(t('receipt.widthLabel')) + '</span>' +
          '<div class="chip-row">' +
            '<button type="button" class="chip' + (widthMm === 58 ? ' is-selected' : '') + '" data-receipt-mm="58">' + esc(t('receipt.width58')) + '</button>' +
            '<button type="button" class="chip' + (widthMm === 80 ? ' is-selected' : '') + '" data-receipt-mm="80">' + esc(t('receipt.width80')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="card stack-xs" style="background:var(--warn-bg);border-color:var(--warn-ink);color:var(--warn-ink);">' +
          '<div class="row-wrap font-bold">' +
            window.UI.icon('alert', 18) +
            '<span>' + esc(t('receipt.noPrinterTitle')) + '</span>' +
          '</div>' +
          '<p class="text-sm">' + esc(t('receipt.noPrinterDesc')) + '</p>' +
        '</div>';

      printOrConnectBtnHtml =
        '<button type="button" class="btn btn--primary" style="flex:1;" id="receipt-connect-printer-btn">' +
          window.UI.icon('bluetooth', 18) +
          '<span>' + esc(t('receipt.connectPrinterBtn')) + '</span>' +
        '</button>';
    }

    container.innerHTML =
      '<div class="page-content stack-md">' +
        noPrinterBannerHtml +

        '<div class="receipt-stage">' +
          '<article class="receipt-paper receipt-paper--' + widthMm + '" aria-label="' + esc(t('receipt.title')) + '">' +
            '<div class="receipt-center">' +
              '<div class="font-bold" style="font-size:15px;">' + esc(storeInfo.name.toUpperCase()) + '</div>' +
              '<div>' + esc(storeInfo.address) + '</div>' +
              '<div>' + esc(storeInfo.phone + ' · ' + storeInfo.instagram) + '</div>' +
            '</div>' +

            '<hr class="receipt-divider">' +

            '<div class="receipt-center font-bold">' +
              '<div>' + esc(headerTitleText) + '</div>' +
              '<div>' + esc(t('receipt.nonFiscalNotice')) + '</div>' +
              (isExchangeReceipt ? '<div style="margin-top:4px;">' + esc(t('receipt.exchangeBanner')) + '</div>' : '') +
              (isCancelledReceipt ? '<div style="margin-top:4px;">' + esc(t('receipt.cancelledBanner')) + '</div>' : '') +
              (isDuplicate ? '<div style="margin-top:4px;">' + esc(t('receipt.duplicateCopyBanner')) + '</div>' : '') +
            '</div>' +

            '<hr class="receipt-divider">' +

            '<div>' + esc(t('receipt.saleNumLine', { num: sale.number })) + '</div>' +
            (isExchangeReceipt && sale.exchangeInfo && sale.exchangeInfo.originSaleNumber
              ? '<div>' + esc(t('receipt.exchangeOriginLine', { num: sale.exchangeInfo.originSaleNumber })) + '</div>'
              : '') +
            '<div>' + esc(t('receipt.dateLine', { date: sale.dateStr + ' ' + sale.timeStr })) + '</div>' +
            '<div>' + esc(t('receipt.sellerLine', { seller: sale.seller })) + '</div>' +
            '<div>' + esc(t('receipt.customerLine', { customer: customerName })) + '</div>' +
            '<div>' + esc(t('receipt.channelLine', { channel: channelLabel })) + '</div>' +
            (isCancelledReceipt && sale.cancelInfo
              ? '<div>' + esc(t('receipt.cancelByLine', { by: sale.cancelInfo.cancelledBy, time: sale.cancelInfo.timeStr })) + '</div>' +
                '<div>' + esc(t('receipt.cancelReasonLine', { reason: sale.cancelInfo.reason })) + '</div>'
              : '') +

            '<hr class="receipt-divider">' +

            returnedExchangeBlock +

            (sale.items.length > 0
              ? '<div class="font-bold" style="margin-bottom:4px;">' + esc(itemsHeadingText) + '</div>' +
                itemBlocks +
                '<hr class="receipt-divider">'
              : '') +

            '<div class="receipt-row">' +
              '<span>' + esc(t('receipt.subtotalRow')) + '</span>' +
              '<span>' + esc(store.formatMoney(sale.subtotalCents)) + '</span>' +
            '</div>' +
            (allDiscountCents > 0
              ? '<div class="receipt-row">' +
                  '<span>' + esc(t('receipt.discountRow')) + '</span>' +
                  '<span>-' + esc(store.formatMoney(allDiscountCents)) + '</span>' +
                '</div>'
              : '') +
            (exchangeCreditCents > 0
              ? '<div class="receipt-row">' +
                  '<span>' + esc(t('receipt.exchangeCreditRow')) + '</span>' +
                  '<span>-' + esc(store.formatMoney(exchangeCreditCents)) + '</span>' +
                '</div>'
              : '') +
            '<div class="receipt-total-row" style="margin-top:4px;">' +
              '<span>' + esc(isCancelledReceipt ? t('receipt.voidedTotalRow') : t('receipt.totalRow')) + '</span>' +
              '<span>' + esc(store.formatMoney(sale.totalCents)) + '</span>' +
            '</div>' +
            (exchangeRefundCents > 0
              ? '<div class="receipt-row font-bold" style="margin-top:2px;">' +
                  '<span>' + esc(t('receipt.exchangeRefundRow')) + '</span>' +
                  '<span>' + esc(store.formatMoney(exchangeRefundCents)) + '</span>' +
                '</div>'
              : '') +
            '<div style="margin-top:2px;">' + esc(t('receipt.piecesCountRow', { count: totalPieces })) + '</div>' +

            '<hr class="receipt-divider">' +

            '<div class="font-bold" style="margin-bottom:4px;">' + esc(t('receipt.paymentsSection')) + '</div>' +
            paymentRows +
            (sale.changeCents > 0
              ? '<div class="receipt-row font-bold" style="margin-top:2px;">' +
                  '<span>' + esc(t('receipt.changeRow')) + '</span>' +
                  '<span>' + esc(store.formatMoney(sale.changeCents)) + '</span>' +
                '</div>'
              : '') +

            '<hr class="receipt-divider">' +

            '<div class="receipt-center">' +
              '<div>' + esc(isCancelledReceipt ? t('receipt.cancelFooter') : storeInfo.exchangePolicy) + '</div>' +
              '<div style="margin-top:4px;">' + esc(t('receipt.thanksFooter')) + '</div>' +
            '</div>' +
          '</article>' +
        '</div>' +

        '<div class="stack-sm">' +
          '<div class="row-between" style="gap:10px;flex-wrap:wrap;">' +
            printOrConnectBtnHtml +
            '<button type="button" class="btn btn--soft" style="flex:1;" id="receipt-share-btn">' +
              window.UI.icon('chat', 18) +
              '<span>' + esc(t('receipt.sendPdfBtn')) + '</span>' +
            '</button>' +
          '</div>' +
          backOrNewBtn +
        '</div>' +
      '</div>';

    var mmBtns = container.querySelectorAll('[data-receipt-mm]');
    for (var m = 0; m < mmBtns.length; m++) {
      mmBtns[m].addEventListener('click', function () {
        var nextMm = parseInt(this.getAttribute('data-receipt-mm'), 10);
        store.setReceiptWidth(nextMm);
      });
    }

    var printBtn = document.getElementById('receipt-print-btn');
    if (printBtn && pairedPrinter) {
      printBtn.addEventListener('click', function () {
        openPrintSimulationModal(pairedPrinter.name);
      });
    }

    var connectPrinterBtn = document.getElementById('receipt-connect-printer-btn');
    if (connectPrinterBtn) {
      connectPrinterBtn.addEventListener('click', function () {
        var curHash = window.location.hash || ('#/recibo/' + encodeURIComponent(sale.id));
        window.LojumeRouter.navigate('#/impressora?return=' + encodeURIComponent(curHash));
      });
    }

    var shareBtn = document.getElementById('receipt-share-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        openSharePdfSheet(sale);
      });
    }

    var newSaleBtn = document.getElementById('receipt-new-sale-btn');
    if (newSaleBtn) {
      newSaleBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/vender');
      });
    }

    var backSaleBtn = document.getElementById('receipt-back-sale-btn');
    if (backSaleBtn) {
      backSaleBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/vendas/' + encodeURIComponent(sale.id));
      });
    }

    if (query && query.share === '1') {
      var cleanHash = '#/recibo/' + encodeURIComponent(sale.id) + (isDuplicate ? '?via=2' : '');
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', cleanHash);
      }
      openSharePdfSheet(sale);
    }
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderSaleCompleted = renderSaleCompleted;
  window.LojumeScreens.renderReceiptPreview = renderReceiptPreview;
  window.LojumeScreens.openPrintSimulationModal = openPrintSimulationModal;
  window.LojumeScreens.openSharePdfSheet = openSharePdfSheet;
})();
