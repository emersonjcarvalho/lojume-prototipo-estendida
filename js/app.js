/* Main application shell, navigation chrome, Demo panel, triple-tap detector, and boot */
(function () {
  'use strict';

  var isDemoModalOpen = false;
  var lastIsDesktop = window.innerWidth >= 1280;

  function getRouteMeta(match) {
    var store = window.LojumeStore;
    var state = store.getState();
    var t = window.t;
    var homeHash = state.profile === 'dona' ? '#/hoje' : '#/inicio';

    switch (match.pattern) {
      case '/':
        return { isPicker: true, title: t('brand.name'), tab: '' };
      case '/inicio':
        return { title: t('employeeHome.title'), tab: 'home', backHash: null };
      case '/hoje':
        return { title: t('today.title'), tab: 'home', backHash: null };
      case '/notificacoes':
        return { title: t('notifications.title'), tab: 'notifications', backHash: homeHash };
      case '/vender':
        return {
          title: window.innerWidth >= 1280 ? t('pos.titleDesktop') : t('pos.titleMobile'),
          tab: 'sell',
          backHash: null
        };
      case '/vender/escanear':
        return { title: t('scan.title'), tab: 'sell', backHash: '#/vender' };
      case '/vender/pagamento':
        return {
          title: window.innerWidth >= 1280 ? t('pos.titleDesktop') : t('payment.title'),
          tab: 'sell',
          backHash: window.innerWidth >= 1280 ? null : '#/vender'
        };
      case '/venda-concluida/:id':
        return { title: t('completed.title'), tab: 'sell', backHash: null };
      case '/recibo/:id':
        var backFromReceipt = (match.query && match.query.via === '2')
          ? '#/vendas/' + encodeURIComponent(match.params.id)
          : '#/venda-concluida/' + encodeURIComponent(match.params.id);
        return { title: t('receipt.title'), tab: 'sales', backHash: backFromReceipt };
      case '/vendas':
        return { title: t('sales.title'), tab: 'sales', backHash: null };
      case '/vendas/:id':
        return { title: t('sales.detailTitle'), tab: 'sales', backHash: '#/vendas' };
      case '/vendas/:id/cancelar':
        return {
          title: t('cancelSale.title'),
          tab: 'sales',
          backHash: '#/vendas/' + encodeURIComponent(match.params.id)
        };
      case '/vendas/:id/troca':
        return {
          title: t('exchange.title'),
          tab: 'sales',
          backHash: '#/vendas/' + encodeURIComponent(match.params.id)
        };
      case '/troca':
        return { title: t('exchange.standaloneTitle'), tab: 'sales', backHash: '#/vendas' };
      case '/estoque':
        return { title: t('stock.title'), tab: 'stock', backHash: null };
      case '/estoque/novo':
        return { title: t('newProduct.title'), tab: 'stock', backHash: '#/estoque' };
      case '/estoque/:slug':
        return { title: t('stock.detailTitle'), tab: 'stock', backHash: '#/estoque' };
      case '/mais':
        return { title: t('more.title'), tab: 'more', backHash: null };
      case '/caixa':
        return { title: t('cash.hubTitle'), tab: 'more', backHash: homeHash };
      case '/caixa/abrir':
        return { title: t('cash.openTitle'), tab: 'more', backHash: '#/caixa' };
      case '/caixa/movimento':
        return { title: t('cash.movementTitle'), tab: 'more', backHash: '#/caixa' };
      case '/caixa/fechar':
        return { title: t('cash.closeTitle'), tab: 'more', backHash: '#/caixa' };
      case '/caixa/comprovante/:id':
        return { title: t('cash.receiptTitle'), tab: 'more', backHash: '#/caixa' };
      case '/caixa/turnos':
        return { title: t('cash.historyTitle'), tab: 'more', backHash: '#/caixa' };
      case '/compras':
        return { title: t('tripPurchase.title'), tab: 'more', backHash: '#/mais' };
      case '/reposicao':
        return { title: t('restock.title'), tab: 'more', backHash: '#/mais' };
      case '/clientes':
        return { title: t('customersScreen.title'), tab: 'more', backHash: '#/mais' };
      case '/clientes/:id':
        return { title: t('customersScreen.profileTitle'), tab: 'more', backHash: '#/clientes' };
      case '/etiquetas':
        return { title: t('labels.title'), tab: 'more', backHash: '#/mais' };
      case '/etiquetas/previa':
        return { title: t('labels.previewTitle'), tab: 'more', backHash: '#/etiquetas' };
      case '/impressora':
        return {
          title: t('printer.title'),
          tab: 'more',
          backHash: (match.query && match.query.return) ? match.query.return : '#/mais'
        };
      case '/equipe':
        return { title: t('teamScreen.title'), tab: 'more', backHash: '#/mais' };
      case '/configuracoes':
        return { title: t('settingsScreen.title'), tab: 'more', backHash: '#/mais' };
      default:
        return { title: t('brand.name'), tab: 'home', backHash: null };
    }
  }

  function buildSidebarHtml(meta) {
    var store = window.LojumeStore;
    var state = store.getState();
    var operator = store.getActiveOperator();
    var esc = window.UI.esc;
    var t = window.t;
    var homeHash = state.profile === 'dona' ? '#/hoje' : '#/inicio';
    var homeLabel = state.profile === 'dona' ? t('nav.today') : t('nav.home');
    var unread = store.getUnreadNotificationCount();

    var primaryLinks = [
      { hash: homeHash, icon: 'home', label: homeLabel, active: meta.tab === 'home' },
      { hash: '#/vender', icon: 'tag', label: t('nav.sell'), active: meta.tab === 'sell', primary: true },
      { hash: '#/vendas', icon: 'receipt', label: t('nav.sales'), active: meta.tab === 'sales' },
      { hash: '#/estoque', icon: 'box', label: t('nav.stock'), active: meta.tab === 'stock' }
    ];

    if (state.profile === 'dona') {
      primaryLinks.push({
        hash: '#/notificacoes',
        icon: 'bell',
        label: t('nav.notifications') + (unread > 0 ? ' (' + unread + ')' : ''),
        active: meta.tab === 'notifications'
      });
    }

    var moreLinks = [
      { hash: '#/caixa', icon: 'cash', label: t('nav.cashRegister') },
      { hash: '#/compras', icon: 'bag', label: t('nav.tripPurchase') }
    ];
    if (state.profile === 'dona') {
      moreLinks.push({ hash: '#/reposicao', icon: 'grid', label: t('nav.restockList') });
    }
    moreLinks.push(
      { hash: '#/clientes', icon: 'user', label: t('nav.customers') },
      { hash: '#/etiquetas', icon: 'barcode', label: t('nav.labels') },
      { hash: '#/impressora', icon: 'printer', label: t('nav.printer') }
    );
    if (state.profile === 'dona') {
      moreLinks.push({ hash: '#/equipe', icon: 'shield', label: t('nav.team') });
      moreLinks.push({ hash: '#/configuracoes', icon: 'sliders', label: t('nav.settings') });
    }

    var curPath = window.LojumeRouter.getCurrent().path;
    var activeMoreHash = null;
    for (var m = 0; m < moreLinks.length; m++) {
      var basePath = moreLinks[m].hash.slice(1);
      if (curPath === basePath || curPath.indexOf(basePath + '/') === 0) {
        if (!activeMoreHash || moreLinks[m].hash.length > activeMoreHash.length) {
          activeMoreHash = moreLinks[m].hash;
        }
      }
    }

    var mainNavItems = '';
    for (var i = 0; i < primaryLinks.length; i++) {
      var lk = primaryLinks[i];
      var isPrimaryActive = !activeMoreHash && lk.active;
      var cls = 'sidebar-nav__item' +
        (lk.primary ? ' sidebar-nav__item--primary' : '') +
        (isPrimaryActive ? ' is-active' : '');
      mainNavItems +=
        '<a href="' + esc(lk.hash) + '" class="' + cls + '" title="' + esc(lk.label) + '">' +
          '<span class="sidebar-nav__icon">' + window.UI.icon(lk.icon, 20) + '</span>' +
          '<span class="sidebar-nav__label">' + esc(lk.label) + '</span>' +
        '</a>';
    }

    var secondaryNavItems = '';
    for (var j = 0; j < moreLinks.length; j++) {
      var ml = moreLinks[j];
      var isAct = activeMoreHash === ml.hash;
      secondaryNavItems +=
        '<a href="' + esc(ml.hash) + '" class="sidebar-nav__item' + (isAct ? ' is-active' : '') + '" title="' + esc(ml.label) + '">' +
          '<span class="sidebar-nav__icon">' + window.UI.icon(ml.icon, 19) + '</span>' +
          '<span class="sidebar-nav__label">' + esc(ml.label) + '</span>' +
        '</a>';
    }

    return (
      '<aside class="sidebar" aria-label="' + esc(t('nav.sidebarAria')) + '">' +
        '<div class="sidebar__top">' +
          '<div>' + window.UI.brandLogoHtml(false) + '</div>' +
          '<nav class="sidebar-nav">' + mainNavItems + '</nav>' +
          '<div class="sidebar-nav">' +
            '<div class="sidebar-section-label">' + esc(t('nav.moreSection')) + '</div>' +
            secondaryNavItems +
          '</div>' +
        '</div>' +
        '<div class="sidebar__bottom">' +
          '<button type="button" class="sidebar-demo-link" id="sidebar-demo-btn" title="' + esc(t('demo.title')) + '">' +
            '<span class="sidebar-nav__icon">' + window.UI.icon('sliders', 17) + '</span>' +
            '<span class="sidebar-demo-link__label">' + esc(t('demo.fabLabel')) + '</span>' +
          '</button>' +
          '<a href="#/" class="sidebar-profile" title="' + esc(t('nav.switchProfile')) + '">' +
            '<span class="avatar avatar--sm avatar--primary">' + esc(operator.initials) + '</span>' +
            '<span class="sidebar-profile__info stack-xs">' +
              '<span class="font-bold text-sm" style="display:block;color:var(--fg);">' + esc(operator.name) + '</span>' +
              '<span class="text-xs text-muted" style="display:block;">' + esc(operator.roleLabel) + '</span>' +
            '</span>' +
          '</a>' +
        '</div>' +
      '</aside>'
    );
  }

  function buildTopbarHtml(meta) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    var syncPillHtml;
    if (state.syncingCount > 0) {
      syncPillHtml =
        '<span class="sync-pill sync-pill--syncing">' +
          window.UI.icon('sync', 14) +
          '<span>' + esc(t('sync.syncingShort')) + '</span>' +
        '</span>';
    } else if (state.isOnline) {
      syncPillHtml =
        '<span class="sync-pill sync-pill--online">' +
          window.UI.icon('wifi', 14) +
          '<span>' + esc(t('sync.online')) + '</span>' +
        '</span>';
    } else {
      syncPillHtml =
        '<span class="sync-pill sync-pill--offline">' +
          window.UI.icon('wifiOff', 14) +
          '<span>' + esc(t('sync.offlineShort')) + '</span>' +
        '</span>';
    }

    var bellHtml = '';
    if (state.profile === 'dona') {
      var unread = store.getUnreadNotificationCount();
      bellHtml =
        '<button type="button" class="icon-btn" id="topbar-bell-btn" aria-label="' + esc(t('nav.notifications')) + '">' +
          window.UI.icon('bell', 20) +
          (unread > 0 ? '<span class="icon-btn__dot">' + unread + '</span>' : '') +
        '</button>';
    }

    var backBtnHtml = meta.backHash
      ? '<button type="button" class="icon-btn" id="topbar-back-btn" aria-label="' + esc(t('nav.back')) + '">' +
          window.UI.icon('arrowLeft', 20) +
        '</button>'
      : '';

    return (
      '<header class="topbar">' +
        '<div class="topbar__left">' +
          backBtnHtml +
          window.UI.brandLogoHtml(true) +
          '<span class="topbar__title">' + esc(meta.title) + '</span>' +
        '</div>' +
        '<div class="topbar__right">' +
          syncPillHtml +
          bellHtml +
        '</div>' +
      '</header>'
    );
  }

  function buildConnectionBannerHtml() {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;

    if (state.syncingCount > 0) {
      var syncMsg = state.syncingCount === 1
        ? t('sync.syncingOne')
        : t('sync.syncingMany', { count: state.syncingCount });
      return (
        '<div class="conn-banner conn-banner--syncing" role="status">' +
          window.UI.icon('sync', 18) +
          '<span>' + esc(syncMsg) + '</span>' +
        '</div>'
      );
    }

    if (!state.isOnline) {
      var metrics = store.getTodayMetrics();
      var suffix = metrics.pendingCount > 0
        ? ' ' + t('sync.offlinePendingSuffix', { count: metrics.pendingCount })
        : '';
      return (
        '<div class="conn-banner conn-banner--offline" role="status">' +
          window.UI.icon('wifiOff', 18) +
          '<span>' + esc(t('sync.offlineBanner') + suffix) + '</span>' +
        '</div>'
      );
    }

    return '';
  }

  function buildBottomTabbarHtml(meta) {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;
    var homeHash = state.profile === 'dona' ? '#/hoje' : '#/inicio';
    var homeLabel = state.profile === 'dona' ? t('nav.today') : t('nav.home');

    return (
      '<nav class="tabbar" aria-label="' + esc(t('nav.tabbarAria')) + '">' +
        '<a href="' + esc(homeHash) + '" class="tabbar__item' + (meta.tab === 'home' ? ' is-active' : '') + '">' +
          window.UI.icon('home', 21) +
          '<span>' + esc(homeLabel) + '</span>' +
        '</a>' +
        '<a href="#/vendas" class="tabbar__item' + (meta.tab === 'sales' ? ' is-active' : '') + '">' +
          window.UI.icon('receipt', 21) +
          '<span>' + esc(t('nav.sales')) + '</span>' +
        '</a>' +
        '<a href="#/vender" class="tabbar__item tabbar__item--sell' + (meta.tab === 'sell' ? ' is-active' : '') + '">' +
          '<span class="tabbar__sell-pill">' +
            window.UI.icon('tag', 19) +
            '<span>' + esc(t('nav.sell')) + '</span>' +
          '</span>' +
        '</a>' +
        '<a href="#/estoque" class="tabbar__item' + (meta.tab === 'stock' ? ' is-active' : '') + '">' +
          window.UI.icon('box', 21) +
          '<span>' + esc(t('nav.stock')) + '</span>' +
        '</a>' +
        '<a href="#/mais" class="tabbar__item' + (meta.tab === 'more' ? ' is-active' : '') + '">' +
          window.UI.icon('more', 21) +
          '<span>' + esc(t('nav.more')) + '</span>' +
        '</a>' +
      '</nav>'
    );
  }

  function buildDemoFabHtml() {
    var esc = window.UI.esc;
    var t = window.t;
    return (
      '<button type="button" class="demo-fab" id="global-demo-fab">' +
        window.UI.icon('sliders', 16) +
        '<span>' + esc(t('demo.fabLabel')) + '</span>' +
      '</button>'
    );
  }

  /* Demo Panel Modal */
  function openDemoPanel() {
    var store = window.LojumeStore;
    var state = store.getState();
    var esc = window.UI.esc;
    var t = window.t;
    isDemoModalOpen = true;

    var html =
      '<div class="row-between">' +
        '<div class="stack-xs">' +
          '<h3 style="font-size:20px;">' + esc(t('demo.title')) + '</h3>' +
          '<p class="text-xs text-muted">' + esc(t('demo.subtitle')) + '</p>' +
        '</div>' +
        '<button type="button" class="icon-btn" id="demo-close-btn" aria-label="' + esc(t('nav.close')) + '">' + window.UI.icon('close', 20) + '</button>' +
      '</div>' +

      '<div class="stack-xs">' +
        '<span class="field__label">' + esc(t('demo.profileLabel')) + '</span>' +
        '<div class="chip-row">' +
          '<button type="button" class="chip' + (state.profile === 'funcionaria' ? ' is-selected' : '') + '" data-demo-profile="funcionaria">' +
            esc(t('picker.jessicaName')) +
          '</button>' +
          '<button type="button" class="chip' + (state.profile === 'dona' ? ' is-selected' : '') + '" data-demo-profile="dona">' +
            esc(t('picker.deboraName')) +
          '</button>' +
        '</div>' +
      '</div>' +

      '<div class="stack-xs">' +
        '<span class="field__label">' + esc(t('demo.connectionLabel')) + '</span>' +
        '<div class="chip-row">' +
          '<button type="button" class="chip' + (state.isOnline ? ' is-selected' : '') + '" data-demo-online="1">' +
            window.UI.icon('wifi', 16) +
            '<span>' + esc(t('demo.onlineBtn')) + '</span>' +
          '</button>' +
          '<button type="button" class="chip' + (!state.isOnline ? ' is-selected' : '') + '" data-demo-online="0">' +
            window.UI.icon('wifiOff', 16) +
            '<span>' + esc(t('demo.offlineBtn')) + '</span>' +
          '</button>' +
        '</div>' +
      '</div>' +

      '<div class="stack-xs">' +
        '<span class="field__label">' + esc(t('demo.cashStateLabel')) + '</span>' +
        '<div class="chip-row">' +
          '<button type="button" class="chip' + (state.cashSession.isOpen ? ' is-selected' : '') + '" data-demo-cash="1">' +
            esc(t('demo.cashOpenBtn')) +
          '</button>' +
          '<button type="button" class="chip' + (!state.cashSession.isOpen ? ' is-selected' : '') + '" data-demo-cash="0">' +
            esc(t('demo.cashClosedBtn')) +
          '</button>' +
        '</div>' +
      '</div>' +

      '<div class="stack-xs">' +
        '<span class="field__label">' + esc(t('demo.printerStateLabel')) + '</span>' +
        '<div class="chip-row">' +
          '<button type="button" class="chip' + (store.getPairedPrinter() ? ' is-selected' : '') + '" data-demo-printer="1">' +
            esc(t('demo.printerPairedBtn')) +
          '</button>' +
          '<button type="button" class="chip' + (!store.getPairedPrinter() ? ' is-selected' : '') + '" data-demo-printer="0">' +
            esc(t('demo.printerUnpairedBtn')) +
          '</button>' +
        '</div>' +
      '</div>' +

      '<div class="stack-sm" style="padding-top:4px;border-top:1px solid var(--line);">' +
        '<button type="button" class="btn btn--soft btn--block" id="demo-trigger-push">' +
          window.UI.icon('bell', 18) +
          '<span>' + esc(t('demo.triggerPushBtn')) + '</span>' +
        '</button>' +
        '<button type="button" class="btn btn--danger btn--block" id="demo-reset-data">' +
          window.UI.icon('sync', 18) +
          '<span>' + esc(t('demo.resetDataBtn')) + '</span>' +
        '</button>' +
      '</div>';

    var box = window.UI.openModal(html, {
      variant: 'dialog',
      onClose: function () {
        isDemoModalOpen = false;
      }
    });
    if (!box) return;

    var closeBtn = document.getElementById('demo-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', window.UI.closeModal);

    var profBtns = box.querySelectorAll('[data-demo-profile]');
    for (var i = 0; i < profBtns.length; i++) {
      profBtns[i].addEventListener('click', function () {
        var nextProf = this.getAttribute('data-demo-profile');
        store.setProfile(nextProf);
        var curPath = window.LojumeRouter.getCurrent().path;
        if (curPath === '/' || curPath === '/inicio' || curPath === '/hoje') {
          window.LojumeRouter.navigate(nextProf === 'dona' ? '#/hoje' : '#/inicio');
        }
        openDemoPanel();
      });
    }

    var onlineBtns = box.querySelectorAll('[data-demo-online]');
    for (var j = 0; j < onlineBtns.length; j++) {
      onlineBtns[j].addEventListener('click', function () {
        var toOnline = this.getAttribute('data-demo-online') === '1';
        store.setOnline(toOnline, function (syncedNumbers) {
          if (syncedNumbers.length === 1) {
            window.UI.toast(t('sync.syncedToastOne', { num: syncedNumbers[0] }), 'ok');
          } else if (syncedNumbers.length > 1) {
            window.UI.toast(t('sync.syncedToastMany', { count: syncedNumbers.length }), 'ok');
          }
        });
        openDemoPanel();
      });
    }

    var cashBtns = box.querySelectorAll('[data-demo-cash]');
    for (var c = 0; c < cashBtns.length; c++) {
      cashBtns[c].addEventListener('click', function () {
        var toOpen = this.getAttribute('data-demo-cash') === '1';
        store.setCashOpen(toOpen);
        openDemoPanel();
      });
    }

    var printerBtns = box.querySelectorAll('[data-demo-printer]');
    for (var pr = 0; pr < printerBtns.length; pr++) {
      printerBtns[pr].addEventListener('click', function () {
        store.pairPrinter(this.getAttribute('data-demo-printer') === '1' ? 'printer-80' : null);
        openDemoPanel();
      });
    }

    var pushBtn = document.getElementById('demo-trigger-push');
    if (pushBtn) {
      pushBtn.addEventListener('click', function () {
        var pushText = store.triggerSimulatedNotification();
        window.UI.closeModal();
        window.UI.showPushBanner(pushText, '#/notificacoes');
      });
    }

    var resetBtn = document.getElementById('demo-reset-data');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        window.UI.closeModal();
        store.resetData();
        window.UI.toast(t('demo.resetConfirmToast'), 'ok');
        renderCurrentRoute();
      });
    }
  }

  /* Render active route inside shell */
  function renderCurrentRoute(isFreshNavigation) {
    var appRoot = document.getElementById('app');
    if (!appRoot) return;

    var match = window.LojumeRouter.getCurrent();
    if (!match || !match.config) return;

    var meta = getRouteMeta(match);
    var brandName = window.t('brand.name');
    document.title = (!meta.title || meta.title === brandName)
      ? brandName
      : (meta.title + ' · ' + brandName);

    /* Close stray route modals when navigating away from desktop payment */
    if (isFreshNavigation && match.pattern !== '/vender/pagamento' && !isDemoModalOpen) {
      window.UI.closeModal();
    }

    if (meta.isPicker) {
      appRoot.innerHTML =
        '<div class="app-shell app-shell--picker">' +
          '<main id="screen-container"></main>' +
          buildDemoFabHtml() +
        '</div>';
      var pickerContainer = document.getElementById('screen-container');
      match.config.render(pickerContainer, match.params, match.query);
      bindShellEvents(meta);
      return;
    }

    appRoot.innerHTML =
      '<div class="app-shell">' +
        buildSidebarHtml(meta) +
        '<div class="main-area">' +
          buildTopbarHtml(meta) +
          buildConnectionBannerHtml() +
          '<main id="screen-container" style="flex:1;display:flex;flex-direction:column;"></main>' +
        '</div>' +
        buildBottomTabbarHtml(meta) +
        buildDemoFabHtml() +
      '</div>';

    var screenContainer = document.getElementById('screen-container');
    match.config.render(screenContainer, match.params, match.query);
    bindShellEvents(meta);

    if (isFreshNavigation && match.pattern === '/vender' && window.innerWidth >= 1280) {
      window.LojumeScreens.focusPosSearch();
    }
  }

  function bindShellEvents(meta) {
    var backBtn = document.getElementById('topbar-back-btn');
    if (backBtn && meta.backHash) {
      backBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate(meta.backHash);
      });
    }

    var bellBtn = document.getElementById('topbar-bell-btn');
    if (bellBtn) {
      bellBtn.addEventListener('click', function () {
        window.LojumeRouter.navigate('#/notificacoes');
      });
    }

    var demoFab = document.getElementById('global-demo-fab');
    if (demoFab) {
      demoFab.addEventListener('click', openDemoPanel);
    }

    var sidebarDemoBtn = document.getElementById('sidebar-demo-btn');
    if (sidebarDemoBtn) {
      sidebarDemoBtn.addEventListener('click', openDemoPanel);
    }
  }

  /* Triple-tap on logo anywhere opens Demo panel */
  function setupTripleTapLogo() {
    var tapTimes = [];
    document.addEventListener('click', function (e) {
      var logoBtn = e.target && e.target.closest ? e.target.closest('[data-logo-tap="1"]') : null;
      if (!logoBtn) return;
      var now = Date.now();
      tapTimes.push(now);
      tapTimes = tapTimes.filter(function (ts) { return now - ts < 750; });
      if (tapTimes.length >= 3) {
        tapTimes = [];
        openDemoPanel();
      }
    });
  }

  /* Global keyboard shortcuts: Esc, F2, F8 */
  function setupKeyboardShortcuts() {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var cur = window.LojumeRouter.getCurrent();
        if (window.UI.isModalOpen()) {
          e.preventDefault();
          var wasDesktopPay = cur && cur.pattern === '/vender/pagamento' && !isDemoModalOpen;
          window.UI.closeModal();
          if (wasDesktopPay) {
            window.LojumeRouter.navigate('#/vender');
          }
          return;
        }
        if (cur) {
          var meta = getRouteMeta(cur);
          if (meta.backHash) {
            e.preventDefault();
            window.LojumeRouter.navigate(meta.backHash);
          }
        }
        return;
      }

      if (window.LojumeScreens && typeof window.LojumeScreens.handlePosShortcuts === 'function') {
        window.LojumeScreens.handlePosShortcuts(e);
      }
    });
  }

  function registerAllRoutes() {
    var R = window.LojumeRouter;
    var S = window.LojumeScreens;

    R.register('/', { render: S.renderProfilePicker });
    R.register('/inicio', { render: S.renderEmployeeHome });
    R.register('/hoje', { render: S.renderOwnerToday });
    R.register('/notificacoes', { render: S.renderNotifications });
    R.register('/vender', { render: S.renderPos });
    R.register('/vender/escanear', { render: S.renderCameraScanScreen });
    R.register('/vender/pagamento', { render: S.renderPaymentScreen });
    R.register('/venda-concluida/:id', { render: S.renderSaleCompleted });
    R.register('/recibo/:id', { render: S.renderReceiptPreview });
    R.register('/vendas', { render: S.renderSalesList });
    R.register('/vendas/:id', { render: S.renderSaleDetail });
    R.register('/vendas/:id/cancelar', { render: S.renderCancelSale });
    R.register('/vendas/:id/troca', { render: S.renderExchangeScreen });
    R.register('/troca', { render: S.renderExchangeScreen });
    R.register('/estoque', { render: S.renderStockList });
    R.register('/estoque/novo', { render: S.renderNewProduct });
    R.register('/estoque/:slug', { render: S.renderProductGrid });
    R.register('/mais', { render: S.renderMoreMenu });
    R.register('/caixa', { render: S.renderCashHub });
    R.register('/caixa/abrir', { render: S.renderOpenCash });
    R.register('/caixa/movimento', { render: S.renderCashMovement });
    R.register('/caixa/fechar', { render: S.renderCloseCash });
    R.register('/caixa/comprovante/:id', { render: S.renderClosingReceipt });
    R.register('/caixa/turnos', { render: S.renderShiftHistory });
    R.register('/compras', { render: S.renderTripPurchase });
    R.register('/reposicao', { render: S.renderRestockList });
    R.register('/clientes', { render: S.renderCustomers });
    R.register('/clientes/:id', { render: S.renderCustomerProfile });
    R.register('/etiquetas', { render: S.renderLabelsSelection });
    R.register('/etiquetas/previa', { render: S.renderLabelsPreview });
    R.register('/impressora', { render: S.renderPrinter });
    R.register('/equipe', { render: S.renderTeam });
    R.register('/configuracoes', { render: S.renderStoreSettings });
  }

  function boot() {
    registerAllRoutes();
    setupTripleTapLogo();
    setupKeyboardShortcuts();

    /* Re-render shell and active route on store updates without clobbering open dialogs */
    window.LojumeStore.subscribe(function () {
      var activeEl = document.activeElement;
      var activeId = activeEl && activeEl.id ? activeEl.id : null;
      var cur = window.LojumeRouter.getCurrent();
      /* Skip route render only if Demo dialog is open over desktop side-panel payment */
      if (isDemoModalOpen && cur && cur.pattern === '/vender/pagamento' && window.innerWidth >= 1280) {
        return;
      }
      /* If a sheet/dialog inside #modal-root is open (and not desktop payment), keep focus inside modal */
      var focusInModal = Boolean(activeEl && activeEl.closest && activeEl.closest('#modal-root'));
      renderCurrentRoute(false);
      if (!focusInModal && activeId) {
        var restored = document.getElementById(activeId);
        if (restored && typeof restored.focus === 'function') {
          restored.focus();
        }
      }
    });

    window.addEventListener('resize', function () {
      var nowDesktop = window.innerWidth >= 1280;
      if (nowDesktop !== lastIsDesktop) {
        lastIsDesktop = nowDesktop;
        renderCurrentRoute(false);
      }
    });

    window.LojumeRouter.start(function () {
      window.scrollTo(0, 0);
      renderCurrentRoute(true);
    });
  }

  window.LojumeApp = {
    openDemoPanel: openDemoPanel,
    rerender: function () { renderCurrentRoute(false); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
