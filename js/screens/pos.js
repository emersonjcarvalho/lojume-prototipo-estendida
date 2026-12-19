/* S-10 Mobile POS, S-18 Desktop 2-col POS, S-11 Grid Picker, S-12 Scan, S-13 Customer, S-14 Discount, S-15 Payment */
(function () {
  'use strict';

  var posUi = {
    searchQuery: '',
    desktopPickerSlug: null,
    desktopColor: null,
    desktopSize: null,
    shouldFocusSearch: false
  };

  var checkoutDraft = {
    payments: [],
    activeMethod: 'pix',
    keypadStr: '',
    isSuggested: true,
    editingIndex: -1,
    errorMsg: '',
    inlineOpeningStr: '100,00',
    lastTotalCents: -1
  };

  function isDesktopViewport() {
    return window.innerWidth >= 1280;
  }

  function resetCheckoutDraft(totalCents) {
    checkoutDraft.payments = [];
    checkoutDraft.activeMethod = 'pix';
    checkoutDraft.keypadStr = totalCents > 0 ? window.LojumeStore.formatDecimal(totalCents) : '';
    checkoutDraft.isSuggested = true;
    checkoutDraft.editingIndex = -1;
    checkoutDraft.errorMsg = '';
    checkoutDraft.inlineOpeningStr = '100,00';
    checkoutDraft.lastTotalCents = totalCents;
  }

  function ensureCheckoutDraft(totalCents) {
    if (checkoutDraft.lastTotalCents !== totalCents) {
      resetCheckoutDraft(totalCents);
    }
  }

  function getPaymentSummary(totalCents) {
    var paidCents = 0;
    var cashPaidCents = 0;
    for (var i = 0; i < checkoutDraft.payments.length; i++) {
      var p = checkoutDraft.payments[i];
      paidCents += p.amountCents;
      if (p.method === 'dinheiro') cashPaidCents += p.amountCents;
    }
    var remainingCents = Math.max(0, totalCents - paidCents);
    var changeCents = paidCents > totalCents ? paidCents - totalCents : 0;
    if (changeCents > cashPaidCents) {
      changeCents = cashPaidCents;
    }
    return {
      paidCents: paidCents,
      cashPaidCents: cashPaidCents,
      remainingCents: remainingCents,
      changeCents: changeCents
    };
  }

  /* Helper to pick default color and first available size for a product */
  function getInitialGridSelection(product) {
    var store = window.LojumeStore;
    var chosenColor = product.colors[0];
    var chosenSize = null;
    for (var c = 0; c < product.colors.length; c++) {
      var col = product.colors[c];
      for (var s = 0; s < product.sizes.length; s++) {
        var sz = product.sizes[s];
        if (store.getVariantStock(product, col, sz) > 0) {
          return { color: col, size: sz };
        }
      }
    }
    return { color: chosenColor, size: chosenSize };
  }

  function pickFirstAvailableSizeForColor(product, color) {
    var store = window.LojumeStore;
    for (var s = 0; s < product.sizes.length; s++) {
      var sz = product.sizes[s];
      if (store.getVariantStock(product, color, sz) > 0) {
        return sz;
      }
    }
    return null;
  }

  /* Add item respecting zero-stock confirmation business rule */
  function tryAddVariantToCart(product, color, size, onAdded, opts) {
    var options = opts || {};
    var store = window.LojumeStore;
    var t = window.t;
    var stockQty = store.getVariantStock(product, color, size);
    var inCartQty = store.getCartQtyForVariant(product.slug, color, size);

    function commitAdd() {
      if (options.clearSearch) {
        posUi.searchQuery = '';
      }
      if (options.focusSearch) {
        posUi.shouldFocusSearch = true;
      }
      store.addCartItem(product.slug, color, size, 1);
      window.UI.toast(t('pos.addedToast', { product: product.name, color: color, size: size }), 'ok');
      if (typeof onAdded === 'function') onAdded();
      if (options.focusSearch) {
        focusPosSearch();
        setTimeout(focusPosSearch, 0);
      }
    }

    if (stockQty - inCartQty <= 0) {
      window.UI.confirmZeroStock(product.name, color, size, commitAdd);
    } else {
      commitAdd();
    }
  }

  /* Handle barcode / search Enter submission */
  function handleSearchEnter(rawInput, container) {
    var store = window.LojumeStore;
    var t = window.t;
    var trimmed = String(rawInput || '').trim();
    if (!trimmed) return;

    var variantMatch = store.findVariantByCode(trimmed);
    if (variantMatch) {
      tryAddVariantToCart(variantMatch.product, variantMatch.color, variantMatch.size, null, {
        clearSearch: true,
        focusSearch: true
      });
      return;
    }

    var matches = store.searchProducts(trimmed);
    if (matches.length === 1) {
      openProductPicker(matches[0].slug, container);
      return;
    }
    if (matches.length === 0) {
      window.UI.toast(t('pos.barcodeNotFound', { code: trimmed }), 'err');
    }
  }

  function focusPosSearch() {
    var input = document.getElementById('pos-search-input');
    if (input) {
      input.focus();
    }
  }

  function openProductPicker(slug, container) {
    var store = window.LojumeStore;
    var product = store.getProductBySlug(slug);
    if (!product) return;

    if (isDesktopViewport()) {
      var init = getInitialGridSelection(product);
      posUi.desktopPickerSlug = product.slug;
      posUi.desktopColor = init.color;
      posUi.desktopSize = init.size;
      renderPos(container);
    } else {
      openMobileGridPickerSheet(product, container);
    }
  }

  /* Build Grid Picker HTML (shared between mobile S-11 sheet and desktop S-18 left panel) */
  function buildGridPickerMarkup(product, activeColor, activeSize, includeBackHeader) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;
    var min = product.minStock || 2;

    var colorChips = '';
    for (var c = 0; c < product.colors.length; c++) {
      var col = product.colors[c];
      colorChips +=
        '<button type="button" class="chip' + (col === activeColor ? ' is-selected' : '') + '" data-gp-color="' + esc(col) + '">' +
          esc(col) +
        '</button>';
    }

    var sizeChips = '';
    var zeroSizes = [];
    for (var s = 0; s < product.sizes.length; s++) {
      var sz = product.sizes[s];
      var qty = store.getVariantStock(product, activeColor, sz);
      var isZero = qty === 0;
      var isLow = qty > 0 && qty < min;
      var isSel = !isZero && sz === activeSize;

      if (isZero) zeroSizes.push(sz);

      var cls = 'size-chip';
      var stockText;
      if (isZero) {
        cls += ' size-chip--zero';
        stockText = t('gridPicker.zeroStockFlag');
      } else if (isLow) {
        cls += ' size-chip--low';
        stockText = t('gridPicker.lowStockFlag', { qty: qty });
      } else {
        stockText = t('gridPicker.inStockCount', { qty: qty });
      }
      if (isSel) cls += ' is-selected';

      sizeChips +=
        '<button type="button" class="' + cls + '" data-gp-size="' + esc(sz) + '"' + (isZero ? ' disabled aria-disabled="true"' : '') + '>' +
          '<span class="size-chip__label">' + esc(sz) + '</span>' +
          '<span class="size-chip__stock">' + esc(stockText) + '</span>' +
        '</button>';
    }

    var selectionInfoHtml = '';
    if (activeSize) {
      var selQty = store.getVariantStock(product, activeColor, activeSize);
      var isOwner = store.getState().profile === 'dona';
      var selCodeHtml = isOwner
        ? '<span class="text-xs text-muted">' + esc(store.getVariantCode(product, activeColor, activeSize)) + '</span>'
        : '';
      var lowBadge = (selQty > 0 && selQty < min)
        ? ' ' + window.UI.statusBadge('warn', t('gridPicker.selectionLowNote'), 'alert')
        : '';
      selectionInfoHtml =
        '<div class="card card--surface stack-xs">' +
          '<div class="row-between" style="flex-wrap:wrap;">' +
            '<span class="text-sm font-bold">' +
              esc(t('gridPicker.selectionSummary', { color: activeColor, size: activeSize, qty: selQty })) +
            '</span>' +
            selCodeHtml +
          '</div>' +
          (lowBadge ? '<div>' + lowBadge + '</div>' : '') +
        '</div>';
    }

    var zeroSellLinksHtml = '';
    if (zeroSizes.length > 0) {
      var links = '';
      for (var z = 0; z < zeroSizes.length; z++) {
        links +=
          '<button type="button" class="btn btn--soft btn--sm" data-gp-sell-zero="' + esc(zeroSizes[z]) + '">' +
            esc(t('gridPicker.sellZeroAnywayLink', { size: zeroSizes[z] })) +
          '</button>';
      }
      zeroSellLinksHtml =
        '<div class="row-wrap text-xs text-muted">' +
          '<span>' + esc(t('gridPicker.zeroSizesHint', { sizes: zeroSizes.join(', ') })) + '</span>' +
          links +
        '</div>';
    }

    var headerHtml = includeBackHeader
      ? '<div class="row-between">' +
          '<button type="button" class="btn btn--secondary btn--sm" id="gp-back-products">' +
            window.UI.icon('arrowLeft', 16) +
            '<span>' + esc(t('gridPicker.backToProducts')) + '</span>' +
          '</button>' +
          '<span class="font-bold" style="font-size:18px;color:var(--primary-ink);">' + esc(store.formatMoney(product.priceCents)) + '</span>' +
        '</div>' +
        '<div class="row-wrap" style="gap:12px;flex-wrap:nowrap;align-items:center;">' + window.ProductArt.thumb(product.slug, activeColor, 'product-thumb--lg') +
          '<h3 style="font-size:20px;">' + esc(product.name) + '</h3></div>'
      : '<div class="row-between">' +
          '<div class="row-wrap" style="gap:12px;flex-wrap:nowrap;align-items:center;">' + window.ProductArt.thumb(product.slug, activeColor, 'product-thumb--lg') +
          '<div class="stack-xs">' +
            '<h3 style="font-size:20px;">' + esc(product.name) + '</h3>' +
            '<span class="font-bold" style="color:var(--primary-ink);">' + esc(store.formatMoney(product.priceCents)) + '</span>' +
          '</div></div>' +
          '<button type="button" class="icon-btn" id="gp-close-btn" aria-label="' + esc(t('nav.close')) + '">' + window.UI.icon('close', 20) + '</button>' +
        '</div>';

    return (
      '<div class="stack-md">' +
        headerHtml +
        '<div class="stack-xs">' +
          '<span class="field__label">' + esc(t('gridPicker.colorLabel')) + '</span>' +
          '<div class="chip-row">' + colorChips + '</div>' +
        '</div>' +
        '<div class="stack-xs">' +
          '<span class="field__label">' + esc(t('gridPicker.sizeLabel')) + '</span>' +
          '<div class="size-grid">' + sizeChips + '</div>' +
        '</div>' +
        selectionInfoHtml +
        zeroSellLinksHtml +
        '<button type="button" class="btn btn--primary btn--block" id="gp-add-btn"' + (!activeSize ? ' disabled' : '') + '>' +
          esc(activeSize
            ? t('gridPicker.addCta', { price: store.formatMoney(product.priceCents) })
            : t('gridPicker.selectSizePrompt')) +
        '</button>' +
      '</div>'
    );
  }

  /* S-11 Mobile Bottom Sheet Grid Picker */
  function openMobileGridPickerSheet(product, posContainer) {
    var init = getInitialGridSelection(product);
    var stateSel = { color: init.color, size: init.size };

    function renderSheet() {
      var html = buildGridPickerMarkup(product, stateSel.color, stateSel.size, false);
      var box = window.UI.openModal(html, { variant: 'sheet' });
      if (!box) return;

      var closeBtn = document.getElementById('gp-close-btn');
      if (closeBtn) closeBtn.addEventListener('click', window.UI.closeModal);

      var colorBtns = box.querySelectorAll('[data-gp-color]');
      for (var i = 0; i < colorBtns.length; i++) {
        colorBtns[i].addEventListener('click', function () {
          stateSel.color = this.getAttribute('data-gp-color');
          stateSel.size = pickFirstAvailableSizeForColor(product, stateSel.color);
          renderSheet();
        });
      }

      var sizeBtns = box.querySelectorAll('[data-gp-size]');
      for (var j = 0; j < sizeBtns.length; j++) {
        sizeBtns[j].addEventListener('click', function () {
          if (this.disabled) return;
          stateSel.size = this.getAttribute('data-gp-size');
          renderSheet();
        });
      }

      var zeroBtns = box.querySelectorAll('[data-gp-sell-zero]');
      for (var z = 0; z < zeroBtns.length; z++) {
        zeroBtns[z].addEventListener('click', function () {
          var zSize = this.getAttribute('data-gp-sell-zero');
          window.UI.closeModal();
          tryAddVariantToCart(product, stateSel.color, zSize, null, { clearSearch: true });
        });
      }

      var addBtn = document.getElementById('gp-add-btn');
      if (addBtn) {
        addBtn.addEventListener('click', function () {
          if (!stateSel.size) return;
          var chosenColor = stateSel.color;
          var chosenSize = stateSel.size;
          window.UI.closeModal();
          tryAddVariantToCart(product, chosenColor, chosenSize, null, { clearSearch: true });
        });
      }
    }

    renderSheet();
  }

  /* S-12 Simulated Camera Scan (usable both as route #/vender/escanear and modal) */
  function simulateScanAction(afterAdd) {
    var store = window.LojumeStore;
    var vestidoMidi = store.getProductBySlug('vestido-midi');
    if (!vestidoMidi) return;
    tryAddVariantToCart(vestidoMidi, 'Azul', 'M', afterAdd, {
      clearSearch: true,
      focusSearch: true
    });
  }

  function renderCameraScanScreen(container) {
    var store = window.LojumeStore;
    var isOwner = store.getState().profile === 'dona';
    var esc = window.UI.esc;
    var t = window.t;
    var hintLabel = isOwner ? t('scan.frameHint') : t('scan.frameHintEmployee');

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="camera-box">' +
          '<p class="text-sm" style="opacity:0.9;">' + esc(t('scan.instruction')) + '</p>' +
          '<div class="camera-frame">' +
            '<div class="camera-laser"></div>' +
          '</div>' +
          '<span class="badge badge--info">' + window.UI.icon('barcode', 14) + '<span>' + esc(hintLabel) + '</span></span>' +
        '</div>' +
        '<div class="stack-sm">' +
          '<button type="button" class="btn btn--primary btn--block" id="scan-simulate-btn">' +
            window.UI.icon('camera', 20) +
            '<span>' + esc(t('scan.simulateBtn')) + '</span>' +
          '</button>' +
          '<button type="button" class="btn btn--secondary btn--block" id="scan-cancel-btn">' +
            esc(t('scan.cancelBtn')) +
          '</button>' +
        '</div>' +
      '</div>';

    var simBtn = document.getElementById('scan-simulate-btn');
    var cancelBtn = document.getElementById('scan-cancel-btn');

    if (simBtn) {
      simBtn.addEventListener('click', function () {
        simulateScanAction(function () {
          window.LojumeRouter.navigate('#/vender');
        });
      });
    }
    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/vender');
      });
    }
  }

  /* S-13 Inline Customer Sheet */
  function openCustomerSheet(onUpdated) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    var draft = {
      phone: state.cart.customer ? state.cart.customer.phone : '',
      newName: '',
      showContacts: false,
      phoneError: '',
      nameError: ''
    };

    function renderCustomerModal() {
      var digits = store.extractDigits(draft.phone);
      var isValidPhoneLength = digits.length === 10 || digits.length === 11;
      var foundCustomer = isValidPhoneLength ? store.findCustomerByPhone(digits) : null;

      var resolutionHtml = '';
      if (foundCustomer) {
        resolutionHtml =
          '<div class="card card--highlight stack-sm">' +
            '<div>' + window.UI.statusBadge('ok', t('customer.foundBadge'), 'check') + '</div>' +
            '<div class="font-bold" style="font-size:17px;">' +
              esc(t('customer.foundMeta', { name: foundCustomer.name, lastPurchase: foundCustomer.lastPurchase })) +
            '</div>' +
            '<button type="button" class="btn btn--primary btn--block" id="cust-use-existing">' +
              esc(t('customer.useExistingBtn')) +
            '</button>' +
          '</div>';
      } else if (isValidPhoneLength) {
        resolutionHtml =
          '<div class="card stack-sm" style="border-color:var(--primary);">' +
            '<div>' + window.UI.statusBadge('info', t('customer.newBadge'), 'user') + '</div>' +
            '<div class="field">' +
              '<label class="field__label" for="cust-new-name">' + esc(t('customer.nameLabel')) + '</label>' +
              '<input type="text" class="input" id="cust-new-name" placeholder="' + esc(t('customer.namePlaceholder')) + '" value="' + esc(draft.newName) + '" autocomplete="off">' +
              (draft.nameError ? '<div class="field__error">' + window.UI.icon('alert', 14) + '<span>' + esc(draft.nameError) + '</span></div>' : '') +
            '</div>' +
            '<button type="button" class="btn btn--primary btn--block" id="cust-use-new">' +
              esc(t('customer.useNewBtn')) +
            '</button>' +
          '</div>';
      }

      var contactsHtml = '';
      if (draft.showContacts) {
        var contacts = store.getMockContacts();
        var contactRows = '';
        for (var i = 0; i < contacts.length; i++) {
          var c = contacts[i];
          contactRows +=
            '<button type="button" class="list-item list-item--clickable" data-pick-contact-phone="' + esc(c.phone) + '" data-pick-contact-name="' + esc(c.name) + '">' +
              '<div class="stack-xs">' +
                '<span class="font-bold text-sm">' + esc(c.name) + '</span>' +
                '<span class="text-xs text-muted">' + esc(c.phone) + '</span>' +
              '</div>' +
              (c.isExisting ? '' : window.UI.statusBadge('info', t('customer.newContactTag'), 'plus')) +
            '</button>';
        }
        contactsHtml = '<div class="list-card">' + contactRows + '</div>';
      }

      var html =
        '<div class="row-between">' +
          '<h3 style="font-size:20px;">' + esc(t('customer.title')) + '</h3>' +
          '<button type="button" class="icon-btn" id="cust-close" aria-label="' + esc(t('nav.close')) + '">' + window.UI.icon('close', 20) + '</button>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="cust-phone-input">' + esc(t('customer.phoneLabel')) + '</label>' +
          '<input type="tel" inputmode="tel" class="input" id="cust-phone-input" placeholder="' + esc(t('customer.phonePlaceholder')) + '" value="' + esc(draft.phone) + '" autocomplete="off">' +
          (draft.phoneError ? '<div class="field__error">' + window.UI.icon('alert', 14) + '<span>' + esc(draft.phoneError) + '</span></div>' : '') +
        '</div>' +
        resolutionHtml +
        '<button type="button" class="btn btn--soft btn--sm" id="cust-toggle-contacts">' +
          window.UI.icon('user', 16) +
          '<span>' + esc(t('customer.contactsToggle')) + '</span>' +
        '</button>' +
        contactsHtml +
        '<button type="button" class="btn btn--secondary btn--block" id="cust-consumer-btn">' +
          esc(t('customer.noCustomerBtn')) +
        '</button>';

      var box = window.UI.openModal(html, { variant: 'sheet' });
      if (!box) return;

      var closeBtn = document.getElementById('cust-close');
      if (closeBtn) closeBtn.addEventListener('click', window.UI.closeModal);

      var phoneInput = document.getElementById('cust-phone-input');
      if (phoneInput) {
        phoneInput.addEventListener('input', function () {
          draft.phone = store.formatPhoneMask(this.value);
          var d = store.extractDigits(draft.phone);
          draft.phoneError = (d.length > 0 && d.length < 10) ? t('customer.phoneInvalid') : '';
          renderCustomerModal();
          var nextEl = document.getElementById('cust-phone-input');
          if (nextEl) {
            nextEl.focus();
            var len = nextEl.value.length;
            try { nextEl.setSelectionRange(len, len); } catch (e) {}
          }
        });
      }

      var newNameInput = document.getElementById('cust-new-name');
      if (newNameInput) {
        newNameInput.addEventListener('input', function () {
          draft.newName = this.value;
          draft.nameError = '';
        });
        newNameInput.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            var createBtn = document.getElementById('cust-use-new');
            if (createBtn) createBtn.click();
          }
        });
      }

      var useExistingBtn = document.getElementById('cust-use-existing');
      if (useExistingBtn && foundCustomer) {
        useExistingBtn.addEventListener('click', function () {
          store.setCartCustomer(foundCustomer);
          window.UI.closeModal();
          window.UI.toast(t('customer.selectedToast', { name: foundCustomer.name }), 'ok');
          if (typeof onUpdated === 'function') onUpdated();
        });
      }

      var useNewBtn = document.getElementById('cust-use-new');
      if (useNewBtn) {
        useNewBtn.addEventListener('click', function () {
          var cleanName = String(draft.newName || '').trim();
          if (!cleanName) {
            draft.nameError = t('customer.nameRequired');
            renderCustomerModal();
            var ni = document.getElementById('cust-new-name');
            if (ni) ni.focus();
            return;
          }
          var created = store.createCustomer(cleanName, draft.phone);
          store.setCartCustomer(created);
          window.UI.closeModal();
          window.UI.toast(t('customer.selectedToast', { name: created.name }), 'ok');
          if (typeof onUpdated === 'function') onUpdated();
        });
      }

      var toggleContactsBtn = document.getElementById('cust-toggle-contacts');
      if (toggleContactsBtn) {
        toggleContactsBtn.addEventListener('click', function () {
          draft.showContacts = !draft.showContacts;
          renderCustomerModal();
        });
      }

      var contactBtns = box.querySelectorAll('[data-pick-contact-phone]');
      for (var cIdx = 0; cIdx < contactBtns.length; cIdx++) {
        contactBtns[cIdx].addEventListener('click', function () {
          draft.phone = this.getAttribute('data-pick-contact-phone');
          var suggestedName = this.getAttribute('data-pick-contact-name') || '';
          if (!store.findCustomerByPhone(draft.phone)) {
            draft.newName = suggestedName;
          }
          draft.phoneError = '';
          draft.showContacts = false;
          renderCustomerModal();
        });
      }

      var consumerBtn = document.getElementById('cust-consumer-btn');
      if (consumerBtn) {
        consumerBtn.addEventListener('click', function () {
          store.setCartCustomer(null);
          window.UI.closeModal();
          if (typeof onUpdated === 'function') onUpdated();
        });
      }
    }

    renderCustomerModal();
    var firstInput = document.getElementById('cust-phone-input');
    if (firstInput) firstInput.focus();
  }

  /* S-14 Discount Sheet (Item or Total, R$ or %, Owner approval > 10% for Funcionária) */
  function openDiscountSheet(targetOpts, onUpdated) {
    var store = window.LojumeStore;
    var state = store.getState();
    var calc = store.calculateCart(state.cart);
    if (calc.lines.length === 0) return;

    var esc = window.UI.esc;
    var t = window.t;

    var initialScope = (targetOpts && targetOpts.scope === 'item') ? 'item' : 'total';
    var initialLineId = (targetOpts && targetOpts.lineId) ? targetOpts.lineId : calc.lines[0].id;

    var currentDisc = initialScope === 'total'
      ? state.cart.orderDiscount
      : (findRawLine(initialLineId) && findRawLine(initialLineId).discount);

    var draft = {
      scope: initialScope,
      lineId: initialLineId,
      mode: (currentDisc && currentDisc.mode) ? currentDisc.mode : 'money',
      inputStr: formatInitialDiscountInput(currentDisc),
      waitingApproval: false,
      approvedInSession: Boolean(currentDisc && currentDisc.approvedByOwner),
      approvalTimer: null
    };

    function findRawLine(lineId) {
      for (var i = 0; i < state.cart.lines.length; i++) {
        if (state.cart.lines[i].id === lineId) return state.cart.lines[i];
      }
      return state.cart.lines[0] || null;
    }

    function formatInitialDiscountInput(disc) {
      if (!disc || !disc.rawValue) return '';
      if (disc.mode === 'percent') return String(disc.rawValue).replace('.', ',');
      return store.formatDecimal(disc.rawValue);
    }

    function computeDraftNumbers() {
      var freshCalc = store.calculateCart(state.cart);
      var baseCents = 0;
      if (draft.scope === 'total') {
        baseCents = freshCalc.grossSubtotalCents - freshCalc.itemDiscountsCents;
      } else {
        for (var i = 0; i < freshCalc.lines.length; i++) {
          if (freshCalc.lines[i].id === draft.lineId) {
            baseCents = freshCalc.lines[i].lineGrossCents;
            break;
          }
        }
      }

      var rawNumeric = 0;
      var discountCents = 0;
      if (draft.mode === 'percent') {
        var pctVal = parseFloat(String(draft.inputStr || '0').replace(',', '.'));
        if (isNaN(pctVal) || pctVal < 0) pctVal = 0;
        rawNumeric = pctVal;
        discountCents = Math.round((baseCents * pctVal) / 100);
      } else {
        var moneyCents = store.parseMoneyInput(draft.inputStr);
        rawNumeric = moneyCents;
        discountCents = moneyCents;
      }

      var exceeds = discountCents > baseCents;
      if (exceeds) discountCents = baseCents;

      var pctEffective = baseCents > 0 ? Math.round((discountCents / baseCents) * 1000) / 10 : 0;
      var maxLimit = (state.permissions && typeof state.permissions.maxDiscountWithoutApprovalPct === 'number')
        ? state.permissions.maxDiscountWithoutApprovalPct
        : 10;
      var overLimit = baseCents > 0 && (discountCents * 100 > baseCents * maxLimit);
      var needsOwnerApproval =
        state.profile === 'funcionaria' &&
        overLimit &&
        !draft.approvedInSession;

      return {
        baseCents: baseCents,
        rawNumeric: rawNumeric,
        discountCents: discountCents,
        pctEffective: pctEffective,
        maxLimit: maxLimit,
        exceeds: exceeds,
        needsOwnerApproval: needsOwnerApproval
      };
    }

    function applyAndClose(approvedFlag) {
      var nums = computeDraftNumbers();
      if (draft.scope === 'total') {
        store.setOrderDiscount(draft.mode, nums.rawNumeric, approvedFlag);
      } else {
        store.setLineDiscount(draft.lineId, draft.mode, nums.rawNumeric, approvedFlag);
      }
      window.UI.closeModal();
      if (typeof onUpdated === 'function') onUpdated();
    }

    function renderDiscountModal() {
      var nums = computeDraftNumbers();

      var itemSelectorHtml = '';
      if (draft.scope === 'item') {
        var opts = '';
        for (var i = 0; i < state.cart.lines.length; i++) {
          var l = state.cart.lines[i];
          opts +=
            '<option value="' + esc(l.id) + '"' + (l.id === draft.lineId ? ' selected' : '') + '>' +
              esc(l.productName + ' (' + l.color + ' · ' + l.size + ') — ' + store.formatMoney(l.qty * l.unitPriceCents)) +
            '</option>';
        }
        itemSelectorHtml =
          '<div class="field">' +
            '<label class="field__label" for="disc-item-select">' + esc(t('discount.pickItemLabel')) + '</label>' +
            '<select class="input" id="disc-item-select">' + opts + '</select>' +
          '</div>';
      }

      var approvalHtml = '';
      var primaryBtnHtml = '';

      if (nums.needsOwnerApproval) {
        approvalHtml =
          '<div class="card stack-xs" style="background:var(--warn-bg);border-color:var(--warn-ink);color:var(--warn-ink);">' +
            '<div class="row-wrap font-bold">' +
              window.UI.icon('alert', 18) +
              '<span>' + esc(t('discount.needsApprovalTitle')) + '</span>' +
            '</div>' +
            '<p class="text-sm">' + esc(t('discount.needsApprovalText', { limit: nums.maxLimit })) + '</p>' +
          '</div>';

        primaryBtnHtml =
          '<button type="button" class="btn btn--primary btn--block" id="disc-request-approval"' + (draft.waitingApproval ? ' disabled' : '') + '>' +
            esc(draft.waitingApproval ? t('discount.waitingApprovalBtn') : t('discount.requestApprovalBtn')) +
          '</button>';
      } else {
        primaryBtnHtml =
          '<button type="button" class="btn btn--primary btn--block" id="disc-apply-btn">' +
            esc(t('discount.applyBtn')) +
          '</button>';
      }

      var hasExisting = draft.scope === 'total'
        ? (state.cart.orderDiscount && state.cart.orderDiscount.rawValue > 0)
        : Boolean(findRawLine(draft.lineId) && findRawLine(draft.lineId).discount);

      var html =
        '<div class="row-between">' +
          '<h3 style="font-size:20px;">' + esc(t('discount.title')) + '</h3>' +
          '<button type="button" class="icon-btn" id="disc-close" aria-label="' + esc(t('nav.close')) + '">' + window.UI.icon('close', 20) + '</button>' +
        '</div>' +

        '<div class="chip-row">' +
          '<button type="button" class="chip' + (draft.scope === 'total' ? ' is-selected' : '') + '" data-disc-scope="total">' + esc(t('discount.scopeTotal')) + '</button>' +
          '<button type="button" class="chip' + (draft.scope === 'item' ? ' is-selected' : '') + '" data-disc-scope="item">' + esc(t('discount.scopeItem')) + '</button>' +
        '</div>' +

        itemSelectorHtml +

        '<div class="chip-row">' +
          '<button type="button" class="chip chip--outline' + (draft.mode === 'money' ? ' is-selected' : '') + '" data-disc-mode="money">' + esc(t('discount.modeMoney')) + '</button>' +
          '<button type="button" class="chip chip--outline' + (draft.mode === 'percent' ? ' is-selected' : '') + '" data-disc-mode="percent">' + esc(t('discount.modePercent')) + '</button>' +
        '</div>' +

        '<div class="field">' +
          '<label class="field__label" for="disc-val-input">' +
            esc(draft.mode === 'money' ? t('discount.valueLabelMoney') : t('discount.valueLabelPercent')) +
          '</label>' +
          '<input type="text" inputmode="decimal" class="input" id="disc-val-input" placeholder="' + (draft.mode === 'money' ? '10,00' : '10') + '" value="' + esc(draft.inputStr) + '" autocomplete="off">' +
          '<div class="field__hint" id="disc-preview-text">' +
            esc(t('discount.previewLine', { amount: store.formatMoney(nums.discountCents), pct: nums.pctEffective })) +
          '</div>' +
        '</div>' +

        '<div class="stack-xs">' +
          '<span class="text-xs text-muted font-bold">' + esc(t('discount.presetsLabel')) + '</span>' +
          '<div class="chip-row">' +
            '<button type="button" class="chip chip--outline" data-disc-preset-mode="money" data-disc-preset-val="10,00">R$ 10,00</button>' +
            '<button type="button" class="chip chip--outline" data-disc-preset-mode="percent" data-disc-preset-val="5">5%</button>' +
            '<button type="button" class="chip chip--outline" data-disc-preset-mode="percent" data-disc-preset-val="10">10%</button>' +
            '<button type="button" class="chip chip--outline" data-disc-preset-mode="percent" data-disc-preset-val="15">15%</button>' +
          '</div>' +
        '</div>' +

        approvalHtml +

        '<div class="stack-sm">' +
          primaryBtnHtml +
          (hasExisting
            ? '<button type="button" class="btn btn--secondary btn--block" id="disc-remove-btn">' + esc(t('discount.removeBtn')) + '</button>'
            : '') +
        '</div>';

      var box = window.UI.openModal(html, {
        variant: 'sheet',
        onClose: function () {
          if (draft.approvalTimer) {
            clearTimeout(draft.approvalTimer);
            draft.approvalTimer = null;
          }
        }
      });
      if (!box) return;

      var closeBtn = document.getElementById('disc-close');
      if (closeBtn) closeBtn.addEventListener('click', window.UI.closeModal);

      var scopeBtns = box.querySelectorAll('[data-disc-scope]');
      for (var s = 0; s < scopeBtns.length; s++) {
        scopeBtns[s].addEventListener('click', function () {
          draft.scope = this.getAttribute('data-disc-scope');
          var dObj = draft.scope === 'total'
            ? state.cart.orderDiscount
            : (findRawLine(draft.lineId) && findRawLine(draft.lineId).discount);
          draft.mode = (dObj && dObj.mode) ? dObj.mode : 'money';
          draft.inputStr = formatInitialDiscountInput(dObj);
          draft.approvedInSession = Boolean(dObj && dObj.approvedByOwner);
          renderDiscountModal();
        });
      }

      var itemSelect = document.getElementById('disc-item-select');
      if (itemSelect) {
        itemSelect.addEventListener('change', function () {
          draft.lineId = this.value;
          var dObj = findRawLine(draft.lineId) && findRawLine(draft.lineId).discount;
          draft.mode = (dObj && dObj.mode) ? dObj.mode : 'money';
          draft.inputStr = formatInitialDiscountInput(dObj);
          draft.approvedInSession = Boolean(dObj && dObj.approvedByOwner);
          renderDiscountModal();
        });
      }

      var modeBtns = box.querySelectorAll('[data-disc-mode]');
      for (var m = 0; m < modeBtns.length; m++) {
        modeBtns[m].addEventListener('click', function () {
          draft.mode = this.getAttribute('data-disc-mode');
          draft.inputStr = '';
          draft.approvedInSession = false;
          renderDiscountModal();
        });
      }

      var presetBtns = box.querySelectorAll('[data-disc-preset-val]');
      for (var p = 0; p < presetBtns.length; p++) {
        presetBtns[p].addEventListener('click', function () {
          draft.mode = this.getAttribute('data-disc-preset-mode');
          draft.inputStr = this.getAttribute('data-disc-preset-val');
          draft.approvedInSession = false;
          renderDiscountModal();
        });
      }

      var valInput = document.getElementById('disc-val-input');
      if (valInput) {
        valInput.addEventListener('input', function () {
          var pos = this.selectionStart;
          draft.inputStr = this.value;
          draft.approvedInSession = false;
          renderDiscountModal();
          var nextEl = document.getElementById('disc-val-input');
          if (nextEl) {
            nextEl.focus();
            try { nextEl.setSelectionRange(pos, pos); } catch (e) {}
          }
        });
      }

      var applyBtn = document.getElementById('disc-apply-btn');
      if (applyBtn) {
        applyBtn.addEventListener('click', function () {
          applyAndClose(draft.approvedInSession);
        });
      }

      var reqBtn = document.getElementById('disc-request-approval');
      if (reqBtn) {
        reqBtn.addEventListener('click', function () {
          if (draft.waitingApproval) return;
          draft.waitingApproval = true;
          renderDiscountModal();
          draft.approvalTimer = setTimeout(function () {
            draft.waitingApproval = false;
            draft.approvedInSession = true;
            var latestNums = computeDraftNumbers();
            window.UI.toast(t('discount.approvedToast', { pct: latestNums.pctEffective }), 'ok');
            applyAndClose(true);
          }, 2000);
        });
      }

      var removeBtn = document.getElementById('disc-remove-btn');
      if (removeBtn) {
        removeBtn.addEventListener('click', function () {
          if (draft.scope === 'total') {
            store.setOrderDiscount('money', 0, false);
          } else {
            store.setLineDiscount(draft.lineId, 'money', 0, false);
          }
          window.UI.closeModal();
          if (typeof onUpdated === 'function') onUpdated();
        });
      }
    }

    renderDiscountModal();
  }

  function formatPosPayButtonLabel(calc, isDesktop) {
    var store = window.LojumeStore;
    var t = window.t;
    if (calc.lines.length === 0 && !calc.isExchange) {
      return t('pos.payCtaEmpty');
    }
    if (calc.isExchange) {
      if (calc.refundCents > 0) {
        return t(isDesktop ? 'pos.finishExchangeRefundCtaDesktop' : 'pos.finishExchangeRefundCta', {
          amount: store.formatMoney(calc.refundCents)
        });
      }
      if (calc.totalCents === 0) {
        return t(isDesktop ? 'pos.finishExchangeZeroCtaDesktop' : 'pos.finishExchangeZeroCta');
      }
    }
    return t(isDesktop ? 'pos.payCtaDesktop' : 'pos.payCta', {
      amount: store.formatMoney(calc.totalCents)
    });
  }

  /* Render Cart & Summary Panel (shared between Mobile S-10 and Desktop S-18 right column) */
  function buildCartColumnMarkup(calc, isDesktop) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    var exchangeBannerHtml = '';
    if (calc.isExchange && state.cart.exchange) {
      var ex = state.cart.exchange;
      var retPieces = 0;
      for (var ep = 0; ep < ex.returnedItems.length; ep++) {
        retPieces += ex.returnedItems[ep].qty;
      }
      var exMeta = ex.originSaleNumber
        ? t('pos.exchangeCreditFromSale', { num: ex.originSaleNumber, pieces: window.UI.formatPiecesLabel(retPieces) })
        : t('pos.exchangeCreditStandalone', { pieces: window.UI.formatPiecesLabel(retPieces) });
      exchangeBannerHtml =
        '<div class="card stack-xs" style="background:var(--soft);border-color:var(--primary);">' +
          '<div class="row-between">' +
            '<span class="row-wrap font-bold" style="color:var(--primary-ink);gap:6px;">' +
              window.UI.icon('exchange', 17) +
              '<span>' + esc(t('pos.exchangeCreditBannerTitle')) + '</span>' +
            '</span>' +
            '<button type="button" class="btn btn--secondary btn--sm" style="min-height:36px;padding:4px 12px;font-size:12px;" id="pos-cancel-exchange">' +
              esc(t('pos.cancelExchangeBtn')) +
            '</button>' +
          '</div>' +
          '<div class="row-between text-xs">' +
            '<span class="text-muted">' + esc(exMeta) + '</span>' +
            '<span class="font-bold" style="color:var(--primary-ink);">−' + esc(store.formatMoney(calc.exchangeCreditCents)) + '</span>' +
          '</div>' +
        '</div>';
    }

    var linesHtml = '';
    if (calc.lines.length === 0) {
      linesHtml =
        '<div class="empty-state" style="padding:24px 16px;">' +
          '<div class="empty-state__icon">' + window.UI.icon('tag', 22) + '</div>' +
          '<div class="font-bold">' + esc(t('pos.emptyCartTitle')) + '</div>' +
          '<p class="text-sm text-muted">' + esc(calc.isExchange ? t('pos.emptyExchangeHint') : t('pos.emptyCartHint')) + '</p>' +
        '</div>';
    } else {
      var cards = '';
      for (var i = 0; i < calc.lines.length; i++) {
        var line = calc.lines[i];
        var discChip = line.lineDiscountCents > 0
          ? window.UI.statusBadge('info', t('pos.itemDiscountApplied', { amount: store.formatMoney(line.lineDiscountCents) }), 'percent')
          : '';
        var stockWarn = line.exceedsStock
          ? window.UI.statusBadge('warn', t('pos.noStockWarnBadge'), 'alert')
          : '';

        cards +=
          '<div class="cart-line">' +
            '<div class="cart-line__top">' +
              window.ProductArt.thumb(line.productSlug || line.productName, line.color, 'product-thumb--sm') +
              '<div class="stack-xs" style="min-width:0;flex:1;">' +
                '<div class="cart-line__title">' + esc(line.productName + ' · ' + line.color + ' · ' + line.size) + '</div>' +
                '<div class="cart-line__meta">' +
                  esc(t('pos.unitTimesQty', { qty: line.qty, price: store.formatMoney(line.unitPriceCents) })) +
                '</div>' +
                ((discChip || stockWarn) ? '<div class="row-wrap">' + discChip + stockWarn + '</div>' : '') +
              '</div>' +
              '<div class="font-bold" style="font-size:17px;flex-shrink:0;">' +
                esc(store.formatMoney(line.lineNetCents)) +
              '</div>' +
            '</div>' +
            '<div class="cart-line__controls">' +
              '<div class="qty-stepper">' +
                '<button type="button" class="qty-stepper__btn" data-cart-dec="' + esc(line.id) + '" aria-label="' + esc(t('pos.decreaseQty')) + '">−</button>' +
                '<span class="qty-stepper__val">' + line.qty + '</span>' +
                '<button type="button" class="qty-stepper__btn" data-cart-inc="' + esc(line.id) + '" aria-label="' + esc(t('pos.increaseQty')) + '">+</button>' +
              '</div>' +
              '<div class="row-wrap">' +
                '<button type="button" class="btn btn--soft btn--sm" data-cart-disc="' + esc(line.id) + '">' +
                  window.UI.icon('percent', 14) +
                  '<span>' + esc(t('pos.discountLabel')) + '</span>' +
                '</button>' +
                '<button type="button" class="icon-btn" data-cart-remove="' + esc(line.id) + '" aria-label="' + esc(t('pos.removeItem')) + '">' +
                  window.UI.icon('trash', 18) +
                '</button>' +
              '</div>' +
            '</div>' +
          '</div>';
      }
      linesHtml = '<div class="stack-sm">' + cards + '</div>';
    }

    var cust = state.cart.customer;
    var customerRowHtml =
      '<button type="button" class="card card--interactive row-between" id="pos-customer-btn" style="padding:12px 14px;">' +
        '<span class="row-wrap" style="gap:10px;min-width:0;">' +
          '<span style="color:var(--primary);display:flex;">' + window.UI.icon('user', 18) + '</span>' +
          '<span class="font-bold text-sm">' +
            esc(cust ? (cust.name + ' · ' + cust.phone) : t('pos.customerAdd')) +
          '</span>' +
        '</span>' +
        '<span class="text-xs font-bold" style="color:var(--primary);">' +
          esc(cust ? t('pos.customerChange') : '+') +
        '</span>' +
      '</button>';

    var channelKeys = ['balcao', 'whatsapp', 'instagram', 'outro'];
    var channelChips = '';
    for (var ck = 0; ck < channelKeys.length; ck++) {
      var key = channelKeys[ck];
      channelChips +=
        '<button type="button" class="chip' + (state.cart.channel === key ? ' is-selected' : '') + '" data-pos-channel="' + esc(key) + '">' +
          esc(t('pos.channels.' + key)) +
        '</button>';
    }

    var piecesText = window.UI.formatPiecesLabel(calc.totalPieces);
    var discountRowValue = calc.allDiscountsCents > 0
      ? '-' + store.formatMoney(calc.allDiscountsCents)
      : t('pos.addDiscount');
    var canProceed = calc.lines.length > 0 || calc.isExchange;

    var desktopPayBtn = '';
    if (isDesktop) {
      desktopPayBtn =
        '<button type="button" class="btn btn--primary btn--block" id="pos-pay-btn" style="min-height:54px;font-size:17px;"' + (!canProceed ? ' disabled' : '') + '>' +
          esc(formatPosPayButtonLabel(calc, true)) +
        '</button>' +
        '<div class="text-xs text-muted" style="text-align:center;">' + esc(t('pos.shortcutsHint')) + '</div>';
    }

    var exchangeSummaryRows = '';
    if (calc.isExchange) {
      exchangeSummaryRows =
        '<div class="row-between text-sm">' +
          '<span class="font-bold" style="color:var(--primary-ink);">' + esc(t('pos.exchangeCreditRow')) + '</span>' +
          '<span class="font-bold" style="color:var(--primary-ink);">' + esc(t('pos.exchangeCreditValue', { amount: store.formatMoney(calc.exchangeCreditCents) })) + '</span>' +
        '</div>' +
        (calc.refundCents > 0
          ? '<div class="row-between text-sm" style="color:var(--ok-ink);font-weight:700;">' +
              '<span>' + esc(t('pos.exchangeRefundRow')) + '</span>' +
              '<span>' + esc(store.formatMoney(calc.refundCents)) + '</span>' +
            '</div>'
          : '');
    }

    return (
      '<div class="stack-md">' +
        exchangeBannerHtml +
        '<div class="row-between">' +
          '<h2 class="section-title">' + esc(t('pos.cartHeader', { pieces: piecesText })) + '</h2>' +
          (calc.lines.length > 0
            ? '<button type="button" class="btn btn--secondary btn--sm" id="pos-clear-cart">' + esc(t('pos.clearCart')) + '</button>'
            : '') +
        '</div>' +

        linesHtml +

        customerRowHtml +

        '<div class="stack-xs">' +
          '<span class="field__label">' + esc(t('pos.channelLabel')) + '</span>' +
          '<div class="chip-row">' + channelChips + '</div>' +
        '</div>' +

        '<div class="card card--surface stack-sm">' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('pos.subtotalLabel')) + '</span>' +
            '<span class="font-bold">' + esc(store.formatMoney(calc.grossSubtotalCents)) + '</span>' +
          '</div>' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('pos.discountLabel')) + '</span>' +
            '<button type="button" class="btn btn--soft btn--sm" id="pos-discount-btn"' + (calc.lines.length === 0 ? ' disabled' : '') + '>' +
              window.UI.icon('percent', 14) +
              '<span>' + esc(discountRowValue) + '</span>' +
            '</button>' +
          '</div>' +
          exchangeSummaryRows +
          '<div class="row-between" style="padding-top:6px;border-top:1px solid var(--line);">' +
            '<span class="font-bold">' +
              esc(calc.isExchange ? t('pos.exchangeDiffToPayLabel') : t('pos.totalLabel', { pieces: piecesText })) +
            '</span>' +
            '<span class="big-number">' + esc(store.formatMoney(calc.totalCents)) + '</span>' +
          '</div>' +
        '</div>' +

        desktopPayBtn +
      '</div>'
    );
  }

  /* Main POS renderer for #/vender (handles both S-10 Mobile and S-18 Desktop 2-col) */
  function renderPos(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var calc = store.calculateCart(state.cart);
    var esc = window.UI.esc;
    var t = window.t;
    var desktop = isDesktopViewport();

    var topSellers = [];
    for (var ts = 0; ts < state.products.length; ts++) {
      if (state.products[ts].isTopSeller) topSellers.push(state.products[ts]);
    }

    var topSellerChips = '';
    for (var tc = 0; tc < topSellers.length; tc++) {
      var tp = topSellers[tc];
      topSellerChips +=
        '<button type="button" class="chip chip--outline" data-pos-pick-product="' + esc(tp.slug) + '">' +
          esc(tp.name) +
        '</button>';
    }

    var isOwner = state.profile === 'dona';
    var placeholderText = desktop
      ? (isOwner ? t('pos.searchPlaceholderDesktop') : t('pos.searchPlaceholderDesktopEmployee'))
      : (isOwner ? t('pos.searchPlaceholder') : t('pos.searchPlaceholderEmployee'));

    var searchHtml =
      '<div class="search-box">' +
        '<div class="search-box__field">' +
          '<span class="search-box__icon">' + window.UI.icon('search', 18) + '</span>' +
          '<input type="search" class="input search-box__input" id="pos-search-input" ' +
            'placeholder="' + esc(placeholderText) + '" ' +
            'value="' + esc(posUi.searchQuery) + '" autocomplete="off">' +
          (posUi.searchQuery
            ? '<button type="button" class="search-box__clear" id="pos-search-clear" aria-label="' + esc(t('pos.clearSearch')) + '">' + window.UI.icon('close', 16) + '</button>'
            : '') +
        '</div>' +
        '<button type="button" class="scan-btn" id="pos-scan-btn" aria-label="' + esc(t('pos.scanBtn')) + '">' +
          window.UI.icon('camera', 20) +
          '<span>' + esc(t('pos.scanShort')) + '</span>' +
        '</button>' +
      '</div>';

    var matchedProducts = store.searchProducts(posUi.searchQuery);
    var resultsHtml = '';
    if (desktop || posUi.searchQuery.trim() !== '') {
      if (matchedProducts.length === 0) {
        resultsHtml =
          '<div class="card text-sm text-muted">' +
            esc(t('pos.noSearchResults', { query: posUi.searchQuery })) +
          '</div>';
      } else {
        var prodCards = '';
        for (var mp = 0; mp < matchedProducts.length; mp++) {
          var p = matchedProducts[mp];
          var sum = store.getProductSummary(p);
          var isAct = desktop && posUi.desktopPickerSlug === p.slug;
          var thumbInner = window.ProductArt.img(p.slug, (p.colors && p.colors[0]) || '', 0);
          var codeSmall = isOwner ? '<span class="text-xs text-muted" style="display:block;">' + esc(p.codePrefix) + '</span>' : '';
          prodCards +=
            '<button type="button" class="product-pick-card' + (isAct ? ' is-active' : '') + '" data-pos-pick-product="' + esc(p.slug) + '">' +
              '<span class="row-wrap" style="gap:12px;min-width:0;flex:1;">' +
                '<span class="product-thumb">' + thumbInner + '</span>' +
                '<span class="stack-xs" style="min-width:0;">' +
                  '<span class="font-bold" style="display:block;">' + esc(p.name) + '</span>' +
                  '<span class="text-xs text-muted" style="display:block;">' + esc(t('stock.totalPiecesLabel', { count: sum.totalPieces })) + '</span>' + codeSmall +
                '</span>' +
              '</span>' +
              '<span class="font-bold" style="color:var(--primary-ink);flex-shrink:0;">' + esc(store.formatMoney(p.priceCents)) + '</span>' +
            '</button>';
        }
        resultsHtml =
          '<div class="stack-xs">' +
            '<span class="text-xs font-bold text-muted">' + esc(t('pos.searchResultsLabel', { count: matchedProducts.length })) + '</span>' +
            '<div class="pos-results">' + prodCards + '</div>' +
          '</div>';
      }
    }

    if (desktop) {
      var leftPickerProduct = posUi.desktopPickerSlug ? store.getProductBySlug(posUi.desktopPickerSlug) : null;
      var leftContentHtml;
      if (leftPickerProduct) {
        if (!posUi.desktopColor || leftPickerProduct.colors.indexOf(posUi.desktopColor) === -1) {
          var def = getInitialGridSelection(leftPickerProduct);
          posUi.desktopColor = def.color;
          posUi.desktopSize = def.size;
        }
        leftContentHtml =
          '<div class="card card--highlight">' +
            buildGridPickerMarkup(leftPickerProduct, posUi.desktopColor, posUi.desktopSize, true) +
          '</div>';
      } else {
        leftContentHtml = resultsHtml;
      }

      container.innerHTML =
        '<div class="page-content page-content--wide">' +
          '<div class="pos-desktop-grid">' +
            '<div class="pos-col-left">' +
              searchHtml +
              '<div class="stack-xs">' +
                '<span class="text-xs font-bold text-muted">' + esc(t('pos.topSellersLabel')) + '</span>' +
                '<div class="chip-row">' + topSellerChips + '</div>' +
              '</div>' +
              leftContentHtml +
            '</div>' +
            '<div class="pos-col-right">' +
              buildCartColumnMarkup(calc, true) +
            '</div>' +
          '</div>' +
        '</div>';

      bindDesktopGridPickerEvents(container, leftPickerProduct);
    } else {
      container.innerHTML =
        '<div class="page-content page-content--has-sticky-cta pos-layout">' +
          searchHtml +
          '<div class="stack-xs">' +
            '<span class="text-xs font-bold text-muted">' + esc(t('pos.topSellersLabel')) + '</span>' +
            '<div class="chip-row">' + topSellerChips + '</div>' +
          '</div>' +
          resultsHtml +
          buildCartColumnMarkup(calc, false) +
        '</div>' +
        '<div class="sticky-cta-bar">' +
          '<div class="sticky-cta-bar__inner">' +
            '<button type="button" class="btn btn--primary btn--block" id="pos-pay-btn"' + ((calc.lines.length === 0 && !calc.isExchange) ? ' disabled' : '') + '>' +
              esc(formatPosPayButtonLabel(calc, false)) +
            '</button>' +
          '</div>' +
        '</div>';
    }

    bindPosInteractions(container, calc);

    if (posUi.shouldFocusSearch) {
      posUi.shouldFocusSearch = false;
      focusPosSearch();
      setTimeout(focusPosSearch, 0);
    }
  }

  function bindDesktopGridPickerEvents(container, product) {
    if (!product) return;
    var backBtn = document.getElementById('gp-back-products');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        posUi.desktopPickerSlug = null;
        renderPos(container);
        focusPosSearch();
      });
    }

    var colorBtns = container.querySelectorAll('[data-gp-color]');
    for (var i = 0; i < colorBtns.length; i++) {
      colorBtns[i].addEventListener('click', function () {
        posUi.desktopColor = this.getAttribute('data-gp-color');
        posUi.desktopSize = pickFirstAvailableSizeForColor(product, posUi.desktopColor);
        renderPos(container);
      });
    }

    var sizeBtns = container.querySelectorAll('[data-gp-size]');
    for (var j = 0; j < sizeBtns.length; j++) {
      sizeBtns[j].addEventListener('click', function () {
        if (this.disabled) return;
        posUi.desktopSize = this.getAttribute('data-gp-size');
        renderPos(container);
      });
    }

    var zeroBtns = container.querySelectorAll('[data-gp-sell-zero]');
    for (var z = 0; z < zeroBtns.length; z++) {
      zeroBtns[z].addEventListener('click', function () {
        var zSize = this.getAttribute('data-gp-sell-zero');
        tryAddVariantToCart(product, posUi.desktopColor, zSize, null, {
          clearSearch: true,
          focusSearch: true
        });
      });
    }

    var addBtn = document.getElementById('gp-add-btn');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        if (!posUi.desktopSize) return;
        tryAddVariantToCart(product, posUi.desktopColor, posUi.desktopSize, null, {
          clearSearch: true,
          focusSearch: true
        });
      });
    }
  }

  function bindPosInteractions(container, calc) {
    var store = window.LojumeStore;
    var t = window.t;

    var searchInput = document.getElementById('pos-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var caret = this.selectionStart;
        posUi.searchQuery = this.value;
        if (isDesktopViewport() && posUi.searchQuery.trim() !== '') {
          posUi.desktopPickerSlug = null;
        }
        renderPos(container);
        var nextInput = document.getElementById('pos-search-input');
        if (nextInput) {
          nextInput.focus();
          try { nextInput.setSelectionRange(caret, caret); } catch (e) {}
        }
      });

      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleSearchEnter(this.value, container);
        }
      });
    }

    var clearSearchBtn = document.getElementById('pos-search-clear');
    if (clearSearchBtn) {
      clearSearchBtn.addEventListener('click', function () {
        posUi.searchQuery = '';
        renderPos(container);
        focusPosSearch();
      });
    }

    var scanBtn = document.getElementById('pos-scan-btn');
    if (scanBtn) {
      scanBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/vender/escanear');
      });
    }

    var pickProductBtns = container.querySelectorAll('[data-pos-pick-product]');
    for (var i = 0; i < pickProductBtns.length; i++) {
      pickProductBtns[i].addEventListener('click', function () {
        openProductPicker(this.getAttribute('data-pos-pick-product'), container);
      });
    }

    var decBtns = container.querySelectorAll('[data-cart-dec]');
    for (var d = 0; d < decBtns.length; d++) {
      decBtns[d].addEventListener('click', function () {
        var id = this.getAttribute('data-cart-dec');
        for (var li = 0; li < calc.lines.length; li++) {
          if (calc.lines[li].id === id) {
            store.setCartLineQty(id, calc.lines[li].qty - 1);
            break;
          }
        }
      });
    }

    var incBtns = container.querySelectorAll('[data-cart-inc]');
    for (var inc = 0; inc < incBtns.length; inc++) {
      incBtns[inc].addEventListener('click', function () {
        var id = this.getAttribute('data-cart-inc');
        for (var li = 0; li < calc.lines.length; li++) {
          var cl = calc.lines[li];
          if (cl.id === id) {
            if (cl.qty >= cl.availableStock) {
              window.UI.confirmZeroStock(cl.productName, cl.color, cl.size, function () {
                store.setCartLineQty(id, cl.qty + 1);
              });
            } else {
              store.setCartLineQty(id, cl.qty + 1);
            }
            break;
          }
        }
      });
    }

    var removeBtns = container.querySelectorAll('[data-cart-remove]');
    for (var r = 0; r < removeBtns.length; r++) {
      removeBtns[r].addEventListener('click', function () {
        store.removeCartLine(this.getAttribute('data-cart-remove'));
        window.UI.toast(t('pos.removedToast'));
      });
    }

    var lineDiscBtns = container.querySelectorAll('[data-cart-disc]');
    for (var ld = 0; ld < lineDiscBtns.length; ld++) {
      lineDiscBtns[ld].addEventListener('click', function () {
        openDiscountSheet({ scope: 'item', lineId: this.getAttribute('data-cart-disc') });
      });
    }

    var clearCartBtn = document.getElementById('pos-clear-cart');
    if (clearCartBtn) {
      clearCartBtn.addEventListener('click', function () {
        store.clearCart();
      });
    }

    var cancelExchangeBtn = document.getElementById('pos-cancel-exchange');
    if (cancelExchangeBtn) {
      cancelExchangeBtn.addEventListener('click', function () {
        store.cancelCartExchange();
        window.UI.toast(t('pos.exchangeCancelledToast'));
      });
    }

    var custBtn = document.getElementById('pos-customer-btn');
    if (custBtn) {
      custBtn.addEventListener('click', function () {
        openCustomerSheet();
      });
    }

    var chBtns = container.querySelectorAll('[data-pos-channel]');
    for (var ch = 0; ch < chBtns.length; ch++) {
      chBtns[ch].addEventListener('click', function () {
        store.setCartChannel(this.getAttribute('data-pos-channel'));
      });
    }

    var discBtn = document.getElementById('pos-discount-btn');
    if (discBtn) {
      discBtn.addEventListener('click', function () {
        openDiscountSheet({ scope: 'total' });
      });
    }

    var payBtn = document.getElementById('pos-pay-btn');
    if (payBtn) {
      payBtn.addEventListener('click', function () {
        if (calc.lines.length === 0 && !calc.isExchange) return;
        resetCheckoutDraft(calc.totalCents);
        window.LojumeRouter.navigate('#/vender/pagamento');
      });
    }
  }

  /* ========================================================================
     S-15 Payment (Full screen on Mobile/Tablet; Right Side Panel on Desktop)
     ======================================================================== */
  function buildPaymentInnerMarkup(calc, isSidePanel) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    var sum = getPaymentSummary(calc.totalCents);
    var methods = [
      { id: 'dinheiro', icon: 'cash' },
      { id: 'pix', icon: 'pix' },
      { id: 'debito', icon: 'card' },
      { id: 'credito', icon: 'card' },
      { id: 'outro', icon: 'tag' }
    ];

    var methodButtonsHtml = '';
    for (var m = 0; m < methods.length; m++) {
      var mt = methods[m];
      methodButtonsHtml +=
        '<button type="button" class="method-btn' + (checkoutDraft.activeMethod === mt.id ? ' is-selected' : '') + '" data-pay-method="' + esc(mt.id) + '">' +
          window.UI.icon(mt.icon, 18) +
          '<span>' + esc(t('payment.methods.' + mt.id)) + '</span>' +
        '</button>';
    }

    var paymentsListHtml = '';
    if (checkoutDraft.payments.length > 0) {
      var rows = '';
      for (var p = 0; p < checkoutDraft.payments.length; p++) {
        var pay = checkoutDraft.payments[p];
        var label = pay.method === 'dinheiro'
          ? t('payment.cashReceivedLabel')
          : t('payment.methods.' + pay.method);
        rows +=
          '<div class="payment-row">' +
            '<div class="payment-row__method">' +
              '<span class="payment-row__icon">' + window.UI.icon('check', 16) + '</span>' +
              '<span class="payment-row__label">' + esc(label) + '</span>' +
            '</div>' +
            '<span class="payment-row__amount">' + esc(store.formatMoney(pay.amountCents)) + '</span>' +
            '<div class="payment-row__actions">' +
              '<button type="button" class="icon-btn" data-pay-edit="' + p + '" aria-label="' + esc(t('payment.editPayment')) + '">' + window.UI.icon('edit', 16) + '</button>' +
              '<button type="button" class="icon-btn" data-pay-remove="' + p + '" aria-label="' + esc(t('payment.removePayment')) + '">' + window.UI.icon('close', 16) + '</button>' +
            '</div>' +
          '</div>';
      }
      paymentsListHtml =
        '<div class="stack-xs">' +
          '<span class="field__label">' + esc(t('payment.addedPaymentsTitle')) + '</span>' +
          '<div class="list-card">' + rows + '</div>' +
        '</div>';
    }

    var hasCashInPayments = false;
    for (var cp = 0; cp < checkoutDraft.payments.length; cp++) {
      if (checkoutDraft.payments[cp].method === 'dinheiro') {
        hasCashInPayments = true;
        break;
      }
    }
    var involvesCashDrawer = hasCashInPayments || calc.refundCents > 0;
    var showCashClosedPrompt = !state.cashSession.isOpen && (
      involvesCashDrawer ||
      (calc.totalCents > 0 && checkoutDraft.activeMethod === 'dinheiro')
    );

    var statusBlockHtml;
    if (calc.isExchange && calc.refundCents > 0) {
      statusBlockHtml =
        '<div class="card stack-xs" style="background:var(--ok-bg);border-color:var(--ok-ink);color:var(--ok-ink);">' +
          '<div class="row-between">' +
            '<span class="row-wrap font-bold">' +
              window.UI.icon('cash', 18) +
              '<span>' + esc(t('payment.exchangeRefundBoxTitle', { amount: store.formatMoney(calc.refundCents) })) + '</span>' +
            '</span>' +
            '<span class="big-number">' + esc(store.formatMoney(calc.refundCents)) + '</span>' +
          '</div>' +
          '<p class="text-xs">' + esc(t('payment.exchangeRefundBoxDesc', { amount: store.formatMoney(calc.refundCents) })) + '</p>' +
        '</div>';
    } else if (calc.isExchange && calc.totalCents === 0) {
      statusBlockHtml =
        '<div class="card stack-xs" style="background:var(--ok-bg);border-color:var(--ok-ink);color:var(--ok-ink);">' +
          '<div class="row-wrap font-bold">' +
            window.UI.icon('check', 18) +
            '<span>' + esc(t('payment.exactPaidLabel')) + '</span>' +
          '</div>' +
          '<p class="text-sm">' + esc(t('payment.exchangeEvenNotice')) + '</p>' +
        '</div>';
    } else if (sum.remainingCents > 0) {
      statusBlockHtml =
        '<div class="card row-between" style="background:var(--warn-bg);border-color:var(--warn-ink);color:var(--warn-ink);">' +
          '<span class="row-wrap font-bold">' + window.UI.icon('clock', 18) + '<span>' + esc(t('payment.remainingLabel')) + '</span></span>' +
          '<span class="big-number">' + esc(store.formatMoney(sum.remainingCents)) + '</span>' +
        '</div>';
    } else if (sum.changeCents > 0) {
      statusBlockHtml =
        '<div class="card row-between" style="background:var(--ok-bg);border-color:var(--ok-ink);color:var(--ok-ink);">' +
          '<span class="row-wrap font-bold">' + window.UI.icon('check', 18) + '<span>' + esc(t('payment.changeLabel')) + '</span></span>' +
          '<span class="big-number">' + esc(store.formatMoney(sum.changeCents)) + '</span>' +
        '</div>';
    } else {
      statusBlockHtml =
        '<div class="card row-between" style="background:var(--ok-bg);border-color:var(--ok-ink);color:var(--ok-ink);">' +
          '<span class="row-wrap font-bold">' + window.UI.icon('check', 18) + '<span>' + esc(t('payment.exactPaidLabel')) + '</span></span>' +
          '<span class="big-number">' + esc(store.formatMoney(0)) + '</span>' +
        '</div>';
    }

    /* Inline cash opening prompt when cash session is closed and cash is used/refunded (S-40 inline) */
    var cashClosedPrompt = '';
    if (showCashClosedPrompt) {
      var yesterdayStr = store.formatMoney(state.yesterdayClosingCents || 15000);
      cashClosedPrompt =
        '<div class="card stack-sm" style="background:var(--warn-bg);border-color:var(--warn-ink);">' +
          '<div class="font-bold" style="color:var(--warn-ink);">' + esc(t('payment.cashClosedPromptTitle')) + '</div>' +
          '<p class="text-sm">' + esc(t('payment.cashClosedPromptDesc')) + '</p>' +
          '<div class="field">' +
            '<label class="field__label" for="pay-inline-open-input">' + esc(t('payment.cashClosedAmountLabel')) + '</label>' +
            '<input type="text" inputmode="decimal" class="input" id="pay-inline-open-input" value="' + esc(checkoutDraft.inlineOpeningStr) + '" autocomplete="off">' +
          '</div>' +
          '<div class="chip-row">' +
            '<button type="button" class="chip chip--outline" id="pay-inline-yesterday-btn">' +
              esc(t('payment.cashClosedYesterdayBtn', { amount: yesterdayStr })) +
            '</button>' +
          '</div>' +
          '<button type="button" class="btn btn--primary btn--sm btn--block" id="pay-open-cash-inline">' +
            esc(t('payment.cashClosedOpenBtn')) +
          '</button>' +
        '</div>';
    }

    var showMethodsSection = calc.totalCents > 0;
    var showKeypad = calc.totalCents > 0 && (sum.remainingCents > 0 || checkoutDraft.editingIndex !== -1);
    var keypadHtml = '';
    if (showKeypad) {
      var activeLabel = t('payment.methods.' + checkoutDraft.activeMethod);
      var parsedPreview = store.parseMoneyInput(checkoutDraft.keypadStr);
      var quickCashRow = '';
      if (checkoutDraft.activeMethod === 'dinheiro') {
        quickCashRow =
          '<div class="chip-row">' +
            '<button type="button" class="chip chip--outline" data-pay-quick="50,00">' + esc(t('payment.quickCash50')) + '</button>' +
            '<button type="button" class="chip chip--outline" data-pay-quick="100,00">' + esc(t('payment.quickCash100')) + '</button>' +
            '<button type="button" class="chip chip--outline" data-pay-quick="200,00">' + esc(t('payment.quickCash200')) + '</button>' +
          '</div>';
      }

      var baseRemainingForEdit = sum.remainingCents;
      if (checkoutDraft.editingIndex !== -1 && checkoutDraft.payments[checkoutDraft.editingIndex]) {
        baseRemainingForEdit += checkoutDraft.payments[checkoutDraft.editingIndex].amountCents;
      }

      keypadHtml =
        '<div class="keypad-box">' +
          '<div class="row-between">' +
            '<span class="font-bold text-sm">' + esc(t('payment.keypadLabel', { method: activeLabel })) + '</span>' +
            (baseRemainingForEdit > 0
              ? '<button type="button" class="chip" style="min-height:34px;padding:4px 12px;font-size:12px;" id="pay-fill-remaining">' +
                  esc(t('payment.useRemainingBtn', { amount: store.formatMoney(baseRemainingForEdit) })) +
                '</button>'
              : '') +
          '</div>' +

          '<div class="keypad-display">' +
            '<span class="text-muted font-bold">R$</span>' +
            '<input type="text" inputmode="decimal" class="input" id="pay-amount-input" ' +
              'style="border:none;outline:none;text-align:right;font-size:24px;font-weight:700;padding:0;min-height:36px;" ' +
              'value="' + esc(checkoutDraft.keypadStr) + '" aria-label="' + esc(t('payment.keypadLabel', { method: activeLabel })) + '">' +
          '</div>' +

          (checkoutDraft.errorMsg
            ? '<div class="field__error">' + window.UI.icon('alert', 15) + '<span>' + esc(checkoutDraft.errorMsg) + '</span></div>'
            : '') +

          quickCashRow +

          '<div class="keypad-grid">' +
            '<button type="button" class="keypad-key" data-kp-key="1">1</button>' +
            '<button type="button" class="keypad-key" data-kp-key="2">2</button>' +
            '<button type="button" class="keypad-key" data-kp-key="3">3</button>' +
            '<button type="button" class="keypad-key" data-kp-key="4">4</button>' +
            '<button type="button" class="keypad-key" data-kp-key="5">5</button>' +
            '<button type="button" class="keypad-key" data-kp-key="6">6</button>' +
            '<button type="button" class="keypad-key" data-kp-key="7">7</button>' +
            '<button type="button" class="keypad-key" data-kp-key="8">8</button>' +
            '<button type="button" class="keypad-key" data-kp-key="9">9</button>' +
            '<button type="button" class="keypad-key" data-kp-key=",">,</button>' +
            '<button type="button" class="keypad-key" data-kp-key="0">0</button>' +
            '<button type="button" class="keypad-key" data-kp-key="BACK" aria-label="' + esc(t('payment.backspaceAria')) + '">⌫</button>' +
          '</div>' +

          '<div class="row-between" style="gap:8px;">' +
            '<button type="button" class="btn btn--secondary btn--sm" id="pay-clear-key">' + esc(t('payment.clearKey')) + '</button>' +
            '<button type="button" class="btn btn--primary" style="flex:1;" id="pay-confirm-method">' +
              esc(t('payment.addPaymentBtn', { method: activeLabel })) +
              (parsedPreview > 0 ? ' (' + esc(store.formatMoney(parsedPreview)) + ')' : '') +
            '</button>' +
          '</div>' +
        '</div>';
    }

    var blockedByClosedCash = involvesCashDrawer && !state.cashSession.isOpen;
    var canFinalize = sum.remainingCents === 0 && (calc.lines.length > 0 || calc.isExchange) && !blockedByClosedCash;
    var finalizeLabel = calc.isExchange ? t('payment.finalizeExchangeBtn') : t('payment.finalizeBtn');
    var headerBlock = isSidePanel
      ? '<div class="row-between">' +
          '<h2 style="font-size:22px;">' + esc(calc.isExchange ? t('payment.exchangeTitle') : t('payment.title')) + '</h2>' +
          '<button type="button" class="btn btn--secondary btn--sm" id="pay-back-cart">' +
            esc(t('payment.backToCart')) +
          '</button>' +
        '</div>'
      : '';

    var finalizeInlineBtn = isSidePanel
      ? '<button type="button" class="btn btn--primary btn--block" id="pay-finalize-btn" style="min-height:54px;font-size:17px;"' + (!canFinalize ? ' disabled' : '') + '>' +
          esc(finalizeLabel) +
        '</button>'
      : '';

    return (
      '<div class="stack-md">' +
        headerBlock +
        '<div class="card stack-xs">' +
          (calc.isExchange
            ? '<div class="row-between text-sm">' +
                '<span class="text-muted">' + esc(t('payment.exchangeCreditApplied')) + '</span>' +
                '<span class="font-bold" style="color:var(--primary-ink);">−' + esc(store.formatMoney(calc.exchangeCreditCents)) + '</span>' +
              '</div>'
            : '') +
          '<div class="row-between">' +
            '<span class="font-bold text-muted">' + esc(calc.isExchange ? t('payment.exchangeDiffToPay') : t('payment.totalToPay')) + '</span>' +
            '<span class="big-number">' + esc(store.formatMoney(calc.totalCents)) + '</span>' +
          '</div>' +
        '</div>' +

        paymentsListHtml +
        statusBlockHtml +

        (showMethodsSection
          ? '<div class="stack-xs">' +
              '<span class="field__label">' + esc(t('payment.methodsLabel')) + '</span>' +
              '<div class="method-grid">' + methodButtonsHtml + '</div>' +
            '</div>'
          : '') +

        cashClosedPrompt +
        keypadHtml +
        finalizeInlineBtn +
      '</div>'
    );
  }

  function bindPaymentEvents(rootEl, calc, rerenderFn) {
    var store = window.LojumeStore;
    var t = window.t;

    function getEditableRemaining() {
      var sum = getPaymentSummary(calc.totalCents);
      var rem = sum.remainingCents;
      if (checkoutDraft.editingIndex !== -1 && checkoutDraft.payments[checkoutDraft.editingIndex]) {
        rem += checkoutDraft.payments[checkoutDraft.editingIndex].amountCents;
      }
      return rem;
    }

    function commitMethodPayment() {
      var amountCents = store.parseMoneyInput(checkoutDraft.keypadStr);
      if (amountCents <= 0) {
        checkoutDraft.errorMsg = t('payment.invalidAmountError');
        rerenderFn();
        return;
      }
      var maxNonCash = getEditableRemaining();
      if (checkoutDraft.activeMethod !== 'dinheiro' && amountCents > maxNonCash) {
        checkoutDraft.errorMsg = t('payment.overpayNonCashError', { max: store.formatMoney(maxNonCash) });
        rerenderFn();
        return;
      }

      if (checkoutDraft.editingIndex !== -1) {
        checkoutDraft.payments[checkoutDraft.editingIndex] = {
          method: checkoutDraft.activeMethod,
          amountCents: amountCents
        };
        checkoutDraft.editingIndex = -1;
      } else {
        checkoutDraft.payments.push({
          method: checkoutDraft.activeMethod,
          amountCents: amountCents
        });
      }

      checkoutDraft.errorMsg = '';
      var nextSum = getPaymentSummary(calc.totalCents);
      checkoutDraft.keypadStr = nextSum.remainingCents > 0 ? store.formatDecimal(nextSum.remainingCents) : '';
      checkoutDraft.isSuggested = true;
      rerenderFn();
    }

    var backCartBtn = rootEl.querySelector('#pay-back-cart');
    if (backCartBtn) {
      backCartBtn.addEventListener('click', function () {
        window.UI.closeModal();
        window.LojumeRouter.navigate('#/vender');
      });
    }

    var methodBtns = rootEl.querySelectorAll('[data-pay-method]');
    for (var i = 0; i < methodBtns.length; i++) {
      methodBtns[i].addEventListener('click', function () {
        checkoutDraft.activeMethod = this.getAttribute('data-pay-method');
        checkoutDraft.editingIndex = -1;
        checkoutDraft.errorMsg = '';
        var rem = getPaymentSummary(calc.totalCents).remainingCents;
        checkoutDraft.keypadStr = rem > 0 ? store.formatDecimal(rem) : '';
        checkoutDraft.isSuggested = true;
        rerenderFn();
      });
    }

    var quickBtns = rootEl.querySelectorAll('[data-pay-quick]');
    for (var q = 0; q < quickBtns.length; q++) {
      quickBtns[q].addEventListener('click', function () {
        checkoutDraft.keypadStr = this.getAttribute('data-pay-quick');
        checkoutDraft.isSuggested = false;
        checkoutDraft.errorMsg = '';
        rerenderFn();
      });
    }

    var fillRemBtn = rootEl.querySelector('#pay-fill-remaining');
    if (fillRemBtn) {
      fillRemBtn.addEventListener('click', function () {
        checkoutDraft.keypadStr = store.formatDecimal(getEditableRemaining());
        checkoutDraft.isSuggested = false;
        checkoutDraft.errorMsg = '';
        rerenderFn();
      });
    }

    var kpKeys = rootEl.querySelectorAll('[data-kp-key]');
    for (var k = 0; k < kpKeys.length; k++) {
      kpKeys[k].addEventListener('click', function () {
        var key = this.getAttribute('data-kp-key');
        checkoutDraft.errorMsg = '';
        if (key === 'BACK') {
          if (checkoutDraft.isSuggested) {
            checkoutDraft.keypadStr = '';
            checkoutDraft.isSuggested = false;
          } else {
            checkoutDraft.keypadStr = checkoutDraft.keypadStr.slice(0, -1);
          }
        } else if (key === ',') {
          if (checkoutDraft.isSuggested) {
            checkoutDraft.keypadStr = '0,';
            checkoutDraft.isSuggested = false;
          } else if (checkoutDraft.keypadStr.indexOf(',') === -1) {
            checkoutDraft.keypadStr = (checkoutDraft.keypadStr || '0') + ',';
          }
        } else {
          if (checkoutDraft.isSuggested) {
            checkoutDraft.keypadStr = key;
            checkoutDraft.isSuggested = false;
          } else {
            var commaIdx = checkoutDraft.keypadStr.indexOf(',');
            if (commaIdx !== -1 && checkoutDraft.keypadStr.length - commaIdx > 2) {
              return;
            }
            checkoutDraft.keypadStr += key;
          }
        }
        rerenderFn();
      });
    }

    var amountInput = rootEl.querySelector('#pay-amount-input');
    if (amountInput) {
      amountInput.addEventListener('input', function () {
        checkoutDraft.keypadStr = this.value;
        checkoutDraft.isSuggested = false;
        checkoutDraft.errorMsg = '';
      });
      amountInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitMethodPayment();
        }
      });
    }

    var clearKeyBtn = rootEl.querySelector('#pay-clear-key');
    if (clearKeyBtn) {
      clearKeyBtn.addEventListener('click', function () {
        checkoutDraft.keypadStr = '';
        checkoutDraft.isSuggested = false;
        checkoutDraft.errorMsg = '';
        rerenderFn();
      });
    }

    var confirmMethodBtn = rootEl.querySelector('#pay-confirm-method');
    if (confirmMethodBtn) {
      confirmMethodBtn.addEventListener('click', commitMethodPayment);
    }

    var removePayBtns = rootEl.querySelectorAll('[data-pay-remove]');
    for (var rp = 0; rp < removePayBtns.length; rp++) {
      removePayBtns[rp].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-pay-remove'), 10);
        checkoutDraft.payments.splice(idx, 1);
        checkoutDraft.editingIndex = -1;
        checkoutDraft.errorMsg = '';
        var rem = getPaymentSummary(calc.totalCents).remainingCents;
        checkoutDraft.keypadStr = rem > 0 ? store.formatDecimal(rem) : '';
        checkoutDraft.isSuggested = true;
        rerenderFn();
      });
    }

    var editPayBtns = rootEl.querySelectorAll('[data-pay-edit]');
    for (var ep = 0; ep < editPayBtns.length; ep++) {
      editPayBtns[ep].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-pay-edit'), 10);
        var target = checkoutDraft.payments[idx];
        if (!target) return;
        checkoutDraft.editingIndex = idx;
        checkoutDraft.activeMethod = target.method;
        checkoutDraft.keypadStr = store.formatDecimal(target.amountCents);
        checkoutDraft.isSuggested = true;
        checkoutDraft.errorMsg = '';
        rerenderFn();
      });
    }

    var inlineOpenInput = rootEl.querySelector('#pay-inline-open-input');
    if (inlineOpenInput) {
      inlineOpenInput.addEventListener('input', function () {
        checkoutDraft.inlineOpeningStr = this.value;
      });
    }

    var inlineYesterdayBtn = rootEl.querySelector('#pay-inline-yesterday-btn');
    if (inlineYesterdayBtn) {
      inlineYesterdayBtn.addEventListener('click', function () {
        var yc = store.getState().yesterdayClosingCents || 15000;
        checkoutDraft.inlineOpeningStr = store.formatDecimal(yc);
        rerenderFn();
      });
    }

    var openCashInline = rootEl.querySelector('#pay-open-cash-inline');
    if (openCashInline) {
      openCashInline.addEventListener('click', function () {
        var openCents = store.parseMoneyInput(checkoutDraft.inlineOpeningStr);
        store.openCashSession(openCents);
        window.UI.toast(t('payment.cashOpenedInlineToast', { amount: store.formatMoney(openCents) }), 'ok');
        rerenderFn();
      });
    }

    var finalizeBtn = document.getElementById('pay-finalize-btn');
    if (finalizeBtn) {
      finalizeBtn.addEventListener('click', function () {
        var checkSum = getPaymentSummary(calc.totalCents);
        if (checkSum.remainingCents !== 0 || (calc.lines.length === 0 && !calc.isExchange)) return;
        var hasCash = calc.refundCents > 0;
        for (var pIdx = 0; pIdx < checkoutDraft.payments.length; pIdx++) {
          if (checkoutDraft.payments[pIdx].method === 'dinheiro') hasCash = true;
        }
        if (hasCash && !store.getState().cashSession.isOpen) {
          rerenderFn();
          return;
        }
        var completedSale = store.completeSale(checkoutDraft.payments);
        if (!completedSale) return;
        resetCheckoutDraft(0);
        window.UI.closeModal();
        window.LojumeRouter.navigate('#/venda-concluida/' + encodeURIComponent(completedSale.id));
      });
    }
  }

  function renderPaymentScreen(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var calc = store.calculateCart(state.cart);
    var esc = window.UI.esc;
    var t = window.t;

    if (calc.lines.length === 0 && !calc.isExchange) {
      window.UI.closeModal();
      window.LojumeRouter.navigate('#/vender', true);
      return;
    }

    ensureCheckoutDraft(calc.totalCents);

    if (isDesktopViewport()) {
      /* S-18 requirement: Payment opens as a right side panel over the 2-column POS */
      renderPos(container);

      var renderSidePanel = function () {
        var freshCalc = store.calculateCart(store.getState().cart);
        var panelHtml = buildPaymentInnerMarkup(freshCalc, true);
        var box = window.UI.openModal(panelHtml, {
          variant: 'side',
          onRequestClose: function () {
            window.UI.closeModal();
            window.LojumeRouter.navigate('#/vender');
          }
        });
        if (box) {
          bindPaymentEvents(box, freshCalc, renderSidePanel);
        }
      };

      renderSidePanel();
      return;
    }

    /* Mobile / Tablet (< 1280px): dedicated full screen with fixed bottom Finalizar venda CTA */
    window.UI.closeModal();
    var sum = getPaymentSummary(calc.totalCents);
    var hasCashPay = calc.refundCents > 0;
    for (var cp = 0; cp < checkoutDraft.payments.length; cp++) {
      if (checkoutDraft.payments[cp].method === 'dinheiro') hasCashPay = true;
    }
    var canFinalize = sum.remainingCents === 0 &&
      (calc.lines.length > 0 || calc.isExchange) &&
      !(hasCashPay && !state.cashSession.isOpen);

    container.innerHTML =
      '<div class="page-content page-content--has-sticky-cta">' +
        buildPaymentInnerMarkup(calc, false) +
      '</div>' +
      '<div class="sticky-cta-bar">' +
        '<div class="sticky-cta-bar__inner">' +
          '<button type="button" class="btn btn--primary btn--block" id="pay-finalize-btn"' + (!canFinalize ? ' disabled' : '') + '>' +
            esc(calc.isExchange ? t('payment.finalizeExchangeBtn') : t('payment.finalizeBtn')) +
          '</button>' +
        '</div>' +
      '</div>';

    bindPaymentEvents(container, calc, function () {
      renderPaymentScreen(container);
    });
  }

  /* Keyboard shortcuts handler invoked by app.js (F2 focus search, F8 pay) */
  function handlePosShortcuts(e) {
    var cur = window.LojumeRouter.getCurrent();
    if (!cur) return;

    if (e.key === 'F2') {
      e.preventDefault();
      if (cur.path !== '/vender') {
        window.UI.closeModal();
        window.LojumeRouter.navigate('#/vender');
        setTimeout(focusPosSearch, 40);
      } else {
        focusPosSearch();
      }
      return;
    }

    if (e.key === 'F8') {
      if (cur.path === '/vender') {
        var calc = window.LojumeStore.calculateCart();
        if (calc.lines.length > 0 || calc.isExchange) {
          e.preventDefault();
          resetCheckoutDraft(calc.totalCents);
          window.LojumeRouter.navigate('#/vender/pagamento');
        }
      }
    }
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderPos = renderPos;
  window.LojumeScreens.renderCameraScanScreen = renderCameraScanScreen;
  window.LojumeScreens.renderPaymentScreen = renderPaymentScreen;
  window.LojumeScreens.focusPosSearch = focusPosSearch;
  window.LojumeScreens.handlePosShortcuts = handlePosShortcuts;
})();
