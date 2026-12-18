/* S-03 Employee Home (#/inicio), S-04 Owner Today Dashboard (#/hoje), S-05 Notifications (#/notificacoes) */
(function () {
  'use strict';

  function renderEmployeeHome(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    if (state.profile === 'dona') {
      window.LojumeRouter.navigate('#/hoje', true);
      return;
    }

    var esc = window.UI.esc;
    var t = window.t;
    var operator = store.getActiveOperator();
    var storeInfo = store.getStoreInfo();
    var metrics = store.getTodayMetrics();
    var cash = state.cashSession;

    var cashCardHtml;
    if (cash.isOpen) {
      cashCardHtml =
        '<button type="button" class="card card--interactive stack-sm" data-goto="#/caixa">' +
          '<div class="row-between">' +
            '<span class="font-bold">' + esc(t('employeeHome.cashOpenTitle')) + '</span>' +
            window.UI.statusBadge('ok', t('employeeHome.cashOpenTitle'), 'check') +
          '</div>' +
          '<div class="text-sm text-muted">' +
            esc(t('employeeHome.cashOpenMeta', {
              by: cash.openedBy,
              time: cash.openedAt,
              opening: store.formatMoney(cash.openingCents)
            })) +
          '</div>' +
          '<div class="row-between" style="padding-top:4px;">' +
            '<span class="text-sm text-muted">' + esc(t('employeeHome.cashExpectedLabel')) + '</span>' +
            '<span class="big-number" style="font-size:22px;">' + esc(store.formatMoney(metrics.expectedCashCents)) + '</span>' +
          '</div>' +
        '</button>';
    } else {
      cashCardHtml =
        '<button type="button" class="card card--interactive stack-xs" data-goto="#/caixa">' +
          '<div class="row-between">' +
            '<span class="font-bold">' + esc(t('employeeHome.cashClosedTitle')) + '</span>' +
            window.UI.statusBadge('warn', t('employeeHome.cashClosedTitle'), 'clock') +
          '</div>' +
          '<div class="text-sm text-muted">' + esc(t('employeeHome.cashClosedMeta')) + '</div>' +
        '</button>';
    }

    container.innerHTML =
      '<div class="page-content stack-lg">' +
        '<div class="stack-xs">' +
          '<h1 style="font-size:24px;">' + esc(t('employeeHome.greeting', { name: operator.name })) + '</h1>' +
          '<p class="text-sm text-muted">' + esc(t('employeeHome.dateLine', { store: storeInfo.name })) + '</p>' +
        '</div>' +

        '<div class="hero-sell-card">' +
          '<div class="stack-xs">' +
            '<h2 style="font-size:20px;">' + esc(t('employeeHome.sellHeroTitle')) + '</h2>' +
            '<p class="text-sm text-muted">' + esc(t('employeeHome.sellHeroDesc')) + '</p>' +
          '</div>' +
          '<button type="button" class="btn btn--primary btn--block" style="min-height:54px;font-size:17px;" data-goto="#/vender">' +
            window.UI.icon('tag', 20) +
            '<span>' + esc(t('employeeHome.sellCta')) + '</span>' +
          '</button>' +
        '</div>' +

        cashCardHtml +

        '<div class="stack-sm">' +
          '<h2 class="section-title">' + esc(t('employeeHome.shortcutsTitle')) + '</h2>' +
          '<div class="shortcut-grid">' +
            '<button type="button" class="shortcut-card" data-goto="#/estoque">' +
              '<span class="shortcut-card__icon">' + window.UI.icon('grid', 20) + '</span>' +
              '<span class="stack-xs">' +
                '<span class="font-bold">' + esc(t('employeeHome.shortcutGridTitle')) + '</span>' +
                '<span class="text-xs text-muted">' + esc(t('employeeHome.shortcutGridDesc')) + '</span>' +
              '</span>' +
            '</button>' +

            '<button type="button" class="shortcut-card" data-goto="#/vendas">' +
              '<span class="shortcut-card__icon">' + window.UI.icon('receipt', 20) + '</span>' +
              '<span class="stack-xs">' +
                '<span class="font-bold">' + esc(t('employeeHome.shortcutSalesTitle')) + '</span>' +
                '<span class="text-xs text-muted">' + esc(t('employeeHome.shortcutSalesDesc', { count: metrics.count })) + '</span>' +
              '</span>' +
            '</button>' +

            '<button type="button" class="shortcut-card" data-goto="#/caixa">' +
              '<span class="shortcut-card__icon">' + window.UI.icon('cash', 20) + '</span>' +
              '<span class="stack-xs">' +
                '<span class="font-bold">' + esc(t('employeeHome.shortcutCashTitle')) + '</span>' +
                '<span class="text-xs text-muted">' + esc(t('employeeHome.shortcutCashDesc')) + '</span>' +
              '</span>' +
            '</button>' +

            '<button type="button" class="shortcut-card" data-goto="#/etiquetas">' +
              '<span class="shortcut-card__icon">' + window.UI.icon('barcode', 20) + '</span>' +
              '<span class="stack-xs">' +
                '<span class="font-bold">' + esc(t('employeeHome.shortcutLabelsTitle')) + '</span>' +
                '<span class="text-xs text-muted">' + esc(t('employeeHome.shortcutLabelsDesc')) + '</span>' +
              '</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    bindGotoButtons(container);
  }

  function renderOwnerToday(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    if (state.profile !== 'dona') {
      window.LojumeRouter.navigate('#/inicio', true);
      return;
    }

    var esc = window.UI.esc;
    var t = window.t;
    var metrics = store.getTodayMetrics();
    var cash = state.cashSession;

    var liveBadge = state.isOnline
      ? window.UI.statusBadge('ok', t('today.liveBadge'), 'wifi')
      : window.UI.statusBadge('warn', t('sync.offlineShort'), 'wifiOff');

    var salesTicketText = metrics.count === 1
      ? t('today.singleSaleAndTicket', { ticket: store.formatMoney(metrics.avgTicketCents) })
      : t('today.salesAndTicket', { count: metrics.count, ticket: store.formatMoney(metrics.avgTicketCents) });

    var vsPctAbs = Math.abs(metrics.vsLastWeekPct);
    var vsBadge = metrics.vsLastWeekPct >= 0
      ? window.UI.statusBadge('ok', t('today.vsLastWeekUp', { pct: vsPctAbs }), 'check')
      : window.UI.statusBadge('warn', t('today.vsLastWeekDown', { pct: vsPctAbs }), 'alert');

    var maxPayBase = Math.max(metrics.totalCents, 1);
    var pixPct = Math.min(100, Math.round((metrics.pixCents / maxPayBase) * 100));
    var cardPct = Math.min(100, Math.round((metrics.cardCents / maxPayBase) * 100));
    var cashPct = Math.min(100, Math.round((metrics.cashNetCents / maxPayBase) * 100));
    var otherPct = Math.min(100, Math.round((metrics.otherCents / maxPayBase) * 100));

    var otherBarHtml = '';
    if (metrics.otherCents > 0) {
      otherBarHtml =
        '<div class="pay-bar-row">' +
          '<div class="row-between text-sm">' +
            '<span class="font-bold">' + esc(t('today.payOther')) + '</span>' +
            '<span>' + esc(store.formatMoney(metrics.otherCents)) + '</span>' +
          '</div>' +
          '<div class="pay-bar-track"><div class="pay-bar-fill pay-bar-fill--secondary" style="width:' + otherPct + '%;"></div></div>' +
        '</div>';
    }

    var alertsListHtml = '';
    if (metrics.alerts.length === 0) {
      alertsListHtml = '<div class="card text-sm text-muted">' + esc(t('today.noAlerts')) + '</div>';
    } else {
      var alertItems = '';
      for (var a = 0; a < metrics.alerts.length; a++) {
        var al = metrics.alerts[a];
        alertItems +=
          '<button type="button" class="list-item list-item--clickable" data-goto="' + esc(al.targetHash) + '">' +
            '<span class="row-wrap" style="gap:10px;flex:1;min-width:0;">' +
              '<span style="color:var(--warn-ink);display:flex;">' + window.UI.icon('alert', 18) + '</span>' +
              '<span class="text-sm font-bold" style="color:var(--fg);">' + esc(al.text) + '</span>' +
            '</span>' +
            '<span class="text-muted">' + window.UI.icon('chevronRight', 18) + '</span>' +
          '</button>';
      }
      alertsListHtml = '<div class="list-card">' + alertItems + '</div>';
    }

    var recentSales = state.sales.slice(0, 6);
    var feedHtml = '';
    if (recentSales.length === 0) {
      feedHtml = '<div class="card text-sm text-muted">' + esc(t('today.noSalesYet')) + '</div>';
    } else {
      var rows = '';
      for (var i = 0; i < recentSales.length; i++) {
        var s = recentSales[i];
        var chLabel = t('pos.channels.' + s.channel);
        var custPart = s.customer ? ' · ' + s.customer.name : '';
        var extraBadge = '';
        if (s.syncStatus === 'cancelled') {
          extraBadge = window.UI.statusBadge('err', t('sales.statusCancelled'), 'alert');
        } else if (s.syncStatus === 'pending') {
          extraBadge = window.UI.statusBadge('warn', t('sales.statusPending'), 'clock');
        } else if (s.isExchange) {
          extraBadge = window.UI.statusBadge('info', t('today.exchangeTag'), 'exchange');
        } else if (s.isNew) {
          extraBadge = window.UI.statusBadge('info', t('today.newTag'), 'check');
        }
        rows +=
          '<button type="button" class="list-item list-item--clickable" data-goto="#/vendas/' + esc(encodeURIComponent(s.id)) + '">' +
            '<div class="stack-xs" style="min-width:0;flex:1;">' +
              '<div class="row-wrap">' +
                '<span class="font-bold">' + esc(s.number) + '</span>' +
                '<span class="text-xs text-muted">' + esc(s.timeStr) + '</span>' +
                extraBadge +
              '</div>' +
              '<div class="text-sm text-muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
                esc(s.seller + ' · ' + chLabel + custPart) +
              '</div>' +
            '</div>' +
            '<div class="row-wrap" style="flex-shrink:0;">' +
              '<span class="font-bold">' + esc(store.formatMoney(s.totalCents)) + '</span>' +
              '<span class="text-muted">' + window.UI.icon('chevronRight', 18) + '</span>' +
            '</div>' +
          '</button>';
      }
      feedHtml = '<div class="list-card">' + rows + '</div>';
    }

    var latestClosedShift = (state.shiftHistory && state.shiftHistory[0]) ? state.shiftHistory[0] : null;
    var cashStatusBlock;
    if (cash.isOpen) {
      cashStatusBlock =
        '<div class="card stack-sm">' +
          '<button type="button" class="stack-xs" style="width:100%;text-align:left;" data-goto="#/caixa">' +
            '<div class="row-between">' +
              '<span class="font-bold">' + esc(t('today.cashOpenLine', { by: cash.openedBy, time: cash.openedAt })) + '</span>' +
              window.UI.statusBadge('ok', t('employeeHome.cashOpenTitle'), 'check') +
            '</div>' +
            '<div class="font-bold" style="font-size:20px;margin-top:4px;">' +
              esc(t('today.cashExpected', { amount: store.formatMoney(metrics.expectedCashCents) })) +
            '</div>' +
            '<div class="text-xs text-muted">' +
              esc(t('today.cashWithdrawalsNote', {
                opening: store.formatMoney(cash.openingCents),
                withdrawals: store.formatMoney(cash.withdrawalsCents)
              })) +
            '</div>' +
          '</button>' +
          '<div style="padding-top:6px;border-top:1px solid var(--line);">' +
            '<button type="button" class="btn btn--soft btn--sm btn--block" data-goto="#/caixa/turnos">' +
              window.UI.icon('clock', 16) +
              '<span>' + esc(t('today.viewShiftHistoryBtn')) + '</span>' +
            '</button>' +
          '</div>' +
        '</div>';
    } else {
      cashStatusBlock =
        '<div class="card stack-sm">' +
          '<button type="button" class="row-between" style="width:100%;text-align:left;" data-goto="#/caixa/turnos">' +
            '<div class="stack-xs">' +
              '<span class="font-bold">' + esc(t('today.cashClosedLine')) + '</span>' +
              (latestClosedShift
                ? '<span class="text-xs text-muted">' +
                    esc(t('today.cashClosedLastLine', { time: latestClosedShift.closedAt, by: latestClosedShift.closedBy })) +
                  '</span>'
                : '') +
            '</div>' +
            window.UI.statusBadge('warn', t('today.cashClosedLine'), 'clock') +
          '</button>' +
          '<button type="button" class="btn btn--soft btn--sm btn--block" data-goto="#/caixa/turnos">' +
            window.UI.icon('clock', 16) +
            '<span>' + esc(t('today.viewShiftHistoryBtn')) + '</span>' +
          '</button>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="page-content page-content--wide stack-lg">' +
        '<div class="row-between">' +
          '<h1 style="font-size:22px;">' + esc(t('today.headerSub')) + '</h1>' +
          liveBadge +
        '</div>' +

        '<div class="dashboard-grid stack-lg">' +
          '<div class="stack-md">' +
            '<div class="card card--highlight kpi-card stack-xs">' +
              '<span class="text-sm text-muted font-bold">' + esc(t('today.totalLabel')) + '</span>' +
              '<div class="big-number big-number--xl">' + esc(store.formatMoney(metrics.totalCents)) + '</div>' +
              '<div class="kpi-meta">' +
                '<span>' + esc(salesTicketText) + '</span>' +
                vsBadge +
              '</div>' +
            '</div>' +

            '<div class="card stack-md">' +
              '<h2 class="section-title">' + esc(t('today.paymentsTitle')) + '</h2>' +
              '<div class="pay-bars">' +
                '<div class="pay-bar-row">' +
                  '<div class="row-between text-sm">' +
                    '<span class="font-bold">' + esc(t('today.payPix')) + '</span>' +
                    '<span class="font-bold">' + esc(store.formatMoney(metrics.pixCents)) + '</span>' +
                  '</div>' +
                  '<div class="pay-bar-track"><div class="pay-bar-fill" style="width:' + pixPct + '%;"></div></div>' +
                '</div>' +

                '<div class="pay-bar-row">' +
                  '<div class="row-between text-sm">' +
                    '<span class="font-bold">' + esc(t('today.payCard')) + '</span>' +
                    '<span class="font-bold">' + esc(store.formatMoney(metrics.cardCents)) + '</span>' +
                  '</div>' +
                  '<div class="pay-bar-track"><div class="pay-bar-fill pay-bar-fill--secondary" style="width:' + cardPct + '%;"></div></div>' +
                '</div>' +

                '<div class="pay-bar-row">' +
                  '<div class="row-between text-sm">' +
                    '<span class="font-bold">' + esc(t('today.payCash')) + '</span>' +
                    '<span class="font-bold">' + esc(store.formatMoney(metrics.cashNetCents)) + '</span>' +
                  '</div>' +
                  '<div class="pay-bar-track"><div class="pay-bar-fill pay-bar-fill--cash" style="width:' + cashPct + '%;"></div></div>' +
                '</div>' +
                otherBarHtml +
              '</div>' +
            '</div>' +

            cashStatusBlock +
          '</div>' +

          '<div class="stack-md">' +
            '<div class="stack-sm">' +
              '<h2 class="section-title">' + esc(t('today.alertsTitle', { count: metrics.alerts.length })) + '</h2>' +
              alertsListHtml +
            '</div>' +

            '<div class="stack-sm">' +
              '<div class="row-between">' +
                '<h2 class="section-title">' + esc(t('today.feedTitle')) + '</h2>' +
                '<button type="button" class="btn btn--soft btn--sm" data-goto="#/vendas">' + esc(t('today.viewAllSales')) + '</button>' +
              '</div>' +
              feedHtml +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    bindGotoButtons(container);
  }

  function renderNotifications(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;
    var unreadCount = store.getUnreadNotificationCount();

    var listHtml = '';
    if (state.notifications.length === 0) {
      listHtml =
        '<div class="empty-state">' +
          '<div class="empty-state__icon">' + window.UI.icon('bell', 24) + '</div>' +
          '<p class="text-muted">' + esc(t('notifications.empty')) + '</p>' +
        '</div>';
    } else {
      var rows = '';
      for (var i = 0; i < state.notifications.length; i++) {
        var n = state.notifications[i];
        var cls = 'list-item list-item--clickable' + (n.unread ? ' list-item--unread' : '');
        rows +=
          '<button type="button" class="' + cls + '" data-notif-id="' + esc(n.id) + '" data-notif-target="' + esc(n.targetHash || '') + '">' +
            '<div class="stack-xs" style="flex:1;min-width:0;">' +
              '<div class="row-between">' +
                '<span class="font-bold" style="font-size:15px;">' + esc(n.title) + '</span>' +
                '<span class="text-xs text-muted" style="flex-shrink:0;">' + esc(n.time) + '</span>' +
              '</div>' +
              '<p class="text-sm text-muted">' + esc(n.body) + '</p>' +
            '</div>' +
            (n.unread
              ? '<span class="unread-dot" title="' + esc(t('notifications.unreadLabel')) + '"></span>'
              : '<span class="text-muted">' + window.UI.icon('chevronRight', 18) + '</span>') +
          '</button>';
      }
      listHtml = '<div class="list-card">' + rows + '</div>';
    }

    container.innerHTML =
      '<div class="page-content stack-md">' +
        '<div class="row-between">' +
          '<h1 style="font-size:22px;">' + esc(t('notifications.title')) + '</h1>' +
          (unreadCount > 0
            ? '<button type="button" class="btn btn--soft btn--sm" id="mark-all-read-btn">' + esc(t('notifications.markAllRead')) + '</button>'
            : '') +
        '</div>' +
        listHtml +
      '</div>';

    var markAllBtn = document.getElementById('mark-all-read-btn');
    if (markAllBtn) {
      markAllBtn.addEventListener('click', function () {
        store.markAllNotificationsRead();
      });
    }

    var notifBtns = container.querySelectorAll('[data-notif-id]');
    for (var j = 0; j < notifBtns.length; j++) {
      notifBtns[j].addEventListener('click', function () {
        var id = this.getAttribute('data-notif-id');
        var target = this.getAttribute('data-notif-target');
        store.markNotificationRead(id);
        if (target && target !== '#/notificacoes') {
          window.LojumeRouter.navigate(target);
        }
      });
    }
  }

  function bindGotoButtons(container) {
    var els = container.querySelectorAll('[data-goto]');
    for (var i = 0; i < els.length; i++) {
      els[i].addEventListener('click', function () {
        var hash = this.getAttribute('data-goto');
        if (hash) window.LojumeRouter.navigate(hash);
      });
    }
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderEmployeeHome = renderEmployeeHome;
  window.LojumeScreens.renderOwnerToday = renderOwnerToday;
  window.LojumeScreens.renderNotifications = renderNotifications;
})();
