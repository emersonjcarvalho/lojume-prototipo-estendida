/* "Mais" hub (#/mais) */
(function () {
  'use strict';

  function renderMoreMenu(container) {
    var store = window.LojumeStore;
    var state = store.getState();
    var operator = store.getActiveOperator();
    var esc = window.UI.esc;
    var t = window.t;

    var operationItems = [
      { hash: '#/caixa', icon: 'cash', label: t('nav.cashRegister') },
      { hash: '#/compras', icon: 'bag', label: t('nav.tripPurchase') },
      { hash: '#/estoque/novo', icon: 'plus', label: t('nav.newProduct') },
      { hash: '#/clientes', icon: 'user', label: t('nav.customers') },
      { hash: '#/etiquetas', icon: 'barcode', label: t('nav.labels') },
      { hash: '#/impressora', icon: 'printer', label: t('nav.printer') }
    ];

    var opRows = '';
    for (var i = 0; i < operationItems.length; i++) {
      var it = operationItems[i];
      opRows +=
        '<button type="button" class="list-item list-item--clickable" data-goto="' + esc(it.hash) + '">' +
          '<span class="row-wrap" style="gap:12px;">' +
            '<span style="color:var(--primary);display:flex;">' + window.UI.icon(it.icon, 20) + '</span>' +
            '<span class="font-bold">' + esc(it.label) + '</span>' +
          '</span>' +
          '<span class="row-wrap">' +
            '<span class="text-muted">' + window.UI.icon('chevronRight', 18) + '</span>' +
          '</span>' +
        '</button>';
    }

    var ownerSectionHtml = '';
    if (state.profile === 'dona') {
      var unread = store.getUnreadNotificationCount();
      var ownerItems = [
        { hash: '#/notificacoes', icon: 'bell', label: t('nav.notifications'), badge: unread > 0 ? String(unread) : '' },
        { hash: '#/reposicao', icon: 'box', label: t('nav.restockList') },
        { hash: '#/caixa/turnos', icon: 'clock', label: t('nav.shiftHistory') },
        { hash: '#/equipe', icon: 'user', label: t('nav.team') },
        { hash: '#/configuracoes', icon: 'sliders', label: t('nav.settings') }
      ];
      var ownerRows = '';
      for (var j = 0; j < ownerItems.length; j++) {
        var oit = ownerItems[j];
        ownerRows +=
          '<button type="button" class="list-item list-item--clickable" data-goto="' + esc(oit.hash) + '">' +
            '<span class="row-wrap" style="gap:12px;">' +
              '<span style="color:var(--primary);display:flex;">' + window.UI.icon(oit.icon, 20) + '</span>' +
              '<span class="font-bold">' + esc(oit.label) + '</span>' +
            '</span>' +
            '<span class="row-wrap">' +
              (oit.badge ? window.UI.statusBadge('info', oit.badge, 'bell') : '') +
              '<span class="text-muted">' + window.UI.icon('chevronRight', 18) + '</span>' +
            '</span>' +
          '</button>';
      }
      ownerSectionHtml =
        '<div class="stack-xs">' +
          '<h2 class="section-title">' + esc(t('more.ownerSection')) + '</h2>' +
          '<div class="list-card">' + ownerRows + '</div>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="page-content stack-lg">' +
        '<div class="stack-xs">' +
          '<h2 class="section-title">' + esc(t('more.profileSection')) + '</h2>' +
          '<div class="card stack-sm">' +
            '<div class="row-between">' +
              '<div class="row-wrap" style="gap:12px;">' +
                '<span class="avatar avatar--primary">' + esc(operator.initials) + '</span>' +
                '<div class="stack-xs">' +
                  '<span class="font-bold" style="font-size:17px;">' + esc(operator.name) + '</span>' +
                  '<span class="text-xs text-muted">' + esc(operator.roleLabel) + ' · ' + esc(store.getStoreInfo().name) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn btn--secondary btn--sm btn--block" data-goto="#/">' +
              esc(t('more.switchProfileBtn')) +
            '</button>' +
          '</div>' +
        '</div>' +

        '<div class="stack-xs">' +
          '<h2 class="section-title">' + esc(t('more.operationsSection')) + '</h2>' +
          '<div class="list-card">' + opRows + '</div>' +
        '</div>' +

        ownerSectionHtml +

        '<div class="stack-xs">' +
          '<h2 class="section-title">' + esc(t('more.demoSection')) + '</h2>' +
          '<button type="button" class="btn btn--soft btn--block" id="more-open-demo-btn">' +
            window.UI.icon('sliders', 18) +
            '<span>' + esc(t('more.openDemoBtn')) + '</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    var gotoEls = container.querySelectorAll('[data-goto]');
    for (var g = 0; g < gotoEls.length; g++) {
      gotoEls[g].addEventListener('click', function () {
        window.LojumeRouter.navigate(this.getAttribute('data-goto'));
      });
    }

    var demoBtn = document.getElementById('more-open-demo-btn');
    if (demoBtn) {
      demoBtn.addEventListener('click', function () {
        if (window.LojumeApp && typeof window.LojumeApp.openDemoPanel === 'function') {
          window.LojumeApp.openDemoPanel();
        }
      });
    }
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderMoreMenu = renderMoreMenu;
})();
