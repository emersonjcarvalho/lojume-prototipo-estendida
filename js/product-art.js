/* ProductArt - flat allusive garment illustrations (no photos available).
   window.ProductArt.svg(slugOrName, colorName, sizePx)
   window.ProductArt.img(slugOrName, colorName, sizePx, extraClass)
   window.ProductArt.colorHex(colorName) */
(function (global) {
  'use strict';

  var COLORS = {
    'azul': '#3D6FB6', 'rosa': '#E8A0B4', 'bege': '#D9C3A0', 'verde': '#5E8C61',
    'preto': '#2B2B2B', 'off-white': '#F2EEE3', 'azul claro': '#8DB3D9',
    'azul escuro': '#27466E', 'branco': '#FAFAFA', 'areia': '#CDB892',
    'caramelo': '#B07842', 'cinza': '#9A9EA3', 'terracota': '#C26A4A',
    'marrom': '#6B4A36', 'vinho': '#7A2E45', 'amarelo': '#E8C547',
    'laranja': '#E8833A', 'lilas': '#A78BCB', 'vermelho': '#C8403F',
    'azul marinho': '#1F2F54', 'cru': '#EDE4D0', 'grafite': '#4A4F55'
  };
  var NEUTRAL = '#B9BEC4';

  var PRODUCTS = {
    'vestido-midi': { type: 'dress', colors: ['Azul', 'Rosa'] },
    'vestido-linho': { type: 'shift', colors: ['Bege', 'Verde', 'Preto'] },
    'blusa-trico': { type: 'sweater', colors: ['Off-white', 'Preto'] },
    'calca-jeans-cintura-alta': { type: 'jeans', colors: ['Azul claro', 'Azul escuro'] },
    'camiseta-basica': { type: 'tshirt', colors: ['Branco', 'Preto', 'Areia'] },
    'saia-plissada': { type: 'skirt', colors: ['Preto', 'Caramelo'] },
    'conjunto-moletom': { type: 'hoodie', colors: ['Cinza', 'Verde'] },
    'body-canelado': { type: 'body', colors: ['Preto', 'Branco'] }
  };

  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.trim();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function colorHex(name) {
    var k = norm(name);
    if (COLORS[k]) return COLORS[k];
    if (/^#[0-9a-f]{6}$/i.test(String(name || '').trim())) return String(name).trim();
    return NEUTRAL;
  }

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function c(v) { v = Math.round(v * (1 - amt)); return Math.max(0, Math.min(255, v)); }
    return '#' + [c(r), c(g), c(b)].map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  }
  function isDark(hex) {
    var n = parseInt(hex.slice(1), 16);
    return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 70;
  }

  function lum(hex) {
    var n = parseInt(hex.slice(1), 16);
    return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  }

  function resolve(slugOrName) {
    var raw = norm(slugOrName);
    var slug = raw.replace(/\s+/g, '-');
    if (PRODUCTS[slug]) return { slug: slug, type: PRODUCTS[slug].type, def: PRODUCTS[slug] };
    var t = 'generic';
    if (/vestido|dress/.test(raw)) t = /linho|shift|reto/.test(raw) ? 'shift' : 'dress';
    else if (/blusa|trico|suete|sueter|sweater|malha|cardigan/.test(raw)) t = 'sweater';
    else if (/calca|jeans|bermuda|short/.test(raw)) t = 'jeans';
    else if (/camiseta|t-shirt|tshirt|regata|camisa|polo/.test(raw)) t = 'tshirt';
    else if (/saia/.test(raw)) t = 'skirt';
    else if (/moletom|conjunto|jaqueta|casaco|hoodie/.test(raw)) t = 'hoodie';
    else if (/body|bodysuit/.test(raw)) t = 'body';
    return { slug: slug, type: t, def: null };
  }

  /* Each garment returns shapes in a 100x100 box. f = fill, d = darker shade, l = line colour for details */
  var G = {
    dress: function (f, d) {
      return '<path d="M39 12h5l2 18h8l2-18h5l-1 26 12 50q-22 7-44 0l12-50z" fill="' + f + '"/>' +
        '<path d="M38 38h24" stroke="' + d + '" stroke-width="2" fill="none"/>' +
        '<path d="M47 40l-7 46M53 40l7 46M50 40v50M43 40l-14 46M57 40l14 46" stroke="' + d + '" stroke-width="1.2" fill="none" opacity=".7"/>';
    },
    shift: function (f, d) {
      /* knee-length linen shift dress: short sleeves, A-line flare, waist tie */
      return '<path d="M38 12q12 9 24 0l10 4 11 12-7 8-7-5-5 15 12 42H24l12-42-5-15-7 5-7-8 11-12z" fill="' + f + '"/>' +
        '<path d="M38 12q12 10 24 0" stroke="' + d + '" stroke-width="2" fill="none"/>' +
        '<path d="M36 43h28v6H36z" fill="' + d + '" opacity=".75"/>' +
        '<path d="M50 46l-7-4v8zM50 46l7-4v8z" fill="' + d + '"/>' +
        '<path d="M49 49l-3 11M51 49l3 11" stroke="' + d + '" stroke-width="1.6" fill="none"/>' +
        '<path d="M26 84h48" stroke="' + d + '" stroke-width="1.2" fill="none" opacity=".7"/>';
    },
    sweater: function (f, d) {
      var knit = '';
      for (var i = 0; i < 6; i++) knit += 'M' + (38 + i * 5) + ' 28v46';
      return '<path d="M38 14q12 8 24 0l16 10 6 46-10 2-4-24v28H30V48l-4 24-10-2 6-46z" fill="' + f + '"/>' +
        '<path d="M38 14q12 10 24 0" stroke="' + d + '" stroke-width="2.2" fill="none"/>' +
        '<path d="M30 78h40v8H30zM16 70l10 2-1 7-10-2zM84 70l-10 2 1 7 10-2z" fill="' + d + '"/>' +
        '<path d="M32 78v8M36 78v8M40 78v8M44 78v8M48 78v8M52 78v8M56 78v8M60 78v8M64 78v8M68 78v8" stroke="' + f + '" stroke-width=".8" opacity=".6"/>' +
        '<path d="' + knit + '" stroke="' + d + '" stroke-width="1" fill="none" opacity=".55"/>' +
        '<path d="M24 36l-5 28M76 36l5 28" stroke="' + d + '" stroke-width="1" fill="none" opacity=".55"/>';
    },
    jeans: function (f, d) {
      return '<path d="M30 12h40l5 76H54l-4-48-4 48H25z" fill="' + f + '"/>' +
        '<path d="M30 12h40v8H30z" fill="' + d + '" opacity=".55"/>' +
        '<path d="M50 20v20M31 21q8 4 11 14M69 21q-8 4-11 14" stroke="' + d + '" stroke-width="1.4" fill="none"/>' +
        '<path d="M32 40l-3 46M68 40l3 46M26 80h20M54 80h20" stroke="' + d + '" stroke-width="1" fill="none" opacity=".7" stroke-dasharray="2 2"/>' +
        '<circle cx="50" cy="24" r="1.6" fill="' + d + '"/>';
    },
    tshirt: function (f, d) {
      return '<path d="M36 14q14 10 28 0l20 10-8 18-9-4v46H33V38l-9 4-8-18z" fill="' + f + '"/>' +
        '<path d="M36 14q14 12 28 0" stroke="' + d + '" stroke-width="2.4" fill="none"/>' +
        '<path d="M33 38l1 0M67 38v0M33 80h34" stroke="' + d + '" stroke-width="1.2" fill="none" opacity=".7"/>' +
        '<path d="M24 42l9-4M76 42l-9-4" stroke="' + d + '" stroke-width="1.2" fill="none"/>';
    },
    skirt: function (f, d) {
      var p = '';
      for (var i = 0; i < 9; i++) {
        var x1 = 38 + i * 3.1, x2 = 28 + i * 5.5;
        p += 'M' + x1.toFixed(1) + ' 28L' + x2.toFixed(1) + ' 86';
      }
      return '<path d="M37 18h26l2 10 14 60H21l14-60z" fill="' + f + '"/>' +
        '<path d="M36 18h28v8H36z" fill="' + d + '" opacity=".6"/>' +
        '<path d="' + p + '" stroke="' + d + '" stroke-width="1.3" fill="none" opacity=".8"/>' +
        '<path d="M21 88q29 4 58 0" stroke="' + d + '" stroke-width="1.2" fill="none"/>';
    },
    hoodie: function (f, d) {
      return '<path d="M38 14q12-4 24 0l16 10 6 46-10 2-4-22v30H30V50l-4 22-10-2 6-46z" fill="' + f + '"/>' +
        '<path d="M38 14q12 14 24 0q-2 14-12 16Q40 28 38 14z" fill="' + d + '" opacity=".7"/>' +
        '<path d="M46 30v14M54 30v14" stroke="' + d + '" stroke-width="1.6" fill="none"/>' +
        '<path d="M36 58h28l4 18H32z" fill="' + d + '" opacity=".35"/>' +
        '<path d="M36 58h28l4 18H32z" stroke="' + d + '" stroke-width="1.2" fill="none"/>' +
        '<path d="M30 82h40M16 70l10 2M84 70l-10 2" stroke="' + d + '" stroke-width="2" fill="none"/>';
    },
    body: function (f, d) {
      var r = '';
      for (var i = 0; i < 8; i++) r += 'M' + (38 + i * 3.4).toFixed(1) + ' 28v38';
      return '<path d="M38 12h5l2 14h10l2-14h5l1 30-3 14q-2 8-8 16h-4v-4h-8v4h-4q-6-8-8-16l-3-14z" fill="' + f + '"/>' +
        '<path d="M44 26q6 5 12 0" stroke="' + d + '" stroke-width="1.6" fill="none"/>' +
        '<path d="' + r + '" stroke="' + d + '" stroke-width="1" fill="none" opacity=".6"/>' +
        '<path d="M45 82h10" stroke="' + d + '" stroke-width="1.6"/>';
    },
    generic: function (f, d) {
      return '<path d="M50 14v-4q0-3 3-3t3 3q0 3-6 6" stroke="#8A9096" stroke-width="2" fill="none"/>' +
        '<path d="M50 20L12 42h76z" fill="none" stroke="#8A9096" stroke-width="2"/>' +
        '<path d="M36 40q14 10 28 0l16 8-6 14-8-3v28H34V59l-8 3-6-14z" fill="' + f + '"/>' +
        '<path d="M36 40q14 12 28 0" stroke="' + d + '" stroke-width="2" fill="none"/>';
    }
  };

  function pickColor(info, colorName) {
    if (colorName) return colorName;
    if (info.def && info.def.colors && info.def.colors.length) return info.def.colors[0];
    return '';
  }

  function svg(slugOrName, colorName, sizePx) {
    var info = resolve(slugOrName);
    var cn = pickColor(info, colorName);
    var f = colorHex(cn);
    var d = shade(f, 0.18);
    var bg = '#F5F5F5';
    if (isDark(f)) d = "#555B61";
    var light = lum(f) > 180;           /* white / off-white / sand: strengthen the outline */
    if (lum(f) > 215) bg = '#EEF1F3';   /* very light garment: slightly darker tile */
    var sw = light ? 3.6 : 1.4, so = light ? '.25' : '.08';
    var sz = sizePx ? ' width="' + sizePx + '" height="' + sizePx + '"' : '';
    var label = String(slugOrName == null ? '' : slugOrName).replace(/-/g, ' ') + (cn ? ' ' + cn : '');
    var shape = (G[info.type] || G.generic)(f, d);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"' + sz +
      ' role="img" aria-label="' + esc(label) + '" class="product-art" focusable="false">' +
      '<rect width="100" height="100" fill="' + bg + '"/>' +
      '<g stroke="#172026" stroke-opacity="' + so + '" stroke-width="' + sw + '" stroke-linejoin="round" stroke-linecap="round">' +
      shape + '</g></svg>';
  }

  function img(slugOrName, colorName, sizePx, extraClass) {
    var info = resolve(slugOrName);
    var cn = pickColor(info, colorName);
    var label = String(slugOrName == null ? '' : slugOrName).replace(/-/g, ' ') + (cn ? ' ' + cn : '');
    var uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(slugOrName, colorName));
    var sz = sizePx ? ' width="' + sizePx + '" height="' + sizePx + '"' : '';
    return '<img src="' + uri + '" alt="' + esc(label) + '"' + sz +
      ' class="product-art' + (extraClass ? ' ' + esc(extraClass) : '') + '" draggable="false">';
  }

  /* Convenience: rounded thumb wrapper (img inside .product-thumb) */
  function thumb(slugOrName, colorName, extraClass) {
    return '<span class="product-thumb' + (extraClass ? ' ' + extraClass : '') + '">' + img(slugOrName, colorName, 0) + '</span>';
  }

  global.ProductArt = { svg: svg, img: img, thumb: thumb, colorHex: colorHex, products: PRODUCTS };
})(typeof window !== 'undefined' ? window : this);
