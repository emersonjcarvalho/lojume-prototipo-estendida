/* S-50 Customers list (#/clientes) and S-51 Customer profile (#/clientes/:id) incl. WhatsApp message sheet (FL-08) */
(function () {
  'use strict';

  var customersUi = {
    query: ''
  };

  function getInitials(name) {
    var parts = String(name || '').trim().split(/\s+/);
    var first = parts[0] ? parts[0].charAt(0) : '';
    var second = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (first + second).toUpperCase();
  }

  function isInformed(val) {
    return Boolean(val) && val !== '—';
  }

  function buildListRowsHtml(list) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;

    if (list.length === 0) {
      return (
        '<div class="empty-state">' +
          '<div class="empty-state__icon">' + window.UI.icon('user', 24) + '</div>' +
          '<p class="text-muted">' + esc(t('customersScreen.emptySearch', { query: customersUi.query })) + '</p>' +
        '</div>'
      );
    }

    var rows = '';
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var profile = store.getCustomerProfile(c.id);
      var lastLabel = profile ? profile.lastPurchaseLabel : c.lastPurchase;
      var metaParts = [c.phone];
      if (isInformed(c.instagram)) metaParts.push(c.instagram);
      rows +=
        '<button type="button" class="list-item list-item--clickable" data-customer-id="' + esc(c.id) + '">' +
          '<span class="row-wrap" style="gap:12px;min-width:0;flex:1;flex-wrap:nowrap;">' +
            '<span class="avatar avatar--primary" style="flex-shrink:0;">' + esc(getInitials(c.name)) + '</span>' +
            '<span class="stack-xs" style="min-width:0;">' +
              '<span class="font-bold" style="font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(c.name) + '</span>' +
              '<span class="text-sm text-muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(metaParts.join(' · ')) + '</span>' +
              '<span class="text-xs text-muted">' +
                esc(t('customersScreen.lastPurchaseMeta', { date: lastLabel || '—' })) +
                (isInformed(c.sizes) ? ' · ' + esc(t('customersScreen.sizesTag', { sizes: c.sizes })) : '') +
              '</span>' +
            '</span>' +
          '</span>' +
          '<span class="text-muted" style="flex-shrink:0;">' + window.UI.icon('chevronRight', 18) + '</span>' +
        '</button>';
    }
    return '<div class="list-card">' + rows + '</div>';
  }

  function bindListRows(root) {
    var rowEls = root.querySelectorAll('[data-customer-id]');
    for (var i = 0; i < rowEls.length; i++) {
      rowEls[i].addEventListener('click', function () {
        window.LojumeRouter.navigate('#/clientes/' + encodeURIComponent(this.getAttribute('data-customer-id')));
      });
    }
  }

  /* S-50 */
  function renderCustomers(container) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;

    var list = store.searchCustomers(customersUi.query);

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
          '<div class="text-sm font-bold text-muted" id="customers-count">' +
            esc(t('customersScreen.countSummary', { count: list.length })) +
          '</div>' +
          '<button type="button" class="btn btn--soft btn--sm" id="customers-new-btn">' +
            window.UI.icon('plus', 16) +
            '<span>' + esc(t('customersScreen.newCustomerBtn')) + '</span>' +
          '</button>' +
        '</div>' +

        '<div class="search-box">' +
          '<div class="search-box__field">' +
            '<span class="search-box__icon">' + window.UI.icon('search', 18) + '</span>' +
            '<input type="search" class="input search-box__input" id="customers-search-input" ' +
              'placeholder="' + esc(t('customersScreen.searchPlaceholder')) + '" value="' + esc(customersUi.query) + '" autocomplete="off">' +
            '<button type="button" class="search-box__clear" id="customers-search-clear" ' +
              'aria-label="' + esc(t('pos.clearSearch')) + '"' + (customersUi.query ? '' : ' hidden') + '>' +
              window.UI.icon('close', 16) +
            '</button>' +
          '</div>' +
        '</div>' +

        '<div id="customers-list">' + buildListRowsHtml(list) + '</div>' +
      '</div>';

    var listEl = document.getElementById('customers-list');
    var countEl = document.getElementById('customers-count');
    var clearBtn = document.getElementById('customers-search-clear');
    var searchInput = document.getElementById('customers-search-input');

    function refreshList() {
      var next = store.searchCustomers(customersUi.query);
      if (listEl) {
        listEl.innerHTML = buildListRowsHtml(next);
        bindListRows(listEl);
      }
      if (countEl) countEl.textContent = t('customersScreen.countSummary', { count: next.length });
      if (clearBtn) clearBtn.hidden = !customersUi.query;
    }

    if (listEl) bindListRows(listEl);

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        customersUi.query = this.value;
        refreshList();
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        customersUi.query = '';
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        refreshList();
      });
    }

    var newBtn = document.getElementById('customers-new-btn');
    if (newBtn) {
      newBtn.addEventListener('click', function () {
        openCustomerFormSheet(null, function (saved) {
          if (saved) {
            window.LojumeRouter.navigate('#/clientes/' + encodeURIComponent(saved.id));
          }
        });
      });
    }
  }

  /* Create / edit customer sheet */
  function openCustomerFormSheet(customer, onSaved) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;
    var isEdit = Boolean(customer);

    var draft = {
      name: customer ? customer.name : '',
      phone: customer ? customer.phone : '',
      instagram: customer && isInformed(customer.instagram) ? customer.instagram : '',
      birthday: customer && isInformed(customer.birthday) ? customer.birthday : '',
      sizes: customer && isInformed(customer.sizes) ? customer.sizes : '',
      nameError: '',
      phoneError: ''
    };

    function fieldHtml(id, labelKey, value, placeholder, extraAttrs) {
      return (
        '<div class="field">' +
          '<label class="field__label" for="' + id + '">' + esc(t(labelKey)) + '</label>' +
          '<input type="text" class="input" id="' + id + '" value="' + esc(value) + '" ' +
            'placeholder="' + esc(placeholder) + '" autocomplete="off" ' + (extraAttrs || '') + '>' +
        '</div>'
      );
    }

    var html =
      '<div class="row-between">' +
        '<h3 style="font-size:20px;">' + esc(t(isEdit ? 'customersScreen.formEditTitle' : 'customersScreen.formNewTitle')) + '</h3>' +
        '<button type="button" class="icon-btn" id="cform-close" aria-label="' + esc(t('nav.close')) + '">' + window.UI.icon('close', 20) + '</button>' +
      '</div>' +
      '<div class="field">' +
        '<label class="field__label" for="cform-name">' + esc(t('customer.nameLabel')) + '</label>' +
        '<input type="text" class="input" id="cform-name" value="' + esc(draft.name) + '" placeholder="' + esc(t('customer.namePlaceholder')) + '" autocomplete="off">' +
        '<div class="field__error" id="cform-name-error" hidden></div>' +
      '</div>' +
      '<div class="field">' +
        '<label class="field__label" for="cform-phone">' + esc(t('customer.phoneLabel')) + '</label>' +
        '<input type="tel" inputmode="tel" class="input" id="cform-phone" value="' + esc(draft.phone) + '" placeholder="' + esc(t('customer.phonePlaceholder')) + '" autocomplete="off">' +
        '<div class="field__error" id="cform-phone-error" hidden></div>' +
      '</div>' +
      fieldHtml('cform-instagram', 'customersScreen.instagramField', draft.instagram, t('customersScreen.formInstagramPlaceholder')) +
      fieldHtml('cform-birthday', 'customersScreen.birthdayField', draft.birthday, t('customersScreen.formBirthdayPlaceholder')) +
      fieldHtml('cform-sizes', 'customersScreen.usualSizesField', draft.sizes, t('customersScreen.formSizesPlaceholder')) +
      '<button type="button" class="btn btn--primary btn--block" id="cform-save">' + esc(t('customersScreen.formSaveBtn')) + '</button>';

    var box = window.UI.openModal(html, { variant: 'sheet' });
    if (!box) return;

    function showError(id, msg) {
      var el = document.getElementById(id);
      if (!el) return;
      if (msg) {
        el.hidden = false;
        el.innerHTML = window.UI.icon('alert', 14) + '<span>' + esc(msg) + '</span>';
      } else {
        el.hidden = true;
        el.innerHTML = '';
      }
    }

    var phoneInput = document.getElementById('cform-phone');
    if (phoneInput) {
      phoneInput.addEventListener('input', function () {
        this.value = store.formatPhoneMask(this.value);
        showError('cform-phone-error', '');
      });
    }

    document.getElementById('cform-close').addEventListener('click', window.UI.closeModal);

    document.getElementById('cform-save').addEventListener('click', function () {
      var name = document.getElementById('cform-name').value.trim();
      var phone = document.getElementById('cform-phone').value;
      var digits = store.extractDigits(phone);
      var hasError = false;
      if (!name) {
        showError('cform-name-error', t('customer.nameRequired'));
        hasError = true;
      } else {
        showError('cform-name-error', '');
      }
      if (digits.length < 10 || digits.length > 11) {
        showError('cform-phone-error', t('customer.phoneInvalid'));
        hasError = true;
      } else {
        showError('cform-phone-error', '');
      }
      if (hasError) return;

      var existingByPhone = store.findCustomerByPhone(digits);
      if (existingByPhone && (!customer || existingByPhone.id !== customer.id)) {
        showError('cform-phone-error', t('customersScreen.phoneInUse', { name: existingByPhone.name }));
        return;
      }

      var saved = store.saveCustomerDetails({
        id: customer ? customer.id : null,
        name: name,
        phone: digits,
        instagram: document.getElementById('cform-instagram').value,
        birthday: document.getElementById('cform-birthday').value,
        sizes: document.getElementById('cform-sizes').value
      });
      window.UI.closeModal();
      if (saved) {
        window.UI.toast(t('customersScreen.formSavedToast', { name: saved.name }), 'ok');
      }
      if (typeof onSaved === 'function') onSaved(saved);
    });

    var nameInput = document.getElementById('cform-name');
    if (nameInput) nameInput.focus();
  }

  /* FL-08 WhatsApp message sheet (editable, fake send) */
  function openWhatsappSheet(profile) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;
    var c = profile.customer;

    function buildNewArrivalText() {
      if (profile.preferredSize) {
        return t('customersScreen.whatsappPrefillWithSize', { firstName: profile.firstName, size: profile.preferredSize });
      }
      return t('customersScreen.whatsappPrefillGeneric', { firstName: profile.firstName });
    }

    function buildThanksText() {
      return t('customersScreen.whatsappTemplateThanksBody', {
        firstName: profile.firstName,
        store: store.getStoreInfo().name
      });
    }

    var html =
      '<div class="row-between">' +
        '<h3 style="font-size:20px;">' + esc(t('customersScreen.whatsappSheetTitle', { name: c.name })) + '</h3>' +
        '<button type="button" class="icon-btn" id="wa-close" aria-label="' + esc(t('nav.close')) + '">' + window.UI.icon('close', 20) + '</button>' +
      '</div>' +
      '<p class="text-sm text-muted">' + esc(t('customersScreen.whatsappRecipientMeta', { name: c.name, phone: c.phone })) + '</p>' +
      '<div class="chip-row">' +
        '<button type="button" class="chip" id="wa-tpl-arrival">' + esc(t('customersScreen.whatsappTemplateNewArrival')) + '</button>' +
        '<button type="button" class="chip" id="wa-tpl-thanks">' + esc(t('customersScreen.whatsappTemplateThanks')) + '</button>' +
      '</div>' +
      '<div class="field">' +
        '<label class="field__label" for="wa-message">' + esc(t('customersScreen.whatsappMessageLabel')) + '</label>' +
        '<textarea class="input" id="wa-message" rows="4" style="resize:vertical;min-height:110px;">' + esc(buildNewArrivalText()) + '</textarea>' +
      '</div>' +
      '<button type="button" class="btn btn--primary btn--block" id="wa-send">' +
        window.UI.icon('chat', 18) +
        '<span>' + esc(t('customersScreen.whatsappSendBtn')) + '</span>' +
      '</button>';

    var box = window.UI.openModal(html, { variant: 'sheet' });
    if (!box) return;

    var msgEl = document.getElementById('wa-message');
    document.getElementById('wa-close').addEventListener('click', window.UI.closeModal);
    document.getElementById('wa-tpl-arrival').addEventListener('click', function () {
      msgEl.value = buildNewArrivalText();
      msgEl.focus();
    });
    document.getElementById('wa-tpl-thanks').addEventListener('click', function () {
      msgEl.value = buildThanksText();
      msgEl.focus();
    });
    document.getElementById('wa-send').addEventListener('click', function () {
      if (!msgEl.value.trim()) {
        msgEl.focus();
        return;
      }
      window.UI.closeModal();
      window.UI.toast(t('customersScreen.whatsappSentToast', { name: c.name }), 'ok');
    });
  }

  /* S-51 */
  function renderCustomerProfile(container, params) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;

    var profile = store.getCustomerProfile(params.id);
    if (!profile) {
      container.innerHTML =
        '<div class="page-content stack-md">' +
          '<div class="empty-state">' +
            '<div class="empty-state__icon">' + window.UI.icon('user', 24) + '</div>' +
            '<p class="text-muted">' + esc(t('customersScreen.notFound')) + '</p>' +
            '<button type="button" class="btn btn--secondary" id="cprofile-back-list">' + esc(t('customersScreen.title')) + '</button>' +
          '</div>' +
        '</div>';
      var backList = document.getElementById('cprofile-back-list');
      if (backList) {
        backList.addEventListener('click', function () {
          window.LojumeRouter.navigate('#/clientes');
        });
      }
      return;
    }

    var c = profile.customer;
    var notInformed = t('customersScreen.notInformed');

    function infoRow(label, value) {
      return (
        '<div class="row-between" style="gap:12px;align-items:flex-start;">' +
          '<span class="text-sm text-muted">' + esc(label) + '</span>' +
          '<span class="font-bold text-sm" style="text-align:right;overflow-wrap:anywhere;">' + esc(isInformed(value) ? value : notInformed) + '</span>' +
        '</div>'
      );
    }

    var historyHtml = '';
    if (profile.history.length === 0) {
      historyHtml = '<p class="text-sm text-muted">' + esc(t('customersScreen.emptyHistory')) + '</p>';
    } else {
      var rows = '';
      for (var i = 0; i < profile.history.length; i++) {
        var h = profile.history[i];
        var inner =
          '<div class="stack-xs" style="min-width:0;flex:1;">' +
            '<div class="row-wrap">' +
              '<span class="font-bold">' + esc(h.number) + '</span>' +
              '<span class="text-xs text-muted">' + esc(h.dateStr) + '</span>' +
            '</div>' +
            '<span class="text-sm text-muted" style="overflow-wrap:anywhere;">' + esc(h.itemsSummary) + '</span>' +
          '</div>' +
          '<span class="font-bold" style="flex-shrink:0;">' + esc(store.formatMoney(h.totalCents)) + '</span>';
        if (h.isLiveSale && h.saleId) {
          rows += '<button type="button" class="list-item list-item--clickable" data-history-sale="' + esc(h.saleId) + '">' + inner + '</button>';
        } else {
          rows += '<div class="list-item">' + inner + '</div>';
        }
      }
      historyHtml = '<div class="list-card">' + rows + '</div>';
    }

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="card stack-md">' +
          '<div class="row-wrap" style="gap:14px;flex-wrap:nowrap;">' +
            '<span class="avatar avatar--primary" style="flex-shrink:0;">' + esc(getInitials(c.name)) + '</span>' +
            '<div class="stack-xs" style="min-width:0;">' +
              '<h1 style="font-size:22px;overflow-wrap:anywhere;">' + esc(c.name) + '</h1>' +
              '<span class="text-sm text-muted">' + esc(t('customersScreen.lastPurchaseMeta', { date: profile.lastPurchaseLabel || '—' })) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="stack-sm">' +
            infoRow(t('customersScreen.whatsappField'), c.phone) +
            infoRow(t('customersScreen.instagramField'), c.instagram) +
            infoRow(t('customersScreen.birthdayField'), c.birthday) +
            infoRow(t('customersScreen.usualSizesField'), c.sizes) +
          '</div>' +
          '<button type="button" class="btn btn--secondary btn--sm btn--block" id="cprofile-edit-btn">' +
            window.UI.icon('edit', 16) +
            '<span>' + esc(t('customersScreen.editCustomerBtn')) + '</span>' +
          '</button>' +
        '</div>' +

        '<div class="shortcut-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">' +
          '<div class="card card--surface stack-xs">' +
            '<span class="text-xs text-muted">' + esc(t('customersScreen.totalSpentLabel')) + '</span>' +
            '<span class="font-bold" style="font-size:17px;" id="cprofile-total">' + esc(store.formatMoney(profile.totalSpentCents)) + '</span>' +
          '</div>' +
          '<div class="card card--surface stack-xs">' +
            '<span class="text-xs text-muted">' + esc(t('customersScreen.lastPurchaseLabel')) + '</span>' +
            '<span class="font-bold" style="font-size:17px;">' + esc(profile.lastPurchaseLabel || '—') + '</span>' +
          '</div>' +
          '<div class="card card--surface stack-xs">' +
            '<span class="text-xs text-muted">' + esc(t('customersScreen.purchasesCountLabel')) + '</span>' +
            '<span class="font-bold" style="font-size:17px;">' + esc(String(profile.purchaseCount)) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="stack-sm">' +
          '<button type="button" class="btn btn--primary btn--block" id="cprofile-whatsapp-btn">' +
            window.UI.icon('chat', 18) +
            '<span>' + esc(t('customersScreen.callWhatsappBtn')) + '</span>' +
          '</button>' +
          '<button type="button" class="btn btn--soft btn--block" id="cprofile-sell-btn">' +
            window.UI.icon('tag', 18) +
            '<span>' + esc(t('customersScreen.sellToCustomerBtn', { name: profile.firstName })) + '</span>' +
          '</button>' +
        '</div>' +

        '<div class="stack-xs">' +
          '<h2 class="section-title">' + esc(t('customersScreen.historyHeading')) + '</h2>' +
          historyHtml +
        '</div>' +
      '</div>';

    document.getElementById('cprofile-whatsapp-btn').addEventListener('click', function () {
      openWhatsappSheet(profile);
    });
    document.getElementById('cprofile-sell-btn').addEventListener('click', function () {
      store.setCartCustomer(c);
      window.LojumeRouter.navigate('#/vender');
    });
    document.getElementById('cprofile-edit-btn').addEventListener('click', function () {
      openCustomerFormSheet(c, null);
    });

    var saleBtns = container.querySelectorAll('[data-history-sale]');
    for (var s = 0; s < saleBtns.length; s++) {
      saleBtns[s].addEventListener('click', function () {
        window.LojumeRouter.navigate('#/vendas/' + encodeURIComponent(this.getAttribute('data-history-sale')));
      });
    }
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderCustomers = renderCustomers;
  window.LojumeScreens.renderCustomerProfile = renderCustomerProfile;
})();
