/* S-40 Open Register, S-41 Withdrawal/Addition, S-42 Close Register, S-43 Closing Receipt, S-44 Shift History */
(function () {
  'use strict';

  var openCashDraft = {
    keypadStr: '100,00',
    isSuggested: true
  };

  var movementDraft = {
    type: 'withdrawal', /* 'withdrawal' | 'addition' */
    amountStr: '',
    reasonKey: 'deposito',
    note: '',
    errorMsg: ''
  };

  var DENOMINATIONS = [
    { cents: 20000, label: 'R$ 200' },
    { cents: 10000, label: 'R$ 100' },
    { cents: 5000, label: 'R$ 50' },
    { cents: 2000, label: 'R$ 20' },
    { cents: 1000, label: 'R$ 10' },
    { cents: 500, label: 'R$ 5' },
    { cents: 200, label: 'R$ 2' },
    { cents: 100, label: 'R$ 1' },
    { cents: 50, label: 'R$ 0,50' },
    { cents: 25, label: 'R$ 0,25' },
    { cents: 10, label: 'R$ 0,10' },
    { cents: 5, label: 'R$ 0,05' }
  ];

  function createFreshCloseDraft() {
    return {
      shiftId: null,
      countedStr: '',
      hasCounted: false,
      showBillHelper: false,
      denomCounts: {},
      justification: '',
      toSafeStr: '',
      toSafeManual: false,
      errorMsg: ''
    };
  }

  var closeDraft = createFreshCloseDraft();
  var historyFilter = 'all'; /* 'all' | 'diff' */

  /* Smart Cash Hub (#/caixa): renders S-40 when closed, or open register overview when open */
  function renderCashHub(container) {
    var store = window.LojumeStore;
    var state = store.getState();

    if (!state.cashSession.isOpen) {
      renderOpenCash(container);
      return;
    }

    var esc = window.UI.esc;
    var t = window.t;
    var cs = state.cashSession;
    var sm = store.getShiftMetrics();
    var isOwner = state.profile === 'dona';
    var movements = cs.movements || [];

    var movListHtml = '';
    if (movements.length === 0) {
      movListHtml = '<div class="card text-sm text-muted">' + esc(t('cash.noMovements')) + '</div>';
    } else {
      var rows = '';
      for (var i = 0; i < movements.length; i++) {
        var mv = movements[i];
        var isW = mv.type === 'withdrawal';
        var sign = isW ? '−' : '+';
        var colorStyle = isW ? 'color:var(--warn-ink);' : 'color:var(--ok-ink);';
        var typeName = isW ? t('cash.typeWithdrawal') : t('cash.typeAddition');
        rows +=
          '<div class="list-item">' +
            '<div class="stack-xs">' +
              '<div class="row-wrap">' +
                '<span class="font-bold text-sm">' + esc(typeName + ' · ' + mv.reason) + '</span>' +
                '<span class="text-xs text-muted">' + esc(mv.timeStr + ' · ' + mv.by) + '</span>' +
              '</div>' +
              (mv.note ? '<div class="text-xs text-muted">' + esc(mv.note) + '</div>' : '') +
            '</div>' +
            '<span class="font-bold" style="' + colorStyle + '">' + sign + esc(store.formatMoney(mv.amountCents)) + '</span>' +
          '</div>';
      }
      movListHtml = '<div class="list-card">' + rows + '</div>';
    }

    var outDrawerLine = sm.otherSalesCents > 0
      ? t('cash.outOfDrawerWithOther', {
          pix: store.formatMoney(sm.pixSalesCents),
          card: store.formatMoney(sm.cardSalesCents),
          other: store.formatMoney(sm.otherSalesCents)
        })
      : t('cash.outOfDrawerLine', {
          pix: store.formatMoney(sm.pixSalesCents),
          card: store.formatMoney(sm.cardSalesCents)
        });

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="card card--highlight stack-sm">' +
          '<div class="row-between">' +
            '<span class="font-bold">' + esc(t('cash.statusOpenBadge')) + '</span>' +
            window.UI.statusBadge('ok', t('cash.statusOpenBadge'), 'check') +
          '</div>' +
          '<div class="text-sm text-muted">' +
            esc(t('cash.openedMeta', { by: cs.openedBy, time: cs.openedAt, date: cs.dateStr || '18/12/2026' })) +
          '</div>' +
          '<div class="row-between" style="padding-top:8px;border-top:1px solid var(--line);">' +
            '<span class="text-sm font-bold">' + esc(t('employeeHome.cashExpectedLabel')) + '</span>' +
            '<span class="big-number">' + esc(store.formatMoney(sm.expectedCashCents)) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="card stack-sm">' +
          '<h2 class="section-title">' + esc(t('cash.breakdownTitle')) + '</h2>' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('cash.rowOpening')) + '</span>' +
            '<span class="font-bold">' + esc(store.formatMoney(sm.openingCents)) + '</span>' +
          '</div>' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('cash.rowCashSales')) + '</span>' +
            '<span class="font-bold" style="color:var(--ok-ink);">' + esc(store.formatMoney(sm.cashSalesCents)) + '</span>' +
          '</div>' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('cash.rowWithdrawals')) + '</span>' +
            '<span class="font-bold" style="color:var(--warn-ink);">' + esc(store.formatMoney(sm.withdrawalsCents)) + '</span>' +
          '</div>' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('cash.rowAdditions')) + '</span>' +
            '<span class="font-bold">' + esc(store.formatMoney(sm.additionsCents)) + '</span>' +
          '</div>' +
          '<div class="row-between" style="padding-top:8px;border-top:1px solid var(--line);">' +
            '<span class="font-bold">' + esc(t('cash.rowExpected')) + '</span>' +
            '<span class="font-bold" style="font-size:18px;">' + esc(store.formatMoney(sm.expectedCashCents)) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="card card--surface stack-xs">' +
          '<span class="text-xs font-bold text-muted">' + esc(t('cash.outOfDrawerTitle')) + '</span>' +
          '<span class="text-sm font-bold">' + esc(outDrawerLine) + '</span>' +
        '</div>' +

        '<div class="stack-sm">' +
          '<button type="button" class="btn btn--soft btn--block" id="cash-go-movement-btn">' +
            window.UI.icon('cash', 18) +
            '<span>' + esc(t('cash.movementWithdrawalBtn')) + '</span>' +
          '</button>' +
          '<button type="button" class="btn btn--primary btn--block" id="cash-go-close-btn">' +
            window.UI.icon('checkCircle', 18) +
            '<span>' + esc(t('cash.goCloseBtn')) + '</span>' +
          '</button>' +
          (isOwner
            ? '<button type="button" class="btn btn--secondary btn--block" id="cash-go-history-btn">' +
                window.UI.icon('clock', 18) +
                '<span>' + esc(t('cash.goHistoryBtn')) + '</span>' +
              '</button>'
            : '') +
        '</div>' +

        '<div class="stack-xs">' +
          '<h2 class="section-title">' + esc(t('cash.movementsHeading', { count: movements.length })) + '</h2>' +
          movListHtml +
        '</div>' +
      '</div>';

    var movBtn = document.getElementById('cash-go-movement-btn');
    var closeBtn = document.getElementById('cash-go-close-btn');
    var histBtn = document.getElementById('cash-go-history-btn');

    if (movBtn) {
      movBtn.addEventListener('click', function () {
        movementDraft.amountStr = '';
        movementDraft.note = '';
        movementDraft.errorMsg = '';
        window.LojumeRouter.navigate('#/caixa/movimento');
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        closeDraft = createFreshCloseDraft();
        window.LojumeRouter.navigate('#/caixa/fechar');
      });
    }
    if (histBtn) {
      histBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/caixa/turnos');
      });
    }
  }

  /* S-40 Open Register (#/caixa when closed or #/caixa/abrir) */
  function renderOpenCash(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    if (state.cashSession.isOpen && window.LojumeRouter.getCurrent().pattern === '/caixa/abrir') {
      window.LojumeRouter.navigate('#/caixa', true);
      return;
    }

    var esc = window.UI.esc;
    var t = window.t;
    var isOwner = state.profile === 'dona';
    var yesterdayCents = state.yesterdayClosingCents || 15000;
    var yesterdayFormatted = store.formatMoney(yesterdayCents);
    var parsedCents = store.parseMoneyInput(openCashDraft.keypadStr);
    var latestClosed = (state.shiftHistory && state.shiftHistory[0]) ? state.shiftHistory[0] : null;

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="card stack-xs">' +
          '<div class="row-between">' +
            '<h1 style="font-size:22px;">' + esc(t('cash.openHeading')) + '</h1>' +
            window.UI.statusBadge('warn', t('cash.statusClosedBadge'), 'clock') +
          '</div>' +
          '<p class="text-sm text-muted">' + esc(t('cash.openSubtitle')) + '</p>' +
        '</div>' +

        '<button type="button" class="btn btn--soft btn--block" id="open-cash-yesterday-btn">' +
          window.UI.icon('clock', 18) +
          '<span>' + esc(t('cash.yesterdayShortcut', { amount: yesterdayFormatted })) + '</span>' +
        '</button>' +

        '<div class="keypad-box">' +
          '<span class="font-bold text-sm">' + esc(t('cash.openAmountLabel')) + '</span>' +
          '<div class="keypad-display">' +
            '<span class="text-muted font-bold">R$</span>' +
            '<input type="text" inputmode="decimal" class="input" id="open-cash-amount-input" ' +
              'style="border:none;outline:none;text-align:right;font-size:26px;font-weight:700;padding:0;min-height:38px;" ' +
              'value="' + esc(openCashDraft.keypadStr) + '" aria-label="' + esc(t('cash.openAmountLabel')) + '">' +
          '</div>' +

          '<div class="chip-row">' +
            '<button type="button" class="chip chip--outline" data-open-quick="50,00">' + esc(t('payment.quickCash50')) + '</button>' +
            '<button type="button" class="chip chip--outline" data-open-quick="100,00">' + esc(t('payment.quickCash100')) + '</button>' +
            '<button type="button" class="chip chip--outline" data-open-quick="200,00">' + esc(t('payment.quickCash200')) + '</button>' +
          '</div>' +

          '<div class="keypad-grid">' +
            '<button type="button" class="keypad-key" data-open-kp="1">1</button>' +
            '<button type="button" class="keypad-key" data-open-kp="2">2</button>' +
            '<button type="button" class="keypad-key" data-open-kp="3">3</button>' +
            '<button type="button" class="keypad-key" data-open-kp="4">4</button>' +
            '<button type="button" class="keypad-key" data-open-kp="5">5</button>' +
            '<button type="button" class="keypad-key" data-open-kp="6">6</button>' +
            '<button type="button" class="keypad-key" data-open-kp="7">7</button>' +
            '<button type="button" class="keypad-key" data-open-kp="8">8</button>' +
            '<button type="button" class="keypad-key" data-open-kp="9">9</button>' +
            '<button type="button" class="keypad-key" data-open-kp=",">,</button>' +
            '<button type="button" class="keypad-key" data-open-kp="0">0</button>' +
            '<button type="button" class="keypad-key" data-open-kp="BACK" aria-label="' + esc(t('payment.backspaceAria')) + '">⌫</button>' +
          '</div>' +

          '<div class="row-between" style="gap:8px;">' +
            '<button type="button" class="btn btn--secondary btn--sm" id="open-cash-clear-btn">' + esc(t('payment.clearKey')) + '</button>' +
            '<button type="button" class="btn btn--primary" style="flex:1;" id="open-cash-confirm-btn">' +
              esc(t('cash.openConfirmBtn') + ' (' + store.formatMoney(parsedCents) + ')') +
            '</button>' +
          '</div>' +
        '</div>' +

        '<div class="stack-sm">' +
          (latestClosed
            ? '<button type="button" class="btn btn--secondary btn--block" id="open-cash-last-receipt">' +
                window.UI.icon('receipt', 18) +
                '<span>' + esc(t('cash.lastReceiptBtn')) + '</span>' +
              '</button>'
            : '') +
          (isOwner
            ? '<button type="button" class="btn btn--secondary btn--block" id="open-cash-history">' +
                window.UI.icon('clock', 18) +
                '<span>' + esc(t('cash.goHistoryBtn')) + '</span>' +
              '</button>'
            : '') +
        '</div>' +
      '</div>';

    var yesterdayBtn = document.getElementById('open-cash-yesterday-btn');
    if (yesterdayBtn) {
      yesterdayBtn.addEventListener('click', function () {
        openCashDraft.keypadStr = store.formatDecimal(yesterdayCents);
        openCashDraft.isSuggested = false;
        renderOpenCash(container);
      });
    }

    var quickBtns = container.querySelectorAll('[data-open-quick]');
    for (var q = 0; q < quickBtns.length; q++) {
      quickBtns[q].addEventListener('click', function () {
        openCashDraft.keypadStr = this.getAttribute('data-open-quick');
        openCashDraft.isSuggested = false;
        renderOpenCash(container);
      });
    }

    var kpBtns = container.querySelectorAll('[data-open-kp]');
    for (var k = 0; k < kpBtns.length; k++) {
      kpBtns[k].addEventListener('click', function () {
        var key = this.getAttribute('data-open-kp');
        if (key === 'BACK') {
          if (openCashDraft.isSuggested) {
            openCashDraft.keypadStr = '';
            openCashDraft.isSuggested = false;
          } else {
            openCashDraft.keypadStr = openCashDraft.keypadStr.slice(0, -1);
          }
        } else if (key === ',') {
          if (openCashDraft.isSuggested) {
            openCashDraft.keypadStr = '0,';
            openCashDraft.isSuggested = false;
          } else if (openCashDraft.keypadStr.indexOf(',') === -1) {
            openCashDraft.keypadStr = (openCashDraft.keypadStr || '0') + ',';
          }
        } else {
          if (openCashDraft.isSuggested) {
            openCashDraft.keypadStr = key;
            openCashDraft.isSuggested = false;
          } else {
            var commaIdx = openCashDraft.keypadStr.indexOf(',');
            if (commaIdx !== -1 && openCashDraft.keypadStr.length - commaIdx > 2) return;
            openCashDraft.keypadStr += key;
          }
        }
        renderOpenCash(container);
      });
    }

    var amountInput = document.getElementById('open-cash-amount-input');
    if (amountInput) {
      amountInput.addEventListener('input', function () {
        openCashDraft.keypadStr = this.value;
        openCashDraft.isSuggested = false;
        var btn = document.getElementById('open-cash-confirm-btn');
        if (btn) {
          var amt = store.parseMoneyInput(openCashDraft.keypadStr);
          btn.textContent = t('cash.openConfirmBtn') + ' (' + store.formatMoney(amt) + ')';
        }
      });
    }

    var clearBtn = document.getElementById('open-cash-clear-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        openCashDraft.keypadStr = '';
        openCashDraft.isSuggested = false;
        renderOpenCash(container);
      });
    }

    var confirmBtn = document.getElementById('open-cash-confirm-btn');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', function () {
        var cents = store.parseMoneyInput(openCashDraft.keypadStr);
        store.openCashSession(cents);
        openCashDraft.keypadStr = '100,00';
        openCashDraft.isSuggested = true;
        window.UI.toast(t('cash.openedToast', { amount: store.formatMoney(cents) }), 'ok');
        window.LojumeRouter.navigate('#/caixa');
      });
    }

    var lastReceiptBtn = document.getElementById('open-cash-last-receipt');
    if (lastReceiptBtn && latestClosed) {
      lastReceiptBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/caixa/comprovante/' + encodeURIComponent(latestClosed.id));
      });
    }

    var histBtn = document.getElementById('open-cash-history');
    if (histBtn) {
      histBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/caixa/turnos');
      });
    }
  }

  /* S-41 Withdrawal / Add Cash (#/caixa/movimento) */
  function renderCashMovement(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    if (!state.cashSession.isOpen) {
      window.LojumeRouter.navigate('#/caixa', true);
      return;
    }

    var esc = window.UI.esc;
    var t = window.t;
    var reasonKeys = ['deposito', 'troco', 'despesa', 'pagamento', 'outro'];
    var reasonChips = '';
    for (var i = 0; i < reasonKeys.length; i++) {
      var rk = reasonKeys[i];
      reasonChips +=
        '<button type="button" class="chip' + (movementDraft.reasonKey === rk ? ' is-selected' : '') + '" data-mov-reason="' + esc(rk) + '">' +
          esc(t('cash.reasons.' + rk)) +
        '</button>';
    }

    var isW = movementDraft.type === 'withdrawal';

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="card stack-md">' +
          '<div class="stack-xs">' +
            '<span class="field__label">' + esc(t('cash.typeLabel')) + '</span>' +
            '<div class="chip-row">' +
              '<button type="button" class="chip' + (isW ? ' is-selected' : '') + '" data-mov-type="withdrawal">' +
                esc(t('cash.typeWithdrawal')) +
              '</button>' +
              '<button type="button" class="chip' + (!isW ? ' is-selected' : '') + '" data-mov-type="addition">' +
                esc(t('cash.typeAddition')) +
              '</button>' +
            '</div>' +
          '</div>' +

          '<div class="field">' +
            '<label class="field__label" for="mov-amount-input">' + esc(t('cash.amountLabel')) + '</label>' +
            '<input type="text" inputmode="decimal" class="input" id="mov-amount-input" placeholder="50,00" value="' + esc(movementDraft.amountStr) + '" autocomplete="off">' +
            '<div class="chip-row" style="margin-top:4px;">' +
              '<button type="button" class="chip chip--outline" data-mov-quick="50,00">R$ 50,00</button>' +
              '<button type="button" class="chip chip--outline" data-mov-quick="100,00">R$ 100,00</button>' +
              '<button type="button" class="chip chip--outline" data-mov-quick="200,00">R$ 200,00</button>' +
            '</div>' +
          '</div>' +

          '<div class="stack-xs">' +
            '<span class="field__label">' + esc(t('cash.reasonLabel')) + '</span>' +
            '<div class="chip-row">' + reasonChips + '</div>' +
          '</div>' +

          '<div class="field">' +
            '<label class="field__label" for="mov-note-input">' + esc(t('cash.noteLabel')) + '</label>' +
            '<input type="text" class="input" id="mov-note-input" placeholder="' + esc(t('cash.notePlaceholder')) + '" value="' + esc(movementDraft.note) + '" autocomplete="off">' +
          '</div>' +

          (movementDraft.errorMsg
            ? '<div class="field__error">' + window.UI.icon('alert', 15) + '<span>' + esc(movementDraft.errorMsg) + '</span></div>'
            : '') +

          '<button type="button" class="btn btn--primary btn--block" id="mov-save-btn">' +
            esc(isW ? t('cash.saveWithdrawalBtn') : t('cash.saveAdditionBtn')) +
          '</button>' +
        '</div>' +
      '</div>';

    var typeBtns = container.querySelectorAll('[data-mov-type]');
    for (var tb = 0; tb < typeBtns.length; tb++) {
      typeBtns[tb].addEventListener('click', function () {
        movementDraft.type = this.getAttribute('data-mov-type');
        movementDraft.errorMsg = '';
        renderCashMovement(container);
      });
    }

    var amountEl = document.getElementById('mov-amount-input');
    if (amountEl) {
      amountEl.addEventListener('input', function () {
        movementDraft.amountStr = this.value;
        movementDraft.errorMsg = '';
      });
    }

    var quickBtns = container.querySelectorAll('[data-mov-quick]');
    for (var qb = 0; qb < quickBtns.length; qb++) {
      quickBtns[qb].addEventListener('click', function () {
        movementDraft.amountStr = this.getAttribute('data-mov-quick');
        movementDraft.errorMsg = '';
        renderCashMovement(container);
      });
    }

    var reasonBtns = container.querySelectorAll('[data-mov-reason]');
    for (var rb = 0; rb < reasonBtns.length; rb++) {
      reasonBtns[rb].addEventListener('click', function () {
        movementDraft.reasonKey = this.getAttribute('data-mov-reason');
        movementDraft.errorMsg = '';
        renderCashMovement(container);
      });
    }

    var noteEl = document.getElementById('mov-note-input');
    if (noteEl) {
      noteEl.addEventListener('input', function () {
        movementDraft.note = this.value;
        movementDraft.errorMsg = '';
      });
    }

    var saveBtn = document.getElementById('mov-save-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var cents = store.parseMoneyInput(movementDraft.amountStr);
        if (cents <= 0) {
          movementDraft.errorMsg = t('cash.amountError');
          renderCashMovement(container);
          return;
        }
        var cleanNote = String(movementDraft.note || '').trim();
        if (movementDraft.reasonKey === 'outro' && !cleanNote) {
          movementDraft.errorMsg = t('cash.noteRequiredError');
          renderCashMovement(container);
          return;
        }
        var reasonLabel = t('cash.reasons.' + movementDraft.reasonKey);
        var saved = store.addCashMovement({
          type: movementDraft.type,
          amountCents: cents,
          reason: reasonLabel,
          note: cleanNote
        });
        if (saved) {
          var typeLabel = movementDraft.type === 'withdrawal' ? t('cash.typeWithdrawal') : t('cash.typeAddition');
          window.UI.toast(t('cash.movementSavedToast', { type: typeLabel, amount: store.formatMoney(cents) }), 'ok');
          window.LojumeRouter.navigate('#/caixa');
        }
      });
    }
  }

  /* S-42 Close Register (#/caixa/fechar) */
  function computeCloseDerived(sm) {
    var store = window.LojumeStore;
    var countedCents = closeDraft.hasCounted ? store.parseMoneyInput(closeDraft.countedStr) : 0;
    var diffCents = countedCents - sm.expectedCashCents;
    var requiresJustification = Math.abs(diffCents) > 500;
    var defaultToSafe = Math.max(0, countedCents - 10000);
    var toSafeCents = closeDraft.toSafeManual
      ? Math.min(countedCents, Math.max(0, store.parseMoneyInput(closeDraft.toSafeStr)))
      : defaultToSafe;
    var leftTomorrowCents = Math.max(0, countedCents - toSafeCents);

    return {
      countedCents: countedCents,
      diffCents: diffCents,
      requiresJustification: requiresJustification,
      toSafeCents: toSafeCents,
      leftTomorrowCents: leftTomorrowCents
    };
  }

  function buildCloseResultHtml(derived) {
    var store = window.LojumeStore;
    var esc = window.UI.esc;
    var t = window.t;

    if (!closeDraft.hasCounted) {
      return '';
    }

    if (derived.diffCents === 0) {
      return (
        '<div class="card stack-xs" style="background:var(--ok-bg);border-color:var(--ok-ink);color:var(--ok-ink);">' +
          '<div>' + window.UI.statusBadge('ok', t('cash.resultExactBadge'), 'checkCircle') + '</div>' +
          '<p class="text-sm font-bold">' + esc(t('cash.resultExactText')) + '</p>' +
        '</div>'
      );
    }

    if (derived.diffCents > 0) {
      var overAmt = store.formatMoney(derived.diffCents);
      return (
        '<div class="card stack-xs" style="background:var(--warn-bg);border-color:var(--warn-ink);color:var(--warn-ink);">' +
          '<div>' + window.UI.statusBadge('warn', t('cash.resultOverBadge', { amount: overAmt }), 'alert') + '</div>' +
          '<p class="text-sm font-bold">' + esc(t('cash.resultOverText', { amount: overAmt })) + '</p>' +
        '</div>'
      );
    }

    var shortAmt = store.formatMoney(Math.abs(derived.diffCents));
    return (
      '<div class="card stack-xs" style="background:var(--err-bg);border-color:var(--err-ink);color:var(--err-ink);">' +
        '<div>' + window.UI.statusBadge('err', t('cash.resultShortBadge', { amount: shortAmt }), 'alert') + '</div>' +
        '<p class="text-sm font-bold">' + esc(t('cash.resultShortText', { amount: shortAmt })) + '</p>' +
      '</div>'
    );
  }

  function renderCloseCash(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    if (!state.cashSession.isOpen) {
      window.LojumeRouter.navigate('#/caixa', true);
      return;
    }

    var cs = state.cashSession;
    if (closeDraft.shiftId !== cs.id) {
      closeDraft = createFreshCloseDraft();
      closeDraft.shiftId = cs.id;
    }

    var esc = window.UI.esc;
    var t = window.t;
    var op = store.getActiveOperator();
    var sm = store.getShiftMetrics();
    var derived = computeCloseDerived(sm);

    var billHelperHtml = '';
    if (closeDraft.showBillHelper) {
      var denomCards = '';
      for (var d = 0; d < DENOMINATIONS.length; d++) {
        var dn = DENOMINATIONS[d];
        var cnt = closeDraft.denomCounts[dn.cents] || 0;
        denomCards +=
          '<div class="denom-item">' +
            '<span class="font-bold text-sm">' + esc(dn.label) + '</span>' +
            '<input type="number" min="0" inputmode="numeric" class="denom-item__input" ' +
              'data-denom-cents="' + dn.cents + '" value="' + (cnt > 0 ? cnt : '') + '" placeholder="0" aria-label="' + esc(dn.label) + '">' +
          '</div>';
      }
      billHelperHtml =
        '<div class="card card--surface stack-sm">' +
          '<div class="row-between">' +
            '<span class="text-xs text-muted">' + esc(t('cash.billHelperHint')) + '</span>' +
            '<button type="button" class="btn btn--secondary btn--sm" style="min-height:34px;padding:4px 10px;font-size:12px;" id="close-clear-denoms">' +
              esc(t('cash.billHelperClear')) +
            '</button>' +
          '</div>' +
          '<div class="denom-grid">' + denomCards + '</div>' +
        '</div>';
    }

    var toSafeInputVal = closeDraft.hasCounted
      ? (closeDraft.toSafeManual ? closeDraft.toSafeStr : store.formatDecimal(derived.toSafeCents))
      : '';

    var outDrawerLine = sm.otherSalesCents > 0
      ? t('cash.outOfDrawerWithOther', {
          pix: store.formatMoney(sm.pixSalesCents),
          card: store.formatMoney(sm.cardSalesCents),
          other: store.formatMoney(sm.otherSalesCents)
        })
      : t('cash.outOfDrawerLine', {
          pix: store.formatMoney(sm.pixSalesCents),
          card: store.formatMoney(sm.cardSalesCents)
        });

    var canConfirmClose = closeDraft.hasCounted &&
      (!derived.requiresJustification || String(closeDraft.justification || '').trim() !== '');

    container.innerHTML =
      '<div class="page-content page-content--has-sticky-cta stack-md">' +
        '<h1 style="font-size:22px;">' + esc(t('cash.closeOperatorHeading', { by: op.name })) + '</h1>' +

        '<div class="card stack-sm">' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('cash.rowOpening')) + '</span>' +
            '<span class="font-bold">' + esc(store.formatMoney(sm.openingCents)) + '</span>' +
          '</div>' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('cash.rowCashSales')) + '</span>' +
            '<span class="font-bold" style="color:var(--ok-ink);">' + esc(store.formatMoney(sm.cashSalesCents)) + '</span>' +
          '</div>' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('cash.rowWithdrawals')) + '</span>' +
            '<span class="font-bold" style="color:var(--warn-ink);">' + esc(store.formatMoney(sm.withdrawalsCents)) + '</span>' +
          '</div>' +
          '<div class="row-between text-sm">' +
            '<span class="text-muted">' + esc(t('cash.rowAdditions')) + '</span>' +
            '<span class="font-bold">' + esc(store.formatMoney(sm.additionsCents)) + '</span>' +
          '</div>' +
          '<div class="row-between" style="padding-top:10px;border-top:1px solid var(--line);">' +
            '<span class="font-bold" style="font-size:17px;">' + esc(t('cash.rowExpected')) + '</span>' +
            '<span class="big-number" style="color:var(--primary-ink);">' + esc(store.formatMoney(sm.expectedCashCents)) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="card stack-sm">' +
          '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
            '<label class="field__label" for="close-counted-input">' + esc(t('cash.countedLabel')) + '</label>' +
            '<button type="button" class="btn btn--soft btn--sm" style="min-height:38px;" id="close-toggle-bill-helper">' +
              esc(closeDraft.showBillHelper ? t('cash.billHelperToggleClose') : t('cash.billHelperToggleOpen')) +
            '</button>' +
          '</div>' +
          '<input type="text" inputmode="decimal" class="input" id="close-counted-input" ' +
            'style="font-size:22px;font-weight:700;" placeholder="' + esc(t('cash.countedPlaceholder')) + '" ' +
            'value="' + esc(closeDraft.countedStr) + '" autocomplete="off">' +
          billHelperHtml +
        '</div>' +

        '<div id="close-result-container">' + buildCloseResultHtml(derived) + '</div>' +

        '<div id="close-justification-wrap"' + ((closeDraft.hasCounted && derived.diffCents !== 0) ? '' : ' style="display:none;"') + '>' +
          '<div class="card stack-xs">' +
            '<label class="field__label" for="close-justification-input" id="close-justification-label">' +
              esc(derived.requiresJustification ? t('cash.justificationLabelRequired') : t('cash.justificationLabelOptional')) +
            '</label>' +
            '<textarea class="input" id="close-justification-input" rows="2" placeholder="' + esc(t('cash.justificationPlaceholder')) + '">' +
              esc(closeDraft.justification) +
            '</textarea>' +
          '</div>' +
        '</div>' +

        '<div class="card stack-sm">' +
          '<div class="field">' +
            '<label class="field__label" for="close-to-safe-input">' + esc(t('cash.toSafeLabel')) + '</label>' +
            '<input type="text" inputmode="decimal" class="input" id="close-to-safe-input" placeholder="0,00" value="' + esc(toSafeInputVal) + '" autocomplete="off">' +
          '</div>' +
          '<div class="row-between" style="padding-top:6px;border-top:1px solid var(--line);">' +
            '<span class="font-bold text-sm">' + esc(t('cash.leftTomorrowLabel')) + '</span>' +
            '<span class="font-bold" style="font-size:18px;" id="close-left-tomorrow-val">' +
              esc(store.formatMoney(closeDraft.hasCounted ? derived.leftTomorrowCents : 0)) +
            '</span>' +
          '</div>' +
        '</div>' +

        '<div class="card card--surface stack-xs">' +
          '<span class="text-xs font-bold text-muted">' + esc(t('cash.outOfDrawerTitle')) + '</span>' +
          '<span class="text-sm font-bold">' + esc(outDrawerLine) + '</span>' +
        '</div>' +

        (closeDraft.errorMsg
          ? '<div class="field__error">' + window.UI.icon('alert', 15) + '<span>' + esc(closeDraft.errorMsg) + '</span></div>'
          : '') +
      '</div>' +
      '<div class="sticky-cta-bar">' +
        '<div class="sticky-cta-bar__inner">' +
          '<button type="button" class="btn btn--primary btn--block" id="close-confirm-btn"' + (!canConfirmClose ? ' disabled' : '') + '>' +
            esc(t('cash.confirmCloseBtn')) +
          '</button>' +
        '</div>' +
      '</div>';

    function updateCloseDynamicDom() {
      var freshDerived = computeCloseDerived(sm);
      var resEl = document.getElementById('close-result-container');
      if (resEl) resEl.innerHTML = buildCloseResultHtml(freshDerived);

      var justWrap = document.getElementById('close-justification-wrap');
      var justLabel = document.getElementById('close-justification-label');
      if (justWrap) {
        justWrap.style.display = (closeDraft.hasCounted && freshDerived.diffCents !== 0) ? '' : 'none';
      }
      if (justLabel) {
        justLabel.textContent = freshDerived.requiresJustification
          ? t('cash.justificationLabelRequired')
          : t('cash.justificationLabelOptional');
      }

      var safeInput = document.getElementById('close-to-safe-input');
      if (safeInput && !closeDraft.toSafeManual) {
        safeInput.value = closeDraft.hasCounted ? store.formatDecimal(freshDerived.toSafeCents) : '';
      }

      var leftEl = document.getElementById('close-left-tomorrow-val');
      if (leftEl) {
        leftEl.textContent = store.formatMoney(closeDraft.hasCounted ? freshDerived.leftTomorrowCents : 0);
      }

      var ctaBtn = document.getElementById('close-confirm-btn');
      if (ctaBtn) {
        var ok = closeDraft.hasCounted &&
          (!freshDerived.requiresJustification || String(closeDraft.justification || '').trim() !== '');
        ctaBtn.disabled = !ok;
      }
    }

    var toggleHelperBtn = document.getElementById('close-toggle-bill-helper');
    if (toggleHelperBtn) {
      toggleHelperBtn.addEventListener('click', function () {
        closeDraft.showBillHelper = !closeDraft.showBillHelper;
        renderCloseCash(container);
      });
    }

    var clearDenomsBtn = document.getElementById('close-clear-denoms');
    if (clearDenomsBtn) {
      clearDenomsBtn.addEventListener('click', function () {
        closeDraft.denomCounts = {};
        closeDraft.countedStr = '0,00';
        closeDraft.hasCounted = true;
        renderCloseCash(container);
      });
    }

    var denomInputs = container.querySelectorAll('[data-denom-cents]');
    for (var di = 0; di < denomInputs.length; di++) {
      denomInputs[di].addEventListener('input', function () {
        var dCents = parseInt(this.getAttribute('data-denom-cents'), 10);
        var qty = Math.max(0, parseInt(this.value || '0', 10) || 0);
        closeDraft.denomCounts[dCents] = qty;
        var sumCents = 0;
        for (var x = 0; x < DENOMINATIONS.length; x++) {
          var code = DENOMINATIONS[x].cents;
          sumCents += (closeDraft.denomCounts[code] || 0) * code;
        }
        closeDraft.countedStr = store.formatDecimal(sumCents);
        closeDraft.hasCounted = true;
        var countedEl = document.getElementById('close-counted-input');
        if (countedEl) countedEl.value = closeDraft.countedStr;
        updateCloseDynamicDom();
      });
    }

    var countedInput = document.getElementById('close-counted-input');
    if (countedInput) {
      countedInput.addEventListener('input', function () {
        closeDraft.countedStr = this.value;
        closeDraft.hasCounted = String(this.value || '').trim() !== '';
        closeDraft.errorMsg = '';
        updateCloseDynamicDom();
      });
    }

    var justInput = document.getElementById('close-justification-input');
    if (justInput) {
      justInput.addEventListener('input', function () {
        closeDraft.justification = this.value;
        closeDraft.errorMsg = '';
        updateCloseDynamicDom();
      });
    }

    var safeInputEl = document.getElementById('close-to-safe-input');
    if (safeInputEl) {
      safeInputEl.addEventListener('input', function () {
        closeDraft.toSafeStr = this.value;
        closeDraft.toSafeManual = true;
        updateCloseDynamicDom();
      });
    }

    var confirmCloseBtn = document.getElementById('close-confirm-btn');
    if (confirmCloseBtn) {
      confirmCloseBtn.addEventListener('click', function () {
        var dNow = computeCloseDerived(sm);
        if (!closeDraft.hasCounted) {
          closeDraft.errorMsg = t('cash.countedRequiredError');
          renderCloseCash(container);
          return;
        }
        if (dNow.requiresJustification && !String(closeDraft.justification || '').trim()) {
          closeDraft.errorMsg = t('cash.justificationRequiredError');
          renderCloseCash(container);
          return;
        }

        var result = store.closeCashSession({
          countedCents: dNow.countedCents,
          justification: closeDraft.justification,
          toSafeCents: dNow.toSafeCents,
          leftForTomorrowCents: dNow.leftTomorrowCents
        });

        if (result && result.record) {
          closeDraft = createFreshCloseDraft();
          window.UI.toast(t('cash.closedToast'), 'ok');
          window.UI.showPushBanner(result.pushText, result.targetHash);
          window.LojumeRouter.navigate(result.targetHash);
        }
      });
    }
  }

  /* S-43 Closing Thermal Receipt (#/caixa/comprovante/:id) */
  function renderClosingReceipt(container, params) {
    var store = window.LojumeStore;
    var state = store.getState();
    var shift = store.getShiftById(params.id);
    if (!shift) {
      window.LojumeRouter.navigate('#/caixa', true);
      return;
    }

    var esc = window.UI.esc;
    var t = window.t;
    var storeInfo = store.getStoreInfo();
    var widthMm = state.receiptWidthMm === 58 ? 58 : 80;
    var pairedPrinter = store.getPairedPrinter();
    var isOwner = state.profile === 'dona';

    var diffLineText;
    if (shift.diffCents === 0) {
      diffLineText = t('cash.receiptResultExact');
    } else if (shift.diffCents < 0) {
      diffLineText = t('cash.receiptResultShort', { amount: store.formatMoney(Math.abs(shift.diffCents)) });
    } else {
      diffLineText = t('cash.receiptResultOver', { amount: store.formatMoney(shift.diffCents) });
    }

    var movLines = '';
    if (Array.isArray(shift.movements) && shift.movements.length > 0) {
      for (var i = 0; i < shift.movements.length; i++) {
        var mv = shift.movements[i];
        var sign = mv.type === 'withdrawal' ? '-' : '+';
        movLines +=
          '<div class="receipt-row text-xs">' +
            '<span>  ' + esc(mv.timeStr + ' ' + mv.reason) + '</span>' +
            '<span>' + sign + esc(store.formatMoney(mv.amountCents)) + '</span>' +
          '</div>';
      }
    }

    var printOrConnectBtn = pairedPrinter
      ? '<button type="button" class="btn btn--primary" style="flex:1;" id="closing-print-btn">' +
          window.UI.icon('printer', 18) +
          '<span>' + esc(t('receipt.printBtn')) + '</span>' +
        '</button>'
      : '<button type="button" class="btn btn--primary" style="flex:1;" id="closing-connect-printer">' +
          window.UI.icon('bluetooth', 18) +
          '<span>' + esc(t('receipt.connectPrinterBtn')) + '</span>' +
        '</button>';

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
          '<span class="field__label">' + esc(t('receipt.widthLabel')) + '</span>' +
          '<div class="chip-row">' +
            '<button type="button" class="chip' + (widthMm === 58 ? ' is-selected' : '') + '" data-close-mm="58">' + esc(t('receipt.width58')) + '</button>' +
            '<button type="button" class="chip' + (widthMm === 80 ? ' is-selected' : '') + '" data-close-mm="80">' + esc(t('receipt.width80')) + '</button>' +
          '</div>' +
        '</div>' +

        (!pairedPrinter
          ? '<div class="card stack-xs" style="background:var(--warn-bg);border-color:var(--warn-ink);color:var(--warn-ink);">' +
              '<div class="row-wrap font-bold">' + window.UI.icon('alert', 18) + '<span>' + esc(t('receipt.noPrinterTitle')) + '</span></div>' +
              '<p class="text-sm">' + esc(t('receipt.noPrinterDesc')) + '</p>' +
            '</div>'
          : '') +

        '<div class="receipt-stage">' +
          '<article class="receipt-paper receipt-paper--' + widthMm + '" aria-label="' + esc(t('cash.receiptTitle')) + '">' +
            '<div class="receipt-center">' +
              '<div class="font-bold" style="font-size:15px;">' + esc(storeInfo.name.toUpperCase()) + '</div>' +
              '<div>' + esc(storeInfo.address) + '</div>' +
            '</div>' +

            '<hr class="receipt-divider">' +

            '<div class="receipt-center font-bold">' +
              '<div>' + esc(t('cash.receiptHeader')) + '</div>' +
              '<div>' + esc(t('receipt.nonFiscalNotice')) + '</div>' +
            '</div>' +

            '<hr class="receipt-divider">' +

            '<div>' + esc(t('cash.receiptShiftLine', { openTime: shift.openedAt, closeTime: shift.closedAt, date: shift.dateStr })) + '</div>' +
            '<div>' + esc(t('cash.receiptOpenedBy', { by: shift.openedBy })) + '</div>' +
            '<div>' + esc(t('cash.receiptClosedBy', { by: shift.closedBy })) + '</div>' +

            '<hr class="receipt-divider">' +

            '<div class="receipt-row">' +
              '<span>' + esc(t('cash.rowOpening')) + '</span>' +
              '<span>' + esc(store.formatMoney(shift.openingCents)) + '</span>' +
            '</div>' +
            '<div class="receipt-row">' +
              '<span>' + esc(t('cash.rowCashSales')) + '</span>' +
              '<span>' + esc(store.formatMoney(shift.cashSalesCents)) + '</span>' +
            '</div>' +
            '<div class="receipt-row">' +
              '<span>' + esc(t('cash.rowWithdrawals')) + '</span>' +
              '<span>' + esc(store.formatMoney(shift.withdrawalsCents)) + '</span>' +
            '</div>' +
            movLines +
            '<div class="receipt-row">' +
              '<span>' + esc(t('cash.rowAdditions')) + '</span>' +
              '<span>' + esc(store.formatMoney(shift.additionsCents)) + '</span>' +
            '</div>' +

            '<hr class="receipt-divider">' +

            '<div class="receipt-total-row">' +
              '<span>' + esc(t('cash.rowExpected')) + '</span>' +
              '<span>' + esc(store.formatMoney(shift.expectedCents)) + '</span>' +
            '</div>' +
            '<div class="receipt-row font-bold" style="margin-top:4px;">' +
              '<span>' + esc(t('cash.receiptCountedRow')) + '</span>' +
              '<span>' + esc(store.formatMoney(shift.countedCents)) + '</span>' +
            '</div>' +
            '<div class="font-bold" style="margin-top:4px;">' + esc(diffLineText) + '</div>' +
            (shift.justification
              ? '<div style="margin-top:4px;">' + esc(t('cash.receiptJustification', { text: shift.justification })) + '</div>'
              : '') +

            '<hr class="receipt-divider">' +

            '<div class="font-bold" style="margin-bottom:4px;">' + esc(t('cash.receiptDestinationSection')) + '</div>' +
            '<div class="receipt-row">' +
              '<span>' + esc(t('cash.receiptToSafe')) + '</span>' +
              '<span>' + esc(store.formatMoney(shift.toSafeCents)) + '</span>' +
            '</div>' +
            '<div class="receipt-row">' +
              '<span>' + esc(t('cash.receiptLeftTomorrow')) + '</span>' +
              '<span>' + esc(store.formatMoney(shift.leftForTomorrowCents)) + '</span>' +
            '</div>' +

            '<hr class="receipt-divider">' +

            '<div class="font-bold" style="margin-bottom:4px;">' + esc(t('cash.receiptOutDrawerSection')) + '</div>' +
            '<div class="receipt-row"><span>' + esc(t('today.payPix')) + '</span><span>' + esc(store.formatMoney(shift.pixCents)) + '</span></div>' +
            '<div class="receipt-row"><span>' + esc(t('today.payCard')) + '</span><span>' + esc(store.formatMoney(shift.cardCents)) + '</span></div>' +
            (shift.otherCents > 0
              ? '<div class="receipt-row"><span>' + esc(t('today.payOther')) + '</span><span>' + esc(store.formatMoney(shift.otherCents)) + '</span></div>'
              : '') +
          '</article>' +
        '</div>' +

        '<div class="stack-sm">' +
          '<div class="row-between" style="gap:10px;flex-wrap:wrap;">' +
            printOrConnectBtn +
            '<button type="button" class="btn btn--soft" style="flex:1;" id="closing-share-btn">' +
              window.UI.icon('chat', 18) +
              '<span>' + esc(t('receipt.sendPdfBtn')) + '</span>' +
            '</button>' +
          '</div>' +
          (isOwner
            ? '<button type="button" class="btn btn--secondary btn--block" id="closing-go-history">' +
                esc(t('cash.goHistoryBtn')) +
              '</button>'
            : '<button type="button" class="btn btn--secondary btn--block" id="closing-back-cash">' +
                esc(t('cash.receiptBackCashBtn')) +
              '</button>') +
        '</div>' +
      '</div>';

    var mmBtns = container.querySelectorAll('[data-close-mm]');
    for (var m = 0; m < mmBtns.length; m++) {
      mmBtns[m].addEventListener('click', function () {
        store.setReceiptWidth(parseInt(this.getAttribute('data-close-mm'), 10));
      });
    }

    var printBtn = document.getElementById('closing-print-btn');
    if (printBtn && pairedPrinter) {
      printBtn.addEventListener('click', function () {
        window.LojumeScreens.openPrintSimulationModal(pairedPrinter.name, { hideNewSale: true });
      });
    }

    var connectBtn = document.getElementById('closing-connect-printer');
    if (connectBtn) {
      connectBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/impressora?return=' + encodeURIComponent(window.location.hash));
      });
    }

    var shareBtn = document.getElementById('closing-share-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        window.LojumeScreens.openSharePdfSheet(null);
      });
    }

    var goHistBtn = document.getElementById('closing-go-history');
    if (goHistBtn) {
      goHistBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/caixa/turnos');
      });
    }

    var backCashBtn = document.getElementById('closing-back-cash');
    if (backCashBtn) {
      backCashBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/caixa');
      });
    }
  }

  /* S-44 Shift History — Owner (#/caixa/turnos) */
  function renderShiftHistory(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    if (state.profile !== 'dona') {
      container.innerHTML =
        '<div class="page-content stack-md">' +
          '<div class="empty-state">' +
            '<div class="empty-state__icon">' + window.UI.icon('shield', 24) + '</div>' +
            '<p class="text-sm text-muted">' + esc(t('cash.ownerOnlyHistory')) + '</p>' +
          '</div>' +
        '</div>';
      return;
    }

    var allShifts = state.shiftHistory || [];
    var diffShifts = [];
    for (var i = 0; i < allShifts.length; i++) {
      if (allShifts[i].diffCents !== 0) {
        diffShifts.push(allShifts[i]);
      }
    }

    var list = historyFilter === 'diff' ? diffShifts : allShifts;
    var listHtml = '';
    if (list.length === 0) {
      listHtml =
        '<div class="empty-state">' +
          '<div class="empty-state__icon">' + window.UI.icon('checkCircle', 24) + '</div>' +
          '<p class="text-muted">' + esc(t('cash.emptyDiffShifts')) + '</p>' +
        '</div>';
    } else {
      var cards = '';
      for (var j = 0; j < list.length; j++) {
        var sh = list[j];
        var badge;
        if (sh.diffCents === 0) {
          badge = window.UI.statusBadge('ok', t('cash.shiftBadgeExact'), 'check');
        } else if (sh.diffCents < 0) {
          badge = window.UI.statusBadge('err', t('cash.shiftBadgeShort', { amount: store.formatMoney(Math.abs(sh.diffCents)) }), 'alert');
        } else {
          badge = window.UI.statusBadge('warn', t('cash.shiftBadgeOver', { amount: store.formatMoney(sh.diffCents) }), 'alert');
        }

        cards +=
          '<button type="button" class="card card--interactive stack-xs" data-shift-id="' + esc(sh.id) + '">' +
            '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
              '<span class="font-bold" style="font-size:17px;">' + esc(t('cash.shiftCardTitle', { date: sh.dateStr, by: sh.closedBy })) + '</span>' +
              '<div class="row-wrap">' +
                badge +
                '<span class="text-muted">' + window.UI.icon('chevronRight', 18) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="text-xs text-muted">' +
              esc(t('cash.shiftHoursMeta', { openTime: sh.openedAt, closeTime: sh.closedAt })) +
            '</div>' +
            '<div class="text-sm font-bold">' +
              esc(t('cash.shiftExpectedCounted', {
                expected: store.formatMoney(sh.expectedCents),
                counted: store.formatMoney(sh.countedCents)
              })) +
            '</div>' +
            (sh.justification
              ? '<div class="text-xs text-muted" style="padding-top:4px;border-top:1px solid var(--line);">' +
                  esc(t('cash.receiptJustification', { text: sh.justification })) +
                '</div>'
              : '') +
          '</button>';
      }
      listHtml = '<div class="stack-sm">' + cards + '</div>';
    }

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="chip-row">' +
          '<button type="button" class="chip' + (historyFilter === 'all' ? ' is-selected' : '') + '" data-shift-filter="all">' +
            esc(t('cash.filterAllShifts', { count: allShifts.length })) +
          '</button>' +
          '<button type="button" class="chip' + (historyFilter === 'diff' ? ' is-selected' : '') + '" data-shift-filter="diff">' +
            esc(t('cash.filterDiffShifts', { count: diffShifts.length })) +
          '</button>' +
        '</div>' +
        listHtml +
      '</div>';

    var filterBtns = container.querySelectorAll('[data-shift-filter]');
    for (var fb = 0; fb < filterBtns.length; fb++) {
      filterBtns[fb].addEventListener('click', function () {
        historyFilter = this.getAttribute('data-shift-filter');
        renderShiftHistory(container);
      });
    }

    var shiftCards = container.querySelectorAll('[data-shift-id]');
    for (var sc = 0; sc < shiftCards.length; sc++) {
      shiftCards[sc].addEventListener('click', function () {
        window.LojumeRouter.navigate('#/caixa/comprovante/' + encodeURIComponent(this.getAttribute('data-shift-id')));
      });
    }
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderCashHub = renderCashHub;
  window.LojumeScreens.renderOpenCash = renderOpenCash;
  window.LojumeScreens.renderCashMovement = renderCashMovement;
  window.LojumeScreens.renderCloseCash = renderCloseCash;
  window.LojumeScreens.renderClosingReceipt = renderClosingReceipt;
  window.LojumeScreens.renderShiftHistory = renderShiftHistory;
})();
