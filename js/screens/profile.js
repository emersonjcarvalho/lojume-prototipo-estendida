/* S-02: Demo profile picker screen (#/) */
(function () {
  'use strict';

  function renderProfilePicker(container) {
    var esc = window.UI.esc;
    var t = window.t;

    container.innerHTML =
      '<div class="picker-page">' +
        '<div class="picker-hero stack-xs">' +
          '<div>' + window.UI.brandLogoHtml(false) + '</div>' +
          '<p class="text-muted text-sm">' + esc(t('brand.tagline')) + '</p>' +
          '<h1 style="margin-top:12px;font-size:24px;">' + esc(t('picker.title')) + '</h1>' +
          '<p class="text-muted text-sm">' + esc(t('picker.subtitle')) + '</p>' +
        '</div>' +

        '<div class="stack-md">' +
          '<button type="button" class="profile-card" data-pick-profile="funcionaria">' +
            '<span class="avatar avatar--primary">JF</span>' +
            '<span class="profile-card__body">' +
              '<span class="row-wrap">' +
                '<span class="profile-card__name">' + esc(t('picker.jessicaName')) + '</span>' +
              '</span>' +
              '<span class="profile-card__desc" style="display:block;">' + esc(t('picker.jessicaDesc')) + '</span>' +
            '</span>' +
            '<span class="text-muted">' + window.UI.icon('chevronRight', 22) + '</span>' +
          '</button>' +

          '<button type="button" class="profile-card" data-pick-profile="dona">' +
            '<span class="avatar">DD</span>' +
            '<span class="profile-card__body">' +
              '<span class="row-wrap">' +
                '<span class="profile-card__name">' + esc(t('picker.deboraName')) + '</span>' +
              '</span>' +
              '<span class="profile-card__desc" style="display:block;">' + esc(t('picker.deboraDesc')) + '</span>' +
            '</span>' +
            '<span class="text-muted">' + window.UI.icon('chevronRight', 22) + '</span>' +
          '</button>' +
        '</div>' +

        '<p class="text-muted text-xs" style="text-align:center;margin-top:24px;">' +
          esc(t('picker.demoHint')) +
        '</p>' +
      '</div>';

    var buttons = container.querySelectorAll('[data-pick-profile]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        var chosen = this.getAttribute('data-pick-profile');
        window.LojumeStore.setProfile(chosen);
        if (chosen === 'dona') {
          window.LojumeRouter.navigate('#/hoje');
        } else {
          window.LojumeRouter.navigate('#/inicio');
        }
      });
    }
  }

  window.LojumeScreens = window.LojumeScreens || {};
  window.LojumeScreens.renderProfilePicker = renderProfilePicker;
})();
