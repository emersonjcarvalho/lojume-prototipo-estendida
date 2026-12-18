/* Lightweight hash router compatible with file:// and static hosting */
(function () {
  'use strict';

  var routes = [];
  var currentMatch = { path: '/', params: {}, query: {}, handler: null };
  var onRouteChangeCallback = null;

  function parseHash(rawHash) {
    var hash = String(rawHash || window.location.hash || '');
    if (hash.charAt(0) === '#') hash = hash.slice(1);
    if (!hash || hash.charAt(0) !== '/') {
      hash = '/' + hash;
    }

    var qIdx = hash.indexOf('?');
    var pathPart = qIdx === -1 ? hash : hash.slice(0, qIdx);
    var queryPart = qIdx === -1 ? '' : hash.slice(qIdx + 1);

    /* Trim trailing slash except root */
    if (pathPart.length > 1 && pathPart.charAt(pathPart.length - 1) === '/') {
      pathPart = pathPart.slice(0, -1);
    }

    var query = {};
    if (queryPart) {
      var pairs = queryPart.split('&');
      for (var i = 0; i < pairs.length; i++) {
        if (!pairs[i]) continue;
        var eq = pairs[i].indexOf('=');
        if (eq === -1) {
          query[decodeURIComponent(pairs[i])] = '1';
        } else {
          var k = decodeURIComponent(pairs[i].slice(0, eq));
          var v = decodeURIComponent(pairs[i].slice(eq + 1));
          query[k] = v;
        }
      }
    }

    return { path: pathPart, query: query };
  }

  function compilePattern(pattern) {
    var paramNames = [];
    var segments = pattern.split('/').filter(Boolean);
    var regexParts = [];
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      if (seg.charAt(0) === ':') {
        paramNames.push(seg.slice(1));
        regexParts.push('([^/]+)');
      } else {
        regexParts.push(seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      }
    }
    var regexStr = '^/' + regexParts.join('/') + '$';
    if (segments.length === 0) regexStr = '^/$';
    return {
      pattern: pattern,
      regex: new RegExp(regexStr),
      paramNames: paramNames
    };
  }

  function register(pattern, metaAndHandler) {
    var compiled = compilePattern(pattern);
    routes.push({
      pattern: pattern,
      regex: compiled.regex,
      paramNames: compiled.paramNames,
      config: metaAndHandler
    });
  }

  function matchRoute(rawHash) {
    var parsed = parseHash(rawHash);
    for (var i = 0; i < routes.length; i++) {
      var r = routes[i];
      var m = parsed.path.match(r.regex);
      if (m) {
        var params = {};
        for (var p = 0; p < r.paramNames.length; p++) {
          params[r.paramNames[p]] = decodeURIComponent(m[p + 1]);
        }
        return {
          path: parsed.path,
          pattern: r.pattern,
          params: params,
          query: parsed.query,
          config: r.config
        };
      }
    }
    return null;
  }

  function navigate(targetHash, replace) {
    var normalized = String(targetHash || '#/');
    if (normalized.charAt(0) !== '#') {
      normalized = '#' + (normalized.charAt(0) === '/' ? normalized : '/' + normalized);
    }
    if (replace && window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState(null, '', normalized);
      handleHashChange();
    } else {
      if (window.location.hash === normalized) {
        handleHashChange();
      } else {
        window.location.hash = normalized;
      }
    }
  }

  function handleHashChange() {
    var matched = matchRoute(window.location.hash);
    if (!matched) {
      navigate('#/', true);
      return;
    }
    currentMatch = matched;
    if (typeof onRouteChangeCallback === 'function') {
      onRouteChangeCallback(currentMatch);
    }
  }

  function start(onRouteChange) {
    onRouteChangeCallback = onRouteChange;
    window.addEventListener('hashchange', handleHashChange);
    if (!window.location.hash) {
      navigate('#/', true);
    } else {
      handleHashChange();
    }
  }

  window.LojumeRouter = {
    register: register,
    navigate: navigate,
    start: start,
    getCurrent: function () { return currentMatch; }
  };
})();
