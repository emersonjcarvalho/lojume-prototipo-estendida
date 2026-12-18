/* Mock dataset (UX Kit §15) and reactive in-memory state store */
(function () {
  'use strict';

  var STORAGE_KEY = 'lojume_proto_task_b_v1';

  /* Format integer cents as Brazilian Real: R$ 1.234,56 */
  function formatMoney(cents) {
    var safe = Math.round(Number(cents) || 0);
    var negative = safe < 0;
    var abs = Math.abs(safe);
    var reais = Math.floor(abs / 100);
    var centPart = String(abs % 100);
    if (centPart.length < 2) centPart = '0' + centPart;
    var reaisStr = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (negative ? '-R$ ' : 'R$ ') + reaisStr + ',' + centPart;
  }

  /* Format integer cents without currency prefix: 1.234,56 */
  function formatDecimal(cents) {
    var safe = Math.round(Number(cents) || 0);
    var abs = Math.abs(safe);
    var reais = Math.floor(abs / 100);
    var centPart = String(abs % 100);
    if (centPart.length < 2) centPart = '0' + centPart;
    var reaisStr = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (safe < 0 ? '-' : '') + reaisStr + ',' + centPart;
  }

  /* Parse natural decimal input ("120", "120,00", "89,80", "1.234,56") into integer cents */
  function parseMoneyInput(raw) {
    if (raw == null) return 0;
    var str = String(raw).trim().replace(/[R$\s]/g, '');
    if (!str) return 0;
    if (str.indexOf(',') !== -1) {
      str = str.replace(/\./g, '');
      var parts = str.split(',');
      var whole = parseInt(parts[0] || '0', 10);
      var fracRaw = (parts[1] || '').replace(/\D/g, '');
      var frac = 0;
      if (fracRaw.length === 1) {
        frac = parseInt(fracRaw, 10) * 10;
      } else if (fracRaw.length >= 2) {
        frac = parseInt(fracRaw.slice(0, 2), 10);
      }
      if (isNaN(whole) || whole < 0) whole = 0;
      if (isNaN(frac) || frac < 0) frac = 0;
      return whole * 100 + frac;
    }
    var num = Number(str);
    if (isNaN(num) || num < 0) return 0;
    return Math.round(num * 100);
  }

  /* Strip accents and lowercase for search matching */
  function normalizeText(str) {
    if (!str) return '';
    var s = String(str).toLowerCase().trim();
    if (typeof s.normalize === 'function') {
      s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    return s;
  }

  function slugify(str) {
    return normalizeText(str)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'produto';
  }

  function extractDigits(str) {
    return String(str || '').replace(/\D/g, '');
  }

  /* Apply Brazilian phone mask: (11) 95555-0101 */
  function formatPhoneMask(input) {
    var d = extractDigits(input).slice(0, 11);
    if (d.length === 0) return '';
    if (d.length <= 2) return '(' + d;
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) {
      return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    }
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7, 11);
  }

  function padSaleNumber(n) {
    var s = String(n);
    while (s.length < 4) s = '0' + s;
    return s;
  }

  function getCurrentTimeHHMM() {
    var now = new Date();
    var hh = String(now.getHours());
    var mm = String(now.getMinutes());
    if (hh.length < 2) hh = '0' + hh;
    if (mm.length < 2) mm = '0' + mm;
    return hh + ':' + mm;
  }

  /* Variant code prefixes for deterministic barcode generation */
  var COLOR_CODES = {
    'Azul': 'AZ',
    'Rosa': 'RO',
    'Bege': 'BG',
    'Verde': 'VD',
    'Preto': 'PR',
    'Off-white': 'OW',
    'Azul claro': 'AC',
    'Azul escuro': 'AE',
    'Branco': 'BR',
    'Areia': 'AR',
    'Caramelo': 'CA',
    'Cinza': 'CZ'
  };

  var SIZE_CODES = {
    'Único': 'UN'
  };

  var SIZE_PRESETS = [
    { id: 'pp_gg', sizes: ['PP', 'P', 'M', 'G', 'GG'] },
    { id: 'plus', sizes: ['P', 'M', 'G', 'GG', 'G1', 'G2', 'G3', 'G4'] },
    { id: 'jeans', sizes: ['34', '36', '38', '40', '42', '44', '46', '48'] },
    { id: 'kids', sizes: ['1', '2', '4', '6', '8', '10', '12', '14', '16'] },
    { id: 'unico', sizes: ['Único'] }
  ];

  /* Seeded 7-day sold quantities for replenishment analysis (S-35) */
  var SEEDED_7D_SOLD = {
    'vestido-linho': {
      'Bege': { 'M': 4, 'G': 5 },
      'Preto': { 'P': 3, 'M': 2 },
      'Verde': { 'P': 2, 'M': 3 }
    },
    'blusa-trico': {
      'Off-white': { 'M': 6, 'P': 3 },
      'Preto': { 'P': 3, 'G': 2 }
    },
    'vestido-midi': {
      'Azul': { 'G': 3, 'M': 4 },
      'Rosa': { 'G': 4, 'P': 2 }
    },
    'calca-jeans-cintura-alta': {
      'Azul claro': { '40': 3, '46': 2 }
    },
    'conjunto-moletom': {
      'Cinza': { 'G1': 3 },
      'Verde': { 'G2': 2 }
    }
  };

  function makeVariantCode(productPrefix, color, size) {
    var cleanColor = normalizeText(color).replace(/[^a-z0-9]/g, '');
    var c = COLOR_CODES[color] || (cleanColor.slice(0, 2).toUpperCase() || 'CR');
    var s = SIZE_CODES[size] || normalizeText(size).replace(/[^a-z0-9]/g, '').toUpperCase() || 'U';
    return (productPrefix + '-' + c + '-' + s).toUpperCase();
  }

  function createEmptyCart() {
    return {
      lines: [],
      customer: null,
      channel: 'balcao',
      orderDiscount: {
        mode: 'money', /* 'money' | 'percent' */
        rawValue: 0,
        approvedByOwner: false
      },
      exchange: null
    };
  }

  function createEmptyPurchaseDraft() {
    return {
      location: window.t('tripPurchase.defaultLocation'),
      dateStr: window.t('tripPurchase.defaultDate'),
      lines: []
    };
  }

  /* Build fresh initial state matching UX Kit §15 */
  function createSeedState() {
    var products = [
      {
        id: 'p1',
        slug: 'vestido-midi',
        codePrefix: 'VM',
        name: 'Vestido Midi',
        priceCents: 12990,
        costCents: 5200,
        minStock: 2,
        isTopSeller: true,
        colors: ['Azul', 'Rosa'],
        sizes: ['P', 'M', 'G'],
        stock: {
          'Azul': { 'P': 2, 'M': 3, 'G': 1 },
          'Rosa': { 'P': 3, 'M': 2, 'G': 0 }
        }
      },
      {
        id: 'p2',
        slug: 'vestido-linho',
        codePrefix: 'VL',
        name: 'Vestido Linho',
        priceCents: 15990,
        costCents: 4500,
        minStock: 2,
        isTopSeller: true,
        colors: ['Bege', 'Verde', 'Preto'],
        sizes: ['P', 'M', 'G'],
        /* Matches Kit S-31 exactly: Bege P3 M1 G0; Verde P2 M4 G2; Preto P0 M5 G3 */
        stock: {
          'Bege': { 'P': 3, 'M': 1, 'G': 0 },
          'Verde': { 'P': 2, 'M': 4, 'G': 2 },
          'Preto': { 'P': 0, 'M': 5, 'G': 3 }
        }
      },
      {
        id: 'p3',
        slug: 'blusa-trico',
        codePrefix: 'BT',
        name: 'Blusa Tricô',
        priceCents: 8990,
        costCents: 3400,
        minStock: 2,
        isTopSeller: true,
        colors: ['Off-white', 'Preto'],
        sizes: ['P', 'M', 'G'],
        stock: {
          'Off-white': { 'P': 4, 'M': 0, 'G': 2 },
          'Preto': { 'P': 3, 'M': 5, 'G': 2 }
        }
      },
      {
        id: 'p4',
        slug: 'calca-jeans-cintura-alta',
        codePrefix: 'CJ',
        name: 'Calça Jeans Cintura Alta',
        priceCents: 15990,
        costCents: 6800,
        minStock: 2,
        isTopSeller: false,
        colors: ['Azul claro', 'Azul escuro'],
        sizes: ['36', '38', '40', '42', '44', '46'],
        stock: {
          'Azul claro': { '36': 2, '38': 3, '40': 1, '42': 2, '44': 2, '46': 0 },
          'Azul escuro': { '36': 2, '38': 4, '40': 3, '42': 3, '44': 2, '46': 2 }
        }
      },
      {
        id: 'p5',
        slug: 'camiseta-basica',
        codePrefix: 'CB',
        name: 'Camiseta Básica',
        priceCents: 4990,
        costCents: 1800,
        minStock: 2,
        isTopSeller: true,
        colors: ['Branco', 'Preto', 'Areia'],
        sizes: ['PP', 'P', 'M', 'G', 'GG'],
        stock: {
          'Branco': { 'PP': 3, 'P': 5, 'M': 6, 'G': 4, 'GG': 2 },
          'Preto': { 'PP': 2, 'P': 6, 'M': 8, 'G': 5, 'GG': 3 },
          'Areia': { 'PP': 2, 'P': 3, 'M': 4, 'G': 3, 'GG': 2 }
        }
      },
      {
        id: 'p6',
        slug: 'saia-plissada',
        codePrefix: 'SP',
        name: 'Saia Plissada',
        priceCents: 9990,
        costCents: 3800,
        minStock: 2,
        isTopSeller: false,
        colors: ['Preto', 'Caramelo'],
        sizes: ['P', 'M', 'G'],
        stock: {
          'Preto': { 'P': 3, 'M': 4, 'G': 2 },
          'Caramelo': { 'P': 2, 'M': 3, 'G': 2 }
        }
      },
      {
        id: 'p7',
        slug: 'conjunto-moletom',
        codePrefix: 'CM',
        name: 'Conjunto Moletom',
        priceCents: 18990,
        costCents: 8200,
        minStock: 2,
        isTopSeller: false,
        colors: ['Cinza', 'Verde'],
        sizes: ['P', 'M', 'G', 'GG', 'G1', 'G2'],
        stock: {
          'Cinza': { 'P': 2, 'M': 3, 'G': 3, 'GG': 2, 'G1': 1, 'G2': 2 },
          'Verde': { 'P': 2, 'M': 2, 'G': 3, 'GG': 2, 'G1': 2, 'G2': 0 }
        }
      },
      {
        id: 'p8',
        slug: 'body-canelado',
        codePrefix: 'BC',
        name: 'Body Canelado',
        priceCents: 6990,
        costCents: 2200,
        minStock: 2,
        isTopSeller: false,
        colors: ['Preto', 'Branco'],
        sizes: ['Único'],
        stock: {
          'Preto': { 'Único': 7 },
          'Branco': { 'Único': 5 }
        }
      }
    ];

    var customers = [
      {
        id: 'c1',
        name: 'Ana Souza',
        phone: '(11) 95555-0101',
        phoneDigits: '11955550101',
        instagram: '@ana.exemplo',
        birthday: '14/03',
        sizes: 'M / 40',
        lastPurchase: '02/12',
        pastPurchases: [
          {
            id: 'hist_a1',
            number: '#0098',
            dateStr: '02/12/2026',
            itemsSummary: 'Vestido Linho · Verde · M',
            totalCents: 15990
          },
          {
            id: 'hist_a2',
            number: '#0064',
            dateStr: '18/11/2026',
            itemsSummary: 'Calça Jeans Cintura Alta · Azul escuro · 40',
            totalCents: 15990
          }
        ]
      },
      {
        id: 'c2',
        name: 'Carla Mendes',
        phone: '(11) 95555-0102',
        phoneDigits: '11955550102',
        instagram: '@carla.exemplo',
        birthday: '22/07',
        sizes: 'G / 44',
        lastPurchase: '28/11',
        pastPurchases: [
          {
            id: 'hist_c1',
            number: '#0089',
            dateStr: '28/11/2026',
            itemsSummary: 'Vestido Midi · Azul · G + Blusa Tricô · Preto · G',
            totalCents: 21980
          }
        ]
      },
      {
        id: 'c3',
        name: 'Paula Ribeiro',
        phone: '(11) 95555-0103',
        phoneDigits: '11955550103',
        instagram: '—',
        birthday: '09/11',
        sizes: 'P / 36',
        lastPurchase: '15/12',
        pastPurchases: [
          {
            id: 'hist_p1',
            number: '#0118',
            dateStr: '15/12/2026',
            itemsSummary: 'Saia Plissada · Caramelo · P',
            totalCents: 9990
          }
        ]
      },
      {
        id: 'c4',
        name: 'Renata Lima',
        phone: '(21) 95555-0104',
        phoneDigits: '21955550104',
        instagram: '@renata.exemplo',
        birthday: '03/05',
        sizes: 'G1',
        lastPurchase: '10/12',
        pastPurchases: [
          {
            id: 'hist_r1',
            number: '#0109',
            dateStr: '10/12/2026',
            itemsSummary: 'Conjunto Moletom · Cinza · G1',
            totalCents: 18990
          }
        ]
      }
    ];

    var seedShiftId = 'shift_seed_1';

    /*
     * 13 seeded sales (#0125 through #0137):
     * - Count = 13 (next sale is #0138)
     * - Sum = 217020 cents (R$ 2.170,20)
     * - Pix = 100000 cents (R$ 1.000,00)
     * - Card (Debito + Credito) = 86000 cents (R$ 860,00)
     * - Net Cash = 31020 cents (R$ 310,20)
     * After FL-01 (#0138: R$ 209,80, Pix R$ 120,00 + Cash R$ 100,00 with R$ 10,20 change):
     * -> 14 sales · R$ 2.380,00 · Avg ticket R$ 170,00 · Pix R$ 1.120,00 · Card R$ 860,00 · Cash R$ 400,00
     */
    var sales = [
      {
        id: '0137',
        number: '#0137',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '15:02',
        seller: 'Jéssica',
        channel: 'whatsapp',
        customer: null,
        items: [
          { productSlug: 'blusa-trico', productName: 'Blusa Tricô', color: 'Preto', size: 'P', qty: 1, unitPriceCents: 8990, discountCents: 0 }
        ],
        subtotalCents: 8990,
        orderDiscountCents: 0,
        discountPercent: 0,
        totalCents: 8990,
        payments: [{ method: 'pix', amountCents: 8990 }],
        changeCents: 0,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0136',
        number: '#0136',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '14:35',
        seller: 'Jéssica',
        channel: 'balcao',
        customer: null,
        items: [
          { productSlug: 'conjunto-moletom', productName: 'Conjunto Moletom', color: 'Cinza', size: 'M', qty: 1, unitPriceCents: 18990, discountCents: 0 },
          { productSlug: 'camiseta-basica', productName: 'Camiseta Básica', color: 'Branco', size: 'M', qty: 1, unitPriceCents: 4990, discountCents: 0 }
        ],
        subtotalCents: 23980,
        orderDiscountCents: 3580,
        discountPercent: 15,
        approvedByOwner: true,
        totalCents: 20400,
        payments: [{ method: 'credito', amountCents: 20400 }],
        changeCents: 0,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0135',
        number: '#0135',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '14:10',
        seller: 'Jéssica',
        channel: 'balcao',
        customer: null,
        items: [
          { productSlug: 'calca-jeans-cintura-alta', productName: 'Calça Jeans Cintura Alta', color: 'Azul escuro', size: '40', qty: 1, unitPriceCents: 15990, discountCents: 0 },
          { productSlug: 'blusa-trico', productName: 'Blusa Tricô', color: 'Preto', size: 'M', qty: 1, unitPriceCents: 8990, discountCents: 0 }
        ],
        subtotalCents: 24980,
        orderDiscountCents: 0,
        discountPercent: 0,
        totalCents: 24980,
        payments: [{ method: 'credito', amountCents: 24980 }],
        changeCents: 0,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0134',
        number: '#0134',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '13:48',
        seller: 'Jéssica',
        channel: 'balcao',
        customer: null,
        items: [
          { productSlug: 'blusa-trico', productName: 'Blusa Tricô', color: 'Preto', size: 'G', qty: 1, unitPriceCents: 8990, discountCents: 0 }
        ],
        subtotalCents: 8990,
        orderDiscountCents: 940,
        discountPercent: 10,
        totalCents: 8050,
        payments: [{ method: 'dinheiro', amountCents: 10000 }],
        changeCents: 1950,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0133',
        number: '#0133',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '13:05',
        seller: 'Jéssica',
        channel: 'instagram',
        customer: null,
        items: [
          { productSlug: 'conjunto-moletom', productName: 'Conjunto Moletom', color: 'Cinza', size: 'P', qty: 1, unitPriceCents: 18990, discountCents: 0 }
        ],
        subtotalCents: 18990,
        orderDiscountCents: 0,
        discountPercent: 0,
        totalCents: 18990,
        payments: [{ method: 'pix', amountCents: 18990 }],
        changeCents: 0,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0132',
        number: '#0132',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '12:25',
        seller: 'Jéssica',
        channel: 'balcao',
        customer: null,
        items: [
          { productSlug: 'vestido-linho', productName: 'Vestido Linho', color: 'Verde', size: 'M', qty: 1, unitPriceCents: 15990, discountCents: 0 },
          { productSlug: 'camiseta-basica', productName: 'Camiseta Básica', color: 'Preto', size: 'G', qty: 1, unitPriceCents: 4990, discountCents: 0 }
        ],
        subtotalCents: 20980,
        orderDiscountCents: 0,
        discountPercent: 0,
        totalCents: 20980,
        payments: [{ method: 'debito', amountCents: 20980 }],
        changeCents: 0,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0131',
        number: '#0131',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '12:02',
        seller: 'Jéssica',
        channel: 'whatsapp',
        customer: null,
        items: [
          { productSlug: 'vestido-linho', productName: 'Vestido Linho', color: 'Preto', size: 'G', qty: 1, unitPriceCents: 15990, discountCents: 0 }
        ],
        subtotalCents: 15990,
        orderDiscountCents: 0,
        discountPercent: 0,
        totalCents: 15990,
        payments: [{ method: 'pix', amountCents: 15990 }],
        changeCents: 0,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0130',
        number: '#0130',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '11:34',
        seller: 'Jéssica',
        channel: 'balcao',
        customer: null,
        items: [
          { productSlug: 'vestido-midi', productName: 'Vestido Midi', color: 'Rosa', size: 'P', qty: 1, unitPriceCents: 12990, discountCents: 0 }
        ],
        subtotalCents: 12990,
        orderDiscountCents: 0,
        discountPercent: 0,
        totalCents: 12990,
        payments: [{ method: 'dinheiro', amountCents: 13000 }],
        changeCents: 10,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0129',
        number: '#0129',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '11:15',
        seller: 'Jéssica',
        channel: 'balcao',
        customer: null,
        items: [
          { productSlug: 'calca-jeans-cintura-alta', productName: 'Calça Jeans Cintura Alta', color: 'Azul claro', size: '38', qty: 1, unitPriceCents: 15990, discountCents: 0 },
          { productSlug: 'body-canelado', productName: 'Body Canelado', color: 'Branco', size: 'Único', qty: 1, unitPriceCents: 6990, discountCents: 0 }
        ],
        subtotalCents: 22980,
        orderDiscountCents: 0,
        discountPercent: 0,
        totalCents: 22980,
        payments: [{ method: 'pix', amountCents: 22980 }],
        changeCents: 0,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0128',
        number: '#0128',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '10:44',
        seller: 'Jéssica',
        channel: 'instagram',
        customer: null,
        items: [
          { productSlug: 'vestido-midi', productName: 'Vestido Midi', color: 'Azul', size: 'P', qty: 1, unitPriceCents: 12990, discountCents: 0 },
          { productSlug: 'camiseta-basica', productName: 'Camiseta Básica', color: 'Areia', size: 'P', qty: 1, unitPriceCents: 4990, discountCents: 0 }
        ],
        subtotalCents: 17980,
        orderDiscountCents: 0,
        discountPercent: 0,
        totalCents: 17980,
        payments: [{ method: 'pix', amountCents: 17980 }],
        changeCents: 0,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0127',
        number: '#0127',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '10:15',
        seller: 'Jéssica',
        channel: 'balcao',
        customer: null,
        items: [
          { productSlug: 'saia-plissada', productName: 'Saia Plissada', color: 'Preto', size: 'P', qty: 2, unitPriceCents: 9990, discountCents: 0 }
        ],
        subtotalCents: 19980,
        orderDiscountCents: 340,
        discountPercent: 2,
        totalCents: 19640,
        payments: [{ method: 'credito', amountCents: 19640 }],
        changeCents: 0,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0126',
        number: '#0126',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '09:42',
        seller: 'Jéssica',
        channel: 'balcao',
        customer: null,
        items: [
          { productSlug: 'camiseta-basica', productName: 'Camiseta Básica', color: 'Preto', size: 'M', qty: 2, unitPriceCents: 4990, discountCents: 0 }
        ],
        subtotalCents: 9980,
        orderDiscountCents: 0,
        discountPercent: 0,
        totalCents: 9980,
        payments: [{ method: 'dinheiro', amountCents: 10000 }],
        changeCents: 20,
        syncStatus: 'completed',
        isProvisional: false
      },
      {
        id: '0125',
        number: '#0125',
        shiftId: seedShiftId,
        createdAtMs: 0,
        dateStr: '18/12/2026',
        timeStr: '09:20',
        seller: 'Jéssica',
        channel: 'balcao',
        customer: null,
        items: [
          { productSlug: 'vestido-linho', productName: 'Vestido Linho', color: 'Verde', size: 'P', qty: 1, unitPriceCents: 15990, discountCents: 0 }
        ],
        subtotalCents: 15990,
        orderDiscountCents: 920,
        discountPercent: 6,
        totalCents: 15070,
        payments: [{ method: 'pix', amountCents: 15070 }],
        changeCents: 0,
        syncStatus: 'completed',
        isProvisional: false
      }
    ];

    var notifications = [
      {
        id: 'n1',
        title: window.t('storeData.seedNotifications.n1Title'),
        body: window.t('storeData.seedNotifications.n1Body'),
        time: '15:02',
        unread: true,
        targetHash: '#/vendas/0137'
      },
      {
        id: 'n2',
        title: window.t('storeData.seedNotifications.n2Title'),
        body: window.t('storeData.seedNotifications.n2Body'),
        time: '14:35',
        unread: true,
        targetHash: '#/vendas/0136'
      },
      {
        id: 'n3',
        title: window.t('storeData.seedNotifications.n3Title'),
        body: window.t('storeData.seedNotifications.n3Body'),
        time: '11:20',
        unread: false,
        targetHash: '#/estoque/vestido-linho'
      },
      {
        id: 'n4',
        title: window.t('storeData.seedNotifications.n4Title'),
        body: window.t('storeData.seedNotifications.n4Body'),
        time: '09:02',
        unread: false,
        targetHash: '#/caixa'
      }
    ];

    var shiftHistory = [
      {
        id: 'shift_hist_3',
        dateStr: '17/12/2026',
        openedBy: 'Jéssica',
        openedAt: '09:00',
        closedBy: 'Jéssica',
        closedAt: '18:30',
        openingCents: 12000,
        cashSalesCents: 38000,
        withdrawalsCents: 8000,
        additionsCents: 0,
        movements: [
          { id: 'mh_3', type: 'withdrawal', amountCents: 8000, reason: window.t('cash.reasons.deposito'), note: '', timeStr: '15:10', by: 'Jéssica' }
        ],
        expectedCents: 42000,
        countedCents: 42000,
        diffCents: 0,
        justification: '',
        toSafeCents: 27000,
        leftForTomorrowCents: 15000,
        pixCents: 98000,
        cardCents: 74500,
        otherCents: 0,
        salesCount: 12,
        totalSalesCents: 210500
      },
      {
        id: 'shift_hist_2',
        dateStr: '16/12/2026',
        openedBy: 'Jéssica',
        openedAt: '09:04',
        closedBy: 'Jéssica',
        closedAt: '18:35',
        openingCents: 10000,
        cashSalesCents: 33500,
        withdrawalsCents: 5000,
        additionsCents: 0,
        movements: [
          { id: 'mh_2', type: 'withdrawal', amountCents: 5000, reason: window.t('cash.reasons.deposito'), note: '', timeStr: '14:40', by: 'Jéssica' }
        ],
        expectedCents: 38500,
        countedCents: 37500,
        diffCents: -1000,
        justification: window.t('storeData.seedShiftNotes.h2Just'),
        toSafeCents: 25500,
        leftForTomorrowCents: 12000,
        pixCents: 89000,
        cardCents: 62000,
        otherCents: 0,
        salesCount: 11,
        totalSalesCents: 184500
      },
      {
        id: 'shift_hist_1',
        dateStr: '15/12/2026',
        openedBy: 'Débora',
        openedAt: '09:10',
        closedBy: 'Débora',
        closedAt: '18:20',
        openingCents: 10000,
        cashSalesCents: 26000,
        withdrawalsCents: 5000,
        additionsCents: 0,
        movements: [
          { id: 'mh_1', type: 'withdrawal', amountCents: 5000, reason: window.t('cash.reasons.despesa'), note: '', timeStr: '13:20', by: 'Débora' }
        ],
        expectedCents: 31000,
        countedCents: 31000,
        diffCents: 0,
        justification: '',
        toSafeCents: 21000,
        leftForTomorrowCents: 10000,
        pixCents: 76000,
        cardCents: 59000,
        otherCents: 0,
        salesCount: 10,
        totalSalesCents: 161000
      }
    ];

    /* Seeded last wholesale purchase of 24 pieces so S-60/S-61 "24 etiquetas · 1 folha A4" works out-of-the-box */
    var seedLastPurchase = {
      id: 'pur_seed_1',
      location: window.t('tripPurchase.defaultLocation'),
      dateStr: '17/12/2026',
      timeStr: '17:40',
      savedOffline: false,
      totalPieces: 24,
      totalCostCents: 116400,
      items: [
        { productSlug: 'vestido-linho', productName: 'Vestido Linho', color: 'Bege', size: 'P', qty: 4, costCents: 4500, priceCents: 15990, code: 'VL-BG-P' },
        { productSlug: 'vestido-linho', productName: 'Vestido Linho', color: 'Verde', size: 'M', qty: 4, costCents: 4500, priceCents: 15990, code: 'VL-VD-M' },
        { productSlug: 'vestido-linho', productName: 'Vestido Linho', color: 'Preto', size: 'M', qty: 4, costCents: 4500, priceCents: 15990, code: 'VL-PR-M' },
        { productSlug: 'vestido-midi', productName: 'Vestido Midi', color: 'Azul', size: 'P', qty: 4, costCents: 5200, priceCents: 12990, code: 'VM-AZ-P' },
        { productSlug: 'vestido-midi', productName: 'Vestido Midi', color: 'Azul', size: 'M', qty: 4, costCents: 5200, priceCents: 12990, code: 'VM-AZ-M' },
        { productSlug: 'vestido-midi', productName: 'Vestido Midi', color: 'Rosa', size: 'P', qty: 4, costCents: 5200, priceCents: 12990, code: 'VM-RO-P' }
      ]
    };

    return {
      profile: 'funcionaria', /* 'funcionaria' (employee) or 'dona' (owner) */
      isOnline: true,
      syncingCount: 0,
      nextSaleSeq: 138,
      nextProvisionalSeq: 1,
      lastWeekSameDayCents: 212500, /* R$ 2.125,00 -> +12% when today hits R$ 2.380,00 */
      receiptWidthMm: 80,
      yesterdayClosingCents: 15000, /* R$ 150,00 shortcut on S-40 */
      storeSettings: {
        name: window.t('storeData.name'),
        instagram: window.t('storeData.instagram'),
        phone: window.t('storeData.phone'),
        address: window.t('storeData.address'),
        exchangePolicy: window.t('storeData.exchangePolicy')
      },
      permissions: {
        maxDiscountWithoutApprovalPct: 10,
        cancelOwnWindowMinutes: 15
      },
      printer: {
        pairedId: 'printer-80',
        devices: [
          { id: 'printer-58', name: 'Mini impressora 58mm', widthMm: 58, subtitle: 'Bluetooth · portátil' },
          { id: 'printer-80', name: 'Impressora 80mm balcão', widthMm: 80, subtitle: 'Bluetooth · balcão' }
        ]
      },
      cashSession: {
        id: seedShiftId,
        isOpen: true,
        dateStr: '18/12/2026',
        openedBy: 'Jéssica',
        openedAt: '09:02',
        openingCents: 10000,
        withdrawalsCents: 5000,
        additionsCents: 0,
        movements: [
          {
            id: 'mov_seed_1',
            type: 'withdrawal',
            amountCents: 5000,
            reason: window.t('storeData.cashWithdrawalReason'),
            note: window.t('storeData.seedShiftNotes.s1Note'),
            timeStr: '14:15',
            by: 'Jéssica'
          }
        ]
      },
      shiftHistory: shiftHistory,
      products: products,
      customers: customers,
      sales: sales,
      notifications: notifications,
      cart: createEmptyCart(),
      purchaseDraft: createEmptyPurchaseDraft(),
      lastPurchase: seedLastPurchase,
      labelConfig: {
        source: 'purchase',
        paperSize: 'a4',
        fields: {
          store: true,
          product: true,
          color: true,
          size: true,
          price: true,
          barcode: true
        },
        manualQtys: {}
      }
    };
  }

  function loadPersistedState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.sales)) {
        return null;
      }
      parsed.syncingCount = 0;
      if (!parsed.cart) parsed.cart = createEmptyCart();
      if (!parsed.purchaseDraft) parsed.purchaseDraft = createEmptyPurchaseDraft();
      return parsed;
    } catch (e) {
      return null;
    }
  }

  var state = loadPersistedState() || createSeedState();
  var listeners = [];
  var syncTimer = null;

  function persistState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      /* Ignore storage quota or file:// restrictions */
    }
  }

  function notify() {
    persistState();
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](state);
      } catch (err) {
        console.error(err);
      }
    }
  }

  function subscribe(fn) {
    listeners.push(fn);
    return function unsubscribe() {
      var idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  }

  /* Store & profile metadata */
  function getStoreInfo() {
    var s = state.storeSettings || {};
    return {
      name: s.name || window.t('storeData.name'),
      instagram: s.instagram || window.t('storeData.instagram'),
      phone: s.phone || window.t('storeData.phone'),
      address: s.address || window.t('storeData.address'),
      exchangePolicy: s.exchangePolicy || window.t('storeData.exchangePolicy')
    };
  }

  function updateStoreSettings(patch) {
    if (!patch) return;
    state.storeSettings = state.storeSettings || {};
    var keys = ['name', 'instagram', 'phone', 'address', 'exchangePolicy'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (typeof patch[k] === 'string' && patch[k].trim()) {
        state.storeSettings[k] = patch[k].trim();
      }
    }
    notify();
  }

  function updatePermissions(patch) {
    if (!patch) return;
    state.permissions = state.permissions || { maxDiscountWithoutApprovalPct: 10, cancelOwnWindowMinutes: 15 };
    if (typeof patch.maxDiscountWithoutApprovalPct === 'number') {
      state.permissions.maxDiscountWithoutApprovalPct = patch.maxDiscountWithoutApprovalPct;
    }
    if (typeof patch.cancelOwnWindowMinutes === 'number') {
      state.permissions.cancelOwnWindowMinutes = patch.cancelOwnWindowMinutes;
    }
    notify();
  }

  function getActiveOperator() {
    if (state.profile === 'dona') {
      return { id: 'dona', name: 'Débora', roleLabel: window.t('roles.dona'), initials: 'DD' };
    }
    return { id: 'funcionaria', name: 'Jéssica', roleLabel: window.t('roles.funcionaria'), initials: 'JF' };
  }

  function setProfile(profile) {
    if (profile !== 'dona' && profile !== 'funcionaria') return;
    state.profile = profile;
    notify();
  }

  /* Product & variant helpers */
  function getProductBySlug(slug) {
    for (var i = 0; i < state.products.length; i++) {
      if (state.products[i].slug === slug) return state.products[i];
    }
    return null;
  }

  function getVariantStock(product, color, size) {
    if (!product || !product.stock || !product.stock[color]) return 0;
    var val = product.stock[color][size];
    return typeof val === 'number' ? val : 0;
  }

  function getVariantCode(product, color, size) {
    return makeVariantCode(product.codePrefix, color, size);
  }

  function findVariantByCode(rawCode) {
    var code = String(rawCode || '').trim().toUpperCase();
    if (!code) return null;
    for (var i = 0; i < state.products.length; i++) {
      var p = state.products[i];
      for (var c = 0; c < p.colors.length; c++) {
        var color = p.colors[c];
        for (var s = 0; s < p.sizes.length; s++) {
          var size = p.sizes[s];
          if (makeVariantCode(p.codePrefix, color, size) === code) {
            return {
              product: p,
              color: color,
              size: size,
              code: code,
              stock: getVariantStock(p, color, size)
            };
          }
        }
      }
    }
    return null;
  }

  function getProductSummary(product) {
    var totalPieces = 0;
    var lowCount = 0;
    var zeroCount = 0;
    var min = product.minStock || 2;
    for (var c = 0; c < product.colors.length; c++) {
      var color = product.colors[c];
      for (var s = 0; s < product.sizes.length; s++) {
        var size = product.sizes[s];
        var qty = getVariantStock(product, color, size);
        totalPieces += qty;
        if (qty === 0) {
          zeroCount += 1;
        } else if (qty < min) {
          lowCount += 1;
        }
      }
    }
    var marginPercent = product.priceCents > 0
      ? Math.round(((product.priceCents - product.costCents) / product.priceCents) * 100)
      : 0;
    return {
      totalPieces: totalPieces,
      lowCount: lowCount,
      zeroCount: zeroCount,
      marginPercent: marginPercent,
      stockCostCents: totalPieces * product.costCents
    };
  }

  function searchProducts(query) {
    var q = normalizeText(query);
    if (!q) return state.products.slice();
    var out = [];
    for (var i = 0; i < state.products.length; i++) {
      var p = state.products[i];
      var hay = normalizeText(p.name + ' ' + p.codePrefix + ' ' + p.colors.join(' '));
      var matched = hay.indexOf(q) !== -1;
      if (!matched) {
        for (var c = 0; c < p.colors.length && !matched; c++) {
          for (var s = 0; s < p.sizes.length && !matched; s++) {
            var vCode = normalizeText(makeVariantCode(p.codePrefix, p.colors[c], p.sizes[s]));
            if (vCode.indexOf(q) !== -1) matched = true;
          }
        }
      }
      if (matched) out.push(p);
    }
    return out;
  }

  function getSizePresets() {
    return SIZE_PRESETS.slice();
  }

  function generateUniquePrefix(name) {
    var used = {};
    for (var i = 0; i < state.products.length; i++) {
      used[state.products[i].codePrefix] = true;
    }
    var words = normalizeText(name).split(/\s+/).filter(Boolean);
    var base = '';
    if (words.length >= 2) {
      base = (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
    } else if (words.length === 1) {
      base = words[0].slice(0, 2).toUpperCase();
    }
    if (base.length < 2) base = 'NP';
    if (!used[base]) return base;
    for (var n = 2; n <= 99; n++) {
      var cand = base + String(n);
      if (!used[cand]) return cand;
    }
    return 'NP' + Date.now();
  }

  function createProduct(opts) {
    var cleanName = String((opts && opts.name) || '').trim();
    var priceCents = Math.max(0, Math.round(Number(opts && opts.priceCents) || 0));
    var costCents = Math.max(0, Math.round(Number(opts && opts.costCents) || 0));
    var colors = (opts && Array.isArray(opts.colors)) ? opts.colors.filter(Boolean) : [];
    var sizes = (opts && Array.isArray(opts.sizes)) ? opts.sizes.filter(Boolean) : [];
    if (!cleanName || priceCents <= 0 || colors.length === 0 || sizes.length === 0) {
      return null;
    }

    var baseSlug = slugify(cleanName);
    var slug = baseSlug;
    var suffix = 2;
    while (getProductBySlug(slug)) {
      slug = baseSlug + '-' + suffix;
      suffix += 1;
    }

    var stockMap = {};
    for (var c = 0; c < colors.length; c++) {
      stockMap[colors[c]] = {};
      for (var s = 0; s < sizes.length; s++) {
        stockMap[colors[c]][sizes[s]] = 0;
      }
    }

    var newProd = {
      id: 'p_' + Date.now(),
      slug: slug,
      codePrefix: generateUniquePrefix(cleanName),
      name: cleanName,
      priceCents: priceCents,
      costCents: costCents,
      minStock: 2,
      isTopSeller: false,
      hasPhoto: Boolean(opts && opts.hasPhoto),
      colors: colors.slice(),
      sizes: sizes.slice(),
      stock: stockMap
    };

    state.products.unshift(newProd);
    notify();
    return newProd;
  }

  /* Cart computation: total = max(0, sum(qty * price - itemDiscount) - totalDiscount - exchangeCredit) */
  function calculateCart(cartObj) {
    var cart = cartObj || state.cart;
    var grossSubtotalCents = 0;
    var itemDiscountsCents = 0;
    var totalPieces = 0;
    var enrichedLines = [];

    for (var i = 0; i < cart.lines.length; i++) {
      var line = cart.lines[i];
      var lineGross = line.qty * line.unitPriceCents;
      var lineDisc = 0;
      if (line.discount && line.discount.rawValue > 0) {
        if (line.discount.mode === 'percent') {
          lineDisc = Math.round((lineGross * line.discount.rawValue) / 100);
        } else {
          lineDisc = Math.round(line.discount.rawValue);
        }
      }
      if (lineDisc > lineGross) lineDisc = lineGross;
      if (lineDisc < 0) lineDisc = 0;
      var lineNet = lineGross - lineDisc;

      var prod = getProductBySlug(line.productSlug);
      var availableStock = prod ? getVariantStock(prod, line.color, line.size) : 0;

      grossSubtotalCents += lineGross;
      itemDiscountsCents += lineDisc;
      totalPieces += line.qty;

      enrichedLines.push({
        id: line.id,
        productSlug: line.productSlug,
        productName: line.productName,
        color: line.color,
        size: line.size,
        code: line.code,
        qty: line.qty,
        unitPriceCents: line.unitPriceCents,
        lineGrossCents: lineGross,
        lineDiscountCents: lineDisc,
        lineNetCents: lineNet,
        discount: line.discount,
        availableStock: availableStock,
        exceedsStock: line.qty > availableStock || availableStock === 0
      });
    }

    var afterItemDiscountsCents = grossSubtotalCents - itemDiscountsCents;
    var orderDiscountCents = 0;
    if (cart.orderDiscount && cart.orderDiscount.rawValue > 0) {
      if (cart.orderDiscount.mode === 'percent') {
        orderDiscountCents = Math.round((afterItemDiscountsCents * cart.orderDiscount.rawValue) / 100);
      } else {
        orderDiscountCents = Math.round(cart.orderDiscount.rawValue);
      }
    }
    if (orderDiscountCents > afterItemDiscountsCents) {
      orderDiscountCents = afterItemDiscountsCents;
    }
    if (orderDiscountCents < 0) orderDiscountCents = 0;

    var allDiscountsCents = itemDiscountsCents + orderDiscountCents;
    var netBeforeCreditCents = afterItemDiscountsCents - orderDiscountCents;
    var exchangeCreditCents = (cart.exchange && cart.exchange.creditCents > 0) ? cart.exchange.creditCents : 0;
    var totalCents = Math.max(0, netBeforeCreditCents - exchangeCreditCents);
    var refundCents = exchangeCreditCents > netBeforeCreditCents ? (exchangeCreditCents - netBeforeCreditCents) : 0;

    var effectiveDiscountPct = grossSubtotalCents > 0
      ? Math.round((allDiscountsCents / grossSubtotalCents) * 1000) / 10
      : 0;

    return {
      lines: enrichedLines,
      totalPieces: totalPieces,
      grossSubtotalCents: grossSubtotalCents,
      itemDiscountsCents: itemDiscountsCents,
      orderDiscountCents: orderDiscountCents,
      allDiscountsCents: allDiscountsCents,
      netBeforeCreditCents: netBeforeCreditCents,
      exchangeCreditCents: exchangeCreditCents,
      refundCents: refundCents,
      isExchange: Boolean(cart.exchange),
      totalCents: totalCents,
      effectiveDiscountPct: effectiveDiscountPct
    };
  }

  function getCartQtyForVariant(productSlug, color, size) {
    var sum = 0;
    for (var i = 0; i < state.cart.lines.length; i++) {
      var l = state.cart.lines[i];
      if (l.productSlug === productSlug && l.color === color && l.size === size) {
        sum += l.qty;
      }
    }
    return sum;
  }

  function addCartItem(productSlug, color, size, qtyToAdd) {
    var product = getProductBySlug(productSlug);
    if (!product) return null;
    var delta = qtyToAdd || 1;
    var code = getVariantCode(product, color, size);
    for (var i = 0; i < state.cart.lines.length; i++) {
      var l = state.cart.lines[i];
      if (l.productSlug === productSlug && l.color === color && l.size === size) {
        l.qty += delta;
        notify();
        return l;
      }
    }
    var newLine = {
      id: 'line_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      productSlug: product.slug,
      productName: product.name,
      color: color,
      size: size,
      code: code,
      qty: delta,
      unitPriceCents: product.priceCents,
      discount: null
    };
    state.cart.lines.push(newLine);
    notify();
    return newLine;
  }

  function setCartLineQty(lineId, newQty) {
    for (var i = 0; i < state.cart.lines.length; i++) {
      if (state.cart.lines[i].id === lineId) {
        if (newQty <= 0) {
          state.cart.lines.splice(i, 1);
        } else {
          state.cart.lines[i].qty = newQty;
        }
        notify();
        return;
      }
    }
  }

  function removeCartLine(lineId) {
    setCartLineQty(lineId, 0);
  }

  function undoActiveExchangeStock() {
    if (state.cart && state.cart.exchange && state.cart.exchange.stockRestored) {
      var ret = state.cart.exchange.returnedItems || [];
      for (var i = 0; i < ret.length; i++) {
        var r = ret[i];
        var prod = getProductBySlug(r.productSlug);
        if (prod && prod.stock && prod.stock[r.color]) {
          var cur = getVariantStock(prod, r.color, r.size);
          prod.stock[r.color][r.size] = Math.max(0, cur - r.qty);
        }
      }
      state.cart.exchange.stockRestored = false;
    }
  }

  function cancelCartExchange() {
    undoActiveExchangeStock();
    state.cart.exchange = null;
    notify();
  }

  function clearCart() {
    undoActiveExchangeStock();
    state.cart = createEmptyCart();
    notify();
  }

  function setCartChannel(channel) {
    state.cart.channel = channel;
    notify();
  }

  function setCartCustomer(customerObj) {
    state.cart.customer = customerObj || null;
    notify();
  }

  function setOrderDiscount(mode, rawValue, approvedByOwner) {
    state.cart.orderDiscount = {
      mode: mode || 'money',
      rawValue: Number(rawValue) || 0,
      approvedByOwner: Boolean(approvedByOwner)
    };
    notify();
  }

  function setLineDiscount(lineId, mode, rawValue, approvedByOwner) {
    for (var i = 0; i < state.cart.lines.length; i++) {
      if (state.cart.lines[i].id === lineId) {
        if (!rawValue || Number(rawValue) <= 0) {
          state.cart.lines[i].discount = null;
        } else {
          state.cart.lines[i].discount = {
            mode: mode || 'money',
            rawValue: Number(rawValue) || 0,
            approvedByOwner: Boolean(approvedByOwner)
          };
        }
        notify();
        return;
      }
    }
  }

  /* Exchange & Cancellation (S-22, S-23) */
  function getSaleItemUnitPaidCents(sale, itemIndex) {
    if (!sale || !sale.items || !sale.items[itemIndex]) return 0;
    var item = sale.items[itemIndex];
    var lineNetAfterItemDisc = item.qty * item.unitPriceCents - (item.discountCents || 0);
    var orderDisc = sale.orderDiscountCents || 0;
    if (orderDisc <= 0) {
      return item.qty > 0 ? Math.round(lineNetAfterItemDisc / item.qty) : item.unitPriceCents;
    }
    var sumAfterItemDisc = 0;
    for (var i = 0; i < sale.items.length; i++) {
      var it = sale.items[i];
      sumAfterItemDisc += (it.qty * it.unitPriceCents - (it.discountCents || 0));
    }
    if (sumAfterItemDisc <= 0) return 0;
    var proratedLinePaid = Math.round((lineNetAfterItemDisc / sumAfterItemDisc) * sale.totalCents);
    return item.qty > 0 ? Math.round(proratedLinePaid / item.qty) : 0;
  }

  function startExchange(opts) {
    var returnedRaw = (opts && Array.isArray(opts.returnedItems)) ? opts.returnedItems : [];
    var cleanReturned = [];
    var creditCents = 0;

    for (var i = 0; i < returnedRaw.length; i++) {
      var r = returnedRaw[i];
      var qty = Math.round(Number(r.qty) || 0);
      if (qty <= 0) continue;
      var prod = getProductBySlug(r.productSlug);
      var unitCred = Math.max(0, Math.round(Number(r.unitCreditCents) || (prod ? prod.priceCents : 0)));
      var lineCred = qty * unitCred;
      creditCents += lineCred;
      cleanReturned.push({
        productSlug: r.productSlug,
        productName: r.productName || (prod ? prod.name : r.productSlug),
        color: r.color,
        size: r.size,
        code: prod ? getVariantCode(prod, r.color, r.size) : '',
        qty: qty,
        unitCreditCents: unitCred,
        lineCreditCents: lineCred
      });
    }

    if (cleanReturned.length === 0) return false;

    undoActiveExchangeStock();
    state.cart = createEmptyCart();

    /* Immediately return selected items to stock */
    for (var j = 0; j < cleanReturned.length; j++) {
      var cr = cleanReturned[j];
      var p = getProductBySlug(cr.productSlug);
      if (p) {
        if (!p.stock[cr.color]) p.stock[cr.color] = {};
        p.stock[cr.color][cr.size] = getVariantStock(p, cr.color, cr.size) + cr.qty;
      }
    }

    var originSale = opts && opts.originSaleId ? getSaleById(opts.originSaleId) : null;
    if (originSale && originSale.customer) {
      var existingCust = getCustomerById(originSale.customer.id) || originSale.customer;
      state.cart.customer = existingCust;
    }

    state.cart.exchange = {
      originSaleId: originSale ? originSale.id : null,
      originSaleNumber: originSale ? originSale.number : null,
      returnedItems: cleanReturned,
      creditCents: creditCents,
      stockRestored: true
    };

    notify();
    return true;
  }

  function canEmployeeCancelDirectly(sale) {
    if (!sale || sale.syncStatus === 'cancelled') return false;
    if (state.profile === 'dona') return true;
    var op = getActiveOperator();
    if (sale.seller !== op.name) return false;
    var windowMin = (state.permissions && typeof state.permissions.cancelOwnWindowMinutes === 'number')
      ? state.permissions.cancelOwnWindowMinutes
      : 15;
    if (windowMin <= 0) return false;
    if (!sale.createdAtMs) return false;
    return (Date.now() - sale.createdAtMs) <= windowMin * 60 * 1000;
  }

  function cancelSale(saleId, reasonText, approvedByOwner) {
    var sale = getSaleById(saleId);
    if (!sale || sale.syncStatus === 'cancelled') return null;

    var cleanReason = String(reasonText || '').trim();
    if (!cleanReason) return null;

    /* Return items to stock (accounting for any items already returned via exchange) */
    for (var i = 0; i < sale.items.length; i++) {
      var it = sale.items[i];
      var remainingQty = Math.max(0, it.qty - (it.exchangedQty || 0));
      if (remainingQty <= 0) continue;
      var prod = getProductBySlug(it.productSlug);
      if (prod) {
        if (!prod.stock[it.color]) prod.stock[it.color] = {};
        prod.stock[it.color][it.size] = getVariantStock(prod, it.color, it.size) + remainingQty;
      }
    }

    var op = getActiveOperator();
    var nowStr = getCurrentTimeHHMM();
    sale.syncStatus = 'cancelled';
    sale.cancelInfo = {
      reason: cleanReason,
      cancelledBy: op.name,
      timeStr: nowStr,
      dateStr: '18/12/2026',
      approvedByOwner: Boolean(approvedByOwner)
    };

    state.notifications.unshift({
      id: 'n_cancel_' + Date.now(),
      title: window.t('cancelSale.notifTitle', { num: sale.number, amount: formatMoney(sale.totalCents) }),
      body: window.t('cancelSale.notifBody', { by: op.name, reason: cleanReason }),
      time: nowStr,
      unread: true,
      targetHash: '#/vendas/' + encodeURIComponent(sale.id)
    });

    notify();
    return sale;
  }

  /* Customer lookup & management */
  function getCustomerById(customerId) {
    if (!customerId) return null;
    for (var i = 0; i < state.customers.length; i++) {
      if (state.customers[i].id === customerId) return state.customers[i];
    }
    return null;
  }

  function findCustomerByPhone(phoneInput) {
    var digits = extractDigits(phoneInput);
    if (digits.length < 10) return null;
    for (var i = 0; i < state.customers.length; i++) {
      if (state.customers[i].phoneDigits === digits) {
        return state.customers[i];
      }
    }
    return null;
  }

  function createCustomer(name, phoneInput, extra) {
    var digits = extractDigits(phoneInput);
    var formatted = formatPhoneMask(digits);
    var existing = findCustomerByPhone(digits);
    if (existing) return existing;
    var ext = extra || {};
    var customer = {
      id: 'c_' + Date.now(),
      name: String(name || '').trim(),
      phone: formatted,
      phoneDigits: digits,
      instagram: (ext.instagram && String(ext.instagram).trim()) || '—',
      birthday: (ext.birthday && String(ext.birthday).trim()) || '—',
      sizes: (ext.sizes && String(ext.sizes).trim()) || '—',
      lastPurchase: ext.lastPurchase || window.t('customer.todayLabel'),
      pastPurchases: []
    };
    state.customers.unshift(customer);
    notify();
    return customer;
  }

  function saveCustomerDetails(opts) {
    if (!opts) return null;
    var id = opts.id;
    var cleanName = String(opts.name || '').trim();
    var digits = extractDigits(opts.phone || '');
    if (!cleanName || digits.length < 10) return null;

    var target = id ? getCustomerById(id) : null;
    if (!target) {
      return createCustomer(cleanName, digits, {
        instagram: opts.instagram,
        birthday: opts.birthday,
        sizes: opts.sizes,
        lastPurchase: '—'
      });
    }

    target.name = cleanName;
    target.phone = formatPhoneMask(digits);
    target.phoneDigits = digits;
    target.instagram = String(opts.instagram || '').trim() || '—';
    target.birthday = String(opts.birthday || '').trim() || '—';
    target.sizes = String(opts.sizes || '').trim() || '—';
    notify();
    return target;
  }

  function searchCustomers(query) {
    var q = normalizeText(query);
    var qDigits = extractDigits(query);
    if (!q) return state.customers.slice();
    var out = [];
    for (var i = 0; i < state.customers.length; i++) {
      var c = state.customers[i];
      var hay = normalizeText(c.name + ' ' + c.phone + ' ' + (c.instagram || '') + ' ' + (c.sizes || ''));
      if (hay.indexOf(q) !== -1 || (qDigits.length >= 3 && c.phoneDigits.indexOf(qDigits) !== -1)) {
        out.push(c);
      }
    }
    return out;
  }

  function getCustomerProfile(customerId) {
    var c = getCustomerById(customerId);
    if (!c) return null;

    var history = [];
    var totalSpentCents = 0;

    /* Live today sales first */
    for (var i = 0; i < state.sales.length; i++) {
      var s = state.sales[i];
      if (s.syncStatus === 'cancelled') continue;
      if (s.customer && (s.customer.id === c.id || extractDigits(s.customer.phone) === c.phoneDigits)) {
        var parts = [];
        for (var k = 0; k < s.items.length; k++) {
          parts.push(s.items[k].productName + ' · ' + s.items[k].color + ' · ' + s.items[k].size);
        }
        var netSaleSpend = s.totalCents - ((s.exchangeInfo && s.exchangeInfo.refundCents) || 0);
        totalSpentCents += Math.max(0, netSaleSpend);
        history.push({
          saleId: s.id,
          number: s.number,
          dateStr: s.dateStr + ' ' + s.timeStr,
          itemsSummary: parts.join(' + ') || window.t('sales.statusExchange'),
          totalCents: s.totalCents,
          isLiveSale: true
        });
      }
    }

    var past = Array.isArray(c.pastPurchases) ? c.pastPurchases : [];
    for (var p = 0; p < past.length; p++) {
      totalSpentCents += past[p].totalCents || 0;
      history.push({
        saleId: null,
        number: past[p].number,
        dateStr: past[p].dateStr,
        itemsSummary: past[p].itemsSummary,
        totalCents: past[p].totalCents,
        isLiveSale: false
      });
    }

    var firstName = c.name.split(/\s+/)[0] || c.name;
    var preferredSize = '';
    if (c.sizes && c.sizes !== '—') {
      preferredSize = c.sizes.split('/')[0].trim();
    }

    return {
      customer: c,
      firstName: firstName,
      preferredSize: preferredSize,
      totalSpentCents: totalSpentCents,
      purchaseCount: history.length,
      lastPurchaseLabel: history.length > 0 && history[0].isLiveSale ? '18/12' : (c.lastPurchase || '—'),
      history: history
    };
  }

  function getMockContacts() {
    var list = [];
    for (var i = 0; i < state.customers.length; i++) {
      var c = state.customers[i];
      list.push({
        name: c.name,
        phone: c.phone,
        isExisting: true
      });
    }
    if (!findCustomerByPhone('11955550105')) {
      list.push({ name: 'Beatriz Costa', phone: '(11) 95555-0105', isExisting: false });
    }
    if (!findCustomerByPhone('11955550106')) {
      list.push({ name: 'Juliana Alves', phone: '(11) 95555-0106', isExisting: false });
    }
    return list;
  }

  /* Complete sale (normal or exchange), decrement new items stock, update Hoje & Notifications */
  function completeSale(paymentsList) {
    var calc = calculateCart(state.cart);
    if (calc.lines.length === 0 && !calc.isExchange) return null;

    var list = Array.isArray(paymentsList) ? paymentsList : [];
    var paidCents = 0;
    var cashPaidCents = 0;
    var cleanPayments = [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var amt = Math.round(Number(p.amountCents) || 0);
      if (amt <= 0) continue;
      paidCents += amt;
      if (p.method === 'dinheiro') cashPaidCents += amt;
      cleanPayments.push({ method: p.method, amountCents: amt });
    }

    if (paidCents < calc.totalCents) return null;
    var changeCents = paidCents - calc.totalCents;
    if (changeCents > cashPaidCents) return null;

    /* Decrement exact color * size stock for new items taken */
    for (var j = 0; j < calc.lines.length; j++) {
      var line = calc.lines[j];
      var prod = getProductBySlug(line.productSlug);
      if (prod && prod.stock && prod.stock[line.color]) {
        var curStock = getVariantStock(prod, line.color, line.size);
        prod.stock[line.color][line.size] = Math.max(0, curStock - line.qty);
      }
    }

    var operator = getActiveOperator();
    var isOnline = state.isOnline;
    var saleId;
    var saleNumber;
    var provisionalNumber = null;

    if (isOnline) {
      var numStr = padSaleNumber(state.nextSaleSeq);
      state.nextSaleSeq += 1;
      saleId = numStr;
      saleNumber = '#' + numStr;
    } else {
      var provStr = 'P-' + padSaleNumber(state.nextProvisionalSeq);
      state.nextProvisionalSeq += 1;
      saleId = provStr;
      saleNumber = provStr;
      provisionalNumber = provStr;
    }

    var customerSnap = null;
    if (state.cart.customer) {
      customerSnap = {
        id: state.cart.customer.id,
        name: state.cart.customer.name,
        phone: state.cart.customer.phone
      };
      for (var k = 0; k < state.customers.length; k++) {
        if (state.customers[k].id === state.cart.customer.id) {
          state.customers[k].lastPurchase = '18/12';
          break;
        }
      }
    }

    var timeNow = getCurrentTimeHHMM();
    var saleItems = [];
    for (var m = 0; m < calc.lines.length; m++) {
      var cl = calc.lines[m];
      saleItems.push({
        productSlug: cl.productSlug,
        productName: cl.productName,
        color: cl.color,
        size: cl.size,
        code: cl.code,
        qty: cl.qty,
        unitPriceCents: cl.unitPriceCents,
        discountCents: cl.lineDiscountCents
      });
    }

    var exchangeSnap = null;
    if (state.cart.exchange) {
      exchangeSnap = {
        originSaleId: state.cart.exchange.originSaleId,
        originSaleNumber: state.cart.exchange.originSaleNumber,
        returnedItems: state.cart.exchange.returnedItems.slice(),
        creditCents: calc.exchangeCreditCents,
        refundCents: calc.refundCents,
        netItemsCents: calc.netBeforeCreditCents
      };
      if (exchangeSnap.originSaleId) {
        var orig = getSaleById(exchangeSnap.originSaleId);
        if (orig && Array.isArray(orig.items)) {
          for (var ri = 0; ri < exchangeSnap.returnedItems.length; ri++) {
            var retIt = exchangeSnap.returnedItems[ri];
            for (var oi = 0; oi < orig.items.length; oi++) {
              var oIt = orig.items[oi];
              if (oIt.productSlug === retIt.productSlug && oIt.color === retIt.color && oIt.size === retIt.size) {
                oIt.exchangedQty = Math.min(oIt.qty, (oIt.exchangedQty || 0) + retIt.qty);
                break;
              }
            }
          }
        }
      }
    }

    var discountPctRounded = Math.round(calc.effectiveDiscountPct);
    var saleRecord = {
      id: saleId,
      number: saleNumber,
      provisionalNumber: provisionalNumber,
      shiftId: state.cashSession.isOpen ? state.cashSession.id : null,
      createdAtMs: Date.now(),
      dateStr: '18/12/2026',
      timeStr: timeNow,
      seller: operator.name,
      channel: state.cart.channel,
      customer: customerSnap,
      items: saleItems,
      subtotalCents: calc.grossSubtotalCents,
      itemDiscountsCents: calc.itemDiscountsCents,
      orderDiscountCents: calc.orderDiscountCents,
      discountPercent: discountPctRounded,
      approvedByOwner: Boolean(state.cart.orderDiscount && state.cart.orderDiscount.approvedByOwner),
      isExchange: Boolean(exchangeSnap),
      exchangeInfo: exchangeSnap,
      totalCents: calc.totalCents,
      payments: cleanPayments,
      changeCents: changeCents,
      syncStatus: isOnline ? 'completed' : 'pending',
      isProvisional: !isOnline,
      isNew: true
    };

    state.sales.unshift(saleRecord);

    if (isOnline) {
      addSaleNotification(saleRecord);
    }

    /* Reset cart WITHOUT undoing the returned exchange stock */
    state.cart = createEmptyCart();
    notify();
    return saleRecord;
  }

  function addSaleNotification(sale) {
    var channelLabel = window.t('pos.channels.' + sale.channel);
    var customerPart = sale.customer ? ' · ' + sale.customer.name : '';
    var titleKey = sale.isExchange
      ? 'notifications.exchangeRegisteredTitle'
      : 'notifications.saleRegisteredTitle';
    state.notifications.unshift({
      id: 'n_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      title: window.t(titleKey, { num: sale.number, amount: formatMoney(sale.totalCents) }),
      body: sale.seller + ' · ' + channelLabel + customerPart,
      time: sale.timeStr,
      unread: true,
      targetHash: '#/vendas/' + encodeURIComponent(sale.id)
    });
  }

  function getSaleById(idOrNum) {
    var clean = decodeURIComponent(String(idOrNum || '')).replace(/^#/, '');
    for (var i = 0; i < state.sales.length; i++) {
      var s = state.sales[i];
      if (
        s.id === clean ||
        s.number === clean ||
        s.number === '#' + clean ||
        (s.provisionalNumber && s.provisionalNumber === clean)
      ) {
        return s;
      }
    }
    return null;
  }

  /* Current cash shift calculation (S-40, S-41, S-42) */
  function getShiftMetrics() {
    var cs = state.cashSession;
    var cashSalesCents = 0;
    var pixSalesCents = 0;
    var cardSalesCents = 0;
    var otherSalesCents = 0;
    var salesCount = 0;
    var totalSalesCents = 0;

    if (cs && cs.id) {
      for (var i = 0; i < state.sales.length; i++) {
        var s = state.sales[i];
        if (s.syncStatus === 'cancelled') continue;
        if (s.shiftId !== cs.id) continue;

        salesCount += 1;
        var refundCents = (s.exchangeInfo && s.exchangeInfo.refundCents) || 0;
        totalSalesCents += (s.totalCents - refundCents);
        if (refundCents > 0) {
          cashSalesCents -= refundCents;
        }

        var changeLeft = s.changeCents || 0;
        for (var p = 0; p < s.payments.length; p++) {
          var pay = s.payments[p];
          if (pay.method === 'pix') {
            pixSalesCents += pay.amountCents;
          } else if (pay.method === 'debito' || pay.method === 'credito') {
            cardSalesCents += pay.amountCents;
          } else if (pay.method === 'dinheiro') {
            var netCash = Math.max(0, pay.amountCents - changeLeft);
            changeLeft = Math.max(0, changeLeft - pay.amountCents);
            cashSalesCents += netCash;
          } else {
            otherSalesCents += pay.amountCents;
          }
        }
      }
    }

    var openingCents = cs ? (cs.openingCents || 0) : 0;
    var withdrawalsCents = cs ? (cs.withdrawalsCents || 0) : 0;
    var additionsCents = cs ? (cs.additionsCents || 0) : 0;
    var expectedCashCents = (cs && cs.isOpen)
      ? (openingCents + cashSalesCents - withdrawalsCents + additionsCents)
      : 0;

    return {
      openingCents: openingCents,
      cashSalesCents: cashSalesCents,
      withdrawalsCents: withdrawalsCents,
      additionsCents: additionsCents,
      expectedCashCents: expectedCashCents,
      pixSalesCents: pixSalesCents,
      cardSalesCents: cardSalesCents,
      otherSalesCents: otherSalesCents,
      salesCount: salesCount,
      totalSalesCents: Math.max(0, totalSalesCents)
    };
  }

  /* Dashboard metrics for S-04 Hoje & S-03 */
  function getTodayMetrics() {
    var count = 0;
    var totalCents = 0;
    var pixCents = 0;
    var cardCents = 0;
    var cashNetCents = 0;
    var otherCents = 0;
    var pendingCount = 0;

    for (var i = 0; i < state.sales.length; i++) {
      var s = state.sales[i];
      if (s.syncStatus === 'cancelled') continue;
      if (s.syncStatus === 'pending') pendingCount += 1;
      count += 1;
      var refundCents = (s.exchangeInfo && s.exchangeInfo.refundCents) || 0;
      totalCents += (s.totalCents - refundCents);
      if (refundCents > 0) {
        cashNetCents -= refundCents;
      }

      var changeLeft = s.changeCents || 0;
      for (var p = 0; p < s.payments.length; p++) {
        var pay = s.payments[p];
        if (pay.method === 'pix') {
          pixCents += pay.amountCents;
        } else if (pay.method === 'debito' || pay.method === 'credito') {
          cardCents += pay.amountCents;
        } else if (pay.method === 'dinheiro') {
          var netCash = Math.max(0, pay.amountCents - changeLeft);
          changeLeft = Math.max(0, changeLeft - pay.amountCents);
          cashNetCents += netCash;
        } else {
          otherCents += pay.amountCents;
        }
      }
    }

    totalCents = Math.max(0, totalCents);
    cashNetCents = Math.max(0, cashNetCents);

    var avgTicketCents = count > 0 ? Math.round(totalCents / count) : 0;
    var vsLastWeekPct = state.lastWeekSameDayCents > 0
      ? Math.round(((totalCents - state.lastWeekSameDayCents) / state.lastWeekSameDayCents) * 100)
      : 0;

    var shiftMetrics = getShiftMetrics();
    var expectedCashCents = shiftMetrics.expectedCashCents;

    /* Collect active alerts: low stock variants + cancelled sales + high discount sales */
    var alerts = [];
    for (var ci0 = 0; ci0 < state.sales.length; ci0++) {
      var csale = state.sales[ci0];
      if (csale.syncStatus === 'cancelled' && csale.cancelInfo) {
        alerts.push({
          id: 'canc_' + csale.id,
          type: 'cancelled',
          text: window.t('today.alertCancelledSale', { num: csale.number, reason: csale.cancelInfo.reason }),
          targetHash: '#/vendas/' + encodeURIComponent(csale.id)
        });
        break;
      }
    }

    for (var pi = 0; pi < state.products.length; pi++) {
      var prod = state.products[pi];
      var min = prod.minStock || 2;
      for (var ci = 0; ci < prod.colors.length; ci++) {
        var col = prod.colors[ci];
        for (var si = 0; si < prod.sizes.length; si++) {
          var sz = prod.sizes[si];
          var q = getVariantStock(prod, col, sz);
          if (q > 0 && q < min && alerts.length < 3) {
            alerts.push({
              id: 'low_' + prod.slug + '_' + col + '_' + sz,
              type: 'low_stock',
              text: window.t('today.alertLowStock', { product: prod.name, color: col, size: sz, qty: q }),
              targetHash: '#/estoque/' + prod.slug
            });
          }
        }
      }
    }

    for (var hi = 0; hi < state.sales.length; hi++) {
      var hs = state.sales[hi];
      if (hs.syncStatus !== 'cancelled' && hs.discountPercent > 10) {
        alerts.push({
          id: 'disc_' + hs.id,
          type: 'high_discount',
          text: window.t('today.alertHighDiscount', { pct: hs.discountPercent, num: hs.number }),
          targetHash: '#/vendas/' + encodeURIComponent(hs.id)
        });
        break;
      }
    }

    return {
      count: count,
      pendingCount: pendingCount,
      totalCents: totalCents,
      avgTicketCents: avgTicketCents,
      vsLastWeekPct: vsLastWeekPct,
      pixCents: pixCents,
      cardCents: cardCents,
      cashNetCents: cashNetCents,
      otherCents: otherCents,
      expectedCashCents: expectedCashCents,
      alerts: alerts
    };
  }

  /* Cash Register Actions (S-40, S-41, S-42, S-43, S-44) */
  function openCashSession(openingCents) {
    var amt = Math.max(0, Math.round(Number(openingCents) || 0));
    var op = getActiveOperator();
    var timeNow = getCurrentTimeHHMM();

    state.cashSession = {
      id: 'shift_' + Date.now(),
      isOpen: true,
      dateStr: '18/12/2026',
      openedBy: op.name,
      openedAt: timeNow,
      openingCents: amt,
      withdrawalsCents: 0,
      additionsCents: 0,
      movements: []
    };

    state.notifications.unshift({
      id: 'n_cash_open_' + Date.now(),
      title: window.t('cash.openedNotifTitle', { by: op.name, time: timeNow }),
      body: window.t('cash.openedNotifBody', { amount: formatMoney(amt) }),
      time: timeNow,
      unread: true,
      targetHash: '#/caixa'
    });

    notify();
    return state.cashSession;
  }

  function addCashMovement(opts) {
    if (!state.cashSession.isOpen || !opts) return null;
    var type = opts.type === 'addition' ? 'addition' : 'withdrawal';
    var amt = Math.max(0, Math.round(Number(opts.amountCents) || 0));
    if (amt <= 0) return null;

    var op = getActiveOperator();
    var timeNow = getCurrentTimeHHMM();
    var reason = String(opts.reason || '').trim() || window.t('cash.reasons.outro');
    var note = String(opts.note || '').trim();

    var mov = {
      id: 'mov_' + Date.now(),
      type: type,
      amountCents: amt,
      reason: reason,
      note: note,
      timeStr: timeNow,
      by: op.name
    };

    state.cashSession.movements = state.cashSession.movements || [];
    state.cashSession.movements.unshift(mov);

    if (type === 'withdrawal') {
      state.cashSession.withdrawalsCents = (state.cashSession.withdrawalsCents || 0) + amt;
    } else {
      state.cashSession.additionsCents = (state.cashSession.additionsCents || 0) + amt;
    }

    var typeLabel = type === 'withdrawal'
      ? window.t('cash.typeWithdrawal')
      : window.t('cash.typeAddition');

    state.notifications.unshift({
      id: 'n_mov_' + Date.now(),
      title: window.t('cash.movementNotifTitle', { type: typeLabel, amount: formatMoney(amt) }),
      body: window.t('cash.movementNotifBody', {
        by: op.name,
        reason: reason,
        note: note ? ' (' + note + ')' : ''
      }),
      time: timeNow,
      unread: true,
      targetHash: '#/caixa'
    });

    notify();
    return mov;
  }

  function closeCashSession(opts) {
    if (!state.cashSession.isOpen || !opts) return null;
    var cs = state.cashSession;
    var sm = getShiftMetrics();
    var countedCents = Math.max(0, Math.round(Number(opts.countedCents) || 0));
    var diffCents = countedCents - sm.expectedCashCents;
    var justification = String(opts.justification || '').trim();
    if (Math.abs(diffCents) > 500 && !justification) {
      return null;
    }

    var toSafeCents = Math.max(0, Math.min(countedCents, Math.round(Number(opts.toSafeCents) || 0)));
    var leftForTomorrowCents = Math.max(0, countedCents - toSafeCents);
    var op = getActiveOperator();
    var closeTime = getCurrentTimeHHMM();

    var record = {
      id: cs.id || ('shift_closed_' + Date.now()),
      dateStr: cs.dateStr || '18/12/2026',
      openedBy: cs.openedBy,
      openedAt: cs.openedAt,
      closedBy: op.name,
      closedAt: closeTime,
      openingCents: sm.openingCents,
      cashSalesCents: sm.cashSalesCents,
      withdrawalsCents: sm.withdrawalsCents,
      additionsCents: sm.additionsCents,
      movements: (cs.movements || []).slice(),
      expectedCents: sm.expectedCashCents,
      countedCents: countedCents,
      diffCents: diffCents,
      justification: justification,
      toSafeCents: toSafeCents,
      leftForTomorrowCents: leftForTomorrowCents,
      pixCents: sm.pixSalesCents,
      cardCents: sm.cardSalesCents,
      otherCents: sm.otherSalesCents,
      salesCount: sm.salesCount,
      totalSalesCents: sm.totalSalesCents
    };

    state.shiftHistory = state.shiftHistory || [];
    state.shiftHistory.unshift(record);
    state.cashSession.isOpen = false;

    var pushText;
    if (diffCents === 0) {
      pushText = window.t('cash.pushClosedExact', {
        by: op.name,
        count: sm.salesCount,
        total: formatMoney(sm.totalSalesCents)
      });
    } else if (diffCents < 0) {
      pushText = window.t('cash.pushClosedShort', { diff: formatMoney(Math.abs(diffCents)) });
    } else {
      pushText = window.t('cash.pushClosedOver', { diff: formatMoney(diffCents) });
    }

    var receiptHash = '#/caixa/comprovante/' + encodeURIComponent(record.id);
    state.notifications.unshift({
      id: 'n_close_' + Date.now(),
      title: pushText,
      body: justification
        ? window.t('cash.receiptJustification', { text: justification })
        : window.t('cash.shiftExpectedCounted', {
            expected: formatMoney(record.expectedCents),
            counted: formatMoney(record.countedCents)
          }),
      time: closeTime,
      unread: true,
      targetHash: receiptHash
    });

    notify();
    return {
      record: record,
      pushText: pushText,
      targetHash: receiptHash
    };
  }

  function getShiftById(shiftId) {
    var clean = decodeURIComponent(String(shiftId || ''));
    var list = state.shiftHistory || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === clean) return list[i];
    }
    return null;
  }

  /* Trip Purchase & Replenishment List (S-34, S-35) */
  function getPurchaseDraft() {
    if (!state.purchaseDraft) {
      state.purchaseDraft = createEmptyPurchaseDraft();
    }
    return state.purchaseDraft;
  }

  function setPurchaseHeader(location, dateStr, silent) {
    var d = getPurchaseDraft();
    if (typeof location === 'string') d.location = location;
    if (typeof dateStr === 'string') d.dateStr = dateStr;
    if (silent) {
      persistState();
    } else {
      notify();
    }
  }

  function addPurchaseLine(productSlug, opts) {
    var prod = getProductBySlug(productSlug);
    if (!prod) return null;
    var d = getPurchaseDraft();
    var options = opts || {};

    for (var i = 0; i < d.lines.length; i++) {
      if (d.lines[i].productSlug === productSlug) {
        return d.lines[i];
      }
    }

    var baseCost = typeof options.costCents === 'number' ? options.costCents : (prod.costCents || 0);
    var costsByColor = {};
    var qtys = {};
    for (var c = 0; c < prod.colors.length; c++) {
      var col = prod.colors[c];
      costsByColor[col] = baseCost;
      qtys[col] = {};
      for (var s = 0; s < prod.sizes.length; s++) {
        var sz = prod.sizes[s];
        var initQty = (options.initialQtys && options.initialQtys[col] && options.initialQtys[col][sz]) || 0;
        qtys[col][sz] = initQty;
      }
    }

    var newLine = {
      productSlug: prod.slug,
      isNewProduct: Boolean(options.isNewProduct),
      bulkCostCents: baseCost,
      costsByColor: costsByColor,
      qtys: qtys
    };

    d.lines.push(newLine);
    notify();
    return newLine;
  }

  function removePurchaseLine(productSlug) {
    var d = getPurchaseDraft();
    for (var i = 0; i < d.lines.length; i++) {
      if (d.lines[i].productSlug === productSlug) {
        d.lines.splice(i, 1);
        notify();
        return;
      }
    }
  }

  function setPurchaseVariantQty(productSlug, color, size, qty, silent) {
    var d = getPurchaseDraft();
    var safeQty = Math.max(0, Math.round(Number(qty) || 0));
    for (var i = 0; i < d.lines.length; i++) {
      var l = d.lines[i];
      if (l.productSlug === productSlug) {
        if (!l.qtys[color]) l.qtys[color] = {};
        l.qtys[color][size] = safeQty;
        if (silent) {
          persistState();
        } else {
          notify();
        }
        return;
      }
    }
  }

  function setPurchaseColorCost(productSlug, color, costCents, silent) {
    var d = getPurchaseDraft();
    var safeCost = Math.max(0, Math.round(Number(costCents) || 0));
    for (var i = 0; i < d.lines.length; i++) {
      var l = d.lines[i];
      if (l.productSlug === productSlug) {
        l.costsByColor[color] = safeCost;
        if (silent) {
          persistState();
        } else {
          notify();
        }
        return;
      }
    }
  }

  function applyPurchaseBulkCost(productSlug, costCents) {
    var d = getPurchaseDraft();
    var prod = getProductBySlug(productSlug);
    if (!prod) return;
    var safeCost = Math.max(0, Math.round(Number(costCents) || 0));
    for (var i = 0; i < d.lines.length; i++) {
      var l = d.lines[i];
      if (l.productSlug === productSlug) {
        l.bulkCostCents = safeCost;
        for (var c = 0; c < prod.colors.length; c++) {
          l.costsByColor[prod.colors[c]] = safeCost;
        }
        notify();
        return;
      }
    }
  }

  function calculatePurchaseDraft() {
    var d = getPurchaseDraft();
    var totalPieces = 0;
    var totalCostCents = 0;
    var lineSummaries = [];

    for (var i = 0; i < d.lines.length; i++) {
      var l = d.lines[i];
      var prod = getProductBySlug(l.productSlug);
      if (!prod) continue;
      var linePieces = 0;
      var lineCostCents = 0;
      var maxColorCostCents = l.bulkCostCents || 0;

      for (var c = 0; c < prod.colors.length; c++) {
        var col = prod.colors[c];
        var colCost = typeof l.costsByColor[col] === 'number' ? l.costsByColor[col] : (l.bulkCostCents || 0);
        if (colCost > maxColorCostCents) maxColorCostCents = colCost;
        for (var s = 0; s < prod.sizes.length; s++) {
          var sz = prod.sizes[s];
          var q = (l.qtys[col] && l.qtys[col][sz]) ? l.qtys[col][sz] : 0;
          if (q > 0) {
            linePieces += q;
            lineCostCents += q * colCost;
          }
        }
      }

      totalPieces += linePieces;
      totalCostCents += lineCostCents;
      lineSummaries.push({
        line: l,
        product: prod,
        linePieces: linePieces,
        lineCostCents: lineCostCents,
        maxColorCostCents: maxColorCostCents,
        priceBelowCost: maxColorCostCents > prod.priceCents
      });
    }

    return {
      lines: lineSummaries,
      totalPieces: totalPieces,
      totalCostCents: totalCostCents
    };
  }

  function completeTripPurchase() {
    var d = getPurchaseDraft();
    var calc = calculatePurchaseDraft();
    if (calc.totalPieces <= 0) return null;

    var purchasedItems = [];
    for (var i = 0; i < calc.lines.length; i++) {
      var ls = calc.lines[i];
      if (ls.linePieces <= 0) continue;
      var prod = ls.product;
      var l = ls.line;

      var oldSummary = getProductSummary(prod);
      var oldPieces = Math.max(0, oldSummary.totalPieces);
      var oldCost = prod.costCents || 0;

      /* Weighted average cost update */
      var newTotalPieces = oldPieces + ls.linePieces;
      if (newTotalPieces > 0) {
        prod.costCents = Math.round((oldPieces * oldCost + ls.lineCostCents) / newTotalPieces);
      }

      for (var c = 0; c < prod.colors.length; c++) {
        var col = prod.colors[c];
        var colCost = typeof l.costsByColor[col] === 'number' ? l.costsByColor[col] : (l.bulkCostCents || 0);
        if (!prod.stock[col]) prod.stock[col] = {};
        for (var s = 0; s < prod.sizes.length; s++) {
          var sz = prod.sizes[s];
          var q = (l.qtys[col] && l.qtys[col][sz]) ? l.qtys[col][sz] : 0;
          if (q > 0) {
            prod.stock[col][sz] = getVariantStock(prod, col, sz) + q;
            purchasedItems.push({
              productSlug: prod.slug,
              productName: prod.name,
              color: col,
              size: sz,
              qty: q,
              costCents: colCost,
              priceCents: prod.priceCents,
              code: getVariantCode(prod, col, sz)
            });
          }
        }
      }
    }

    var loc = String(d.location || '').trim() || window.t('tripPurchase.defaultLocation');
    var dt = String(d.dateStr || '').trim() || window.t('tripPurchase.defaultDate');
    var nowStr = getCurrentTimeHHMM();

    var record = {
      id: 'pur_' + Date.now(),
      location: loc,
      dateStr: dt,
      timeStr: nowStr,
      savedOffline: !state.isOnline,
      totalPieces: calc.totalPieces,
      totalCostCents: calc.totalCostCents,
      items: purchasedItems
    };

    state.lastPurchase = record;
    state.labelConfig.source = 'purchase';
    state.purchaseDraft = createEmptyPurchaseDraft();

    var op = getActiveOperator();
    state.notifications.unshift({
      id: 'n_pur_' + Date.now(),
      title: window.t('tripPurchase.notifTitle', {
        pieces: calc.totalPieces === 1 ? window.t('pos.piecesOne') : window.t('pos.piecesMany', { count: calc.totalPieces }),
        amount: formatMoney(calc.totalCostCents)
      }),
      body: window.t('tripPurchase.notifBody', { by: op.name, location: loc }),
      time: nowStr,
      unread: true,
      targetHash: '#/estoque'
    });

    notify();
    return record;
  }

  function getReplenishmentList(period) {
    var mode = period === 'today' ? 'today' : '7d';
    var soldMap = {};

    function addSold(slug, color, size, qty) {
      if (!soldMap[slug]) soldMap[slug] = {};
      if (!soldMap[slug][color]) soldMap[slug][color] = {};
      soldMap[slug][color][size] = (soldMap[slug][color][size] || 0) + qty;
    }

    if (mode === '7d') {
      var slugs = Object.keys(SEEDED_7D_SOLD);
      for (var a = 0; a < slugs.length; a++) {
        var sg = slugs[a];
        var cols = Object.keys(SEEDED_7D_SOLD[sg]);
        for (var b = 0; b < cols.length; b++) {
          var cl = cols[b];
          var szs = Object.keys(SEEDED_7D_SOLD[sg][cl]);
          for (var c = 0; c < szs.length; c++) {
            addSold(sg, cl, szs[c], SEEDED_7D_SOLD[sg][cl][szs[c]]);
          }
        }
      }
    }

    for (var i = 0; i < state.sales.length; i++) {
      var s = state.sales[i];
      if (s.syncStatus === 'cancelled') continue;
      if (mode === '7d' && !s.isNew) continue;
      for (var k = 0; k < s.items.length; k++) {
        var it = s.items[k];
        addSold(it.productSlug, it.color, it.size, it.qty);
      }
    }

    var groups = [];
    var totalVariants = 0;
    var totalSold = 0;

    for (var pIdx = 0; pIdx < state.products.length; pIdx++) {
      var prod = state.products[pIdx];
      var min = prod.minStock || 2;
      var variants = [];

      for (var cIdx = 0; cIdx < prod.colors.length; cIdx++) {
        var color = prod.colors[cIdx];
        for (var sIdx = 0; sIdx < prod.sizes.length; sIdx++) {
          var size = prod.sizes[sIdx];
          var curStock = getVariantStock(prod, color, size);
          var soldQty = (soldMap[prod.slug] && soldMap[prod.slug][color] && soldMap[prod.slug][color][size]) || 0;
          if (curStock < min && soldQty > 0) {
            var suggestedBuy = Math.max(2, soldQty - curStock);
            variants.push({
              color: color,
              size: size,
              currentStock: curStock,
              soldQty: soldQty,
              suggestedQty: suggestedBuy,
              code: getVariantCode(prod, color, size)
            });
            totalVariants += 1;
            totalSold += soldQty;
          }
        }
      }

      if (variants.length > 0) {
        groups.push({
          product: prod,
          variants: variants
        });
      }
    }

    return {
      groups: groups,
      totalVariants: totalVariants,
      totalSold: totalSold
    };
  }

  function prefillTripFromReplenishment(period) {
    var rep = getReplenishmentList(period);
    state.purchaseDraft = createEmptyPurchaseDraft();
    for (var i = 0; i < rep.groups.length; i++) {
      var g = rep.groups[i];
      var initQtys = {};
      for (var j = 0; j < g.variants.length; j++) {
        var v = g.variants[j];
        if (!initQtys[v.color]) initQtys[v.color] = {};
        initQtys[v.color][v.size] = v.suggestedQty;
      }
      addPurchaseLine(g.product.slug, {
        costCents: g.product.costCents,
        initialQtys: initQtys
      });
    }
    notify();
    return rep.groups.length;
  }

  /* Barcode Labels & Bluetooth Printer (S-60, S-61, S-70) */
  function setLabelSource(source) {
    state.labelConfig.source = source === 'manual' ? 'manual' : 'purchase';
    notify();
  }

  function setLabelPaperSize(paperSize) {
    var valid = ['40x25', '50x30', '60x40', 'a4'];
    if (valid.indexOf(paperSize) === -1) return;
    state.labelConfig.paperSize = paperSize;
    notify();
  }

  function toggleLabelField(fieldKey) {
    if (!state.labelConfig.fields.hasOwnProperty(fieldKey)) return;
    state.labelConfig.fields[fieldKey] = !state.labelConfig.fields[fieldKey];
    notify();
  }

  function setManualLabelQty(productSlug, color, size, qty) {
    var key = productSlug + '__' + color + '__' + size;
    var safe = Math.max(0, Math.round(Number(qty) || 0));
    if (safe <= 0) {
      delete state.labelConfig.manualQtys[key];
    } else {
      state.labelConfig.manualQtys[key] = safe;
    }
    notify();
  }

  function fillManualLabelsFromStock(productSlug) {
    var prod = getProductBySlug(productSlug);
    if (!prod) return;
    for (var c = 0; c < prod.colors.length; c++) {
      var col = prod.colors[c];
      for (var s = 0; s < prod.sizes.length; s++) {
        var sz = prod.sizes[s];
        var q = getVariantStock(prod, col, sz);
        var key = prod.slug + '__' + col + '__' + sz;
        if (q > 0) {
          state.labelConfig.manualQtys[key] = q;
        } else {
          delete state.labelConfig.manualQtys[key];
        }
      }
    }
    state.labelConfig.source = 'manual';
    notify();
  }

  function clearManualLabels() {
    state.labelConfig.manualQtys = {};
    notify();
  }

  function getLabelItems() {
    var cfg = state.labelConfig;
    var expanded = [];

    if (cfg.source === 'purchase' && state.lastPurchase && Array.isArray(state.lastPurchase.items)) {
      var pItems = state.lastPurchase.items;
      for (var i = 0; i < pItems.length; i++) {
        var it = pItems[i];
        var prod = getProductBySlug(it.productSlug);
        var price = prod ? prod.priceCents : it.priceCents;
        var code = prod ? getVariantCode(prod, it.color, it.size) : it.code;
        for (var q = 0; q < it.qty; q++) {
          expanded.push({
            productSlug: it.productSlug,
            productName: prod ? prod.name : it.productName,
            color: it.color,
            size: it.size,
            priceCents: price,
            code: code
          });
        }
      }
      return expanded;
    }

    for (var pIdx = 0; pIdx < state.products.length; pIdx++) {
      var p = state.products[pIdx];
      for (var c = 0; c < p.colors.length; c++) {
        var col = p.colors[c];
        for (var s = 0; s < p.sizes.length; s++) {
          var sz = p.sizes[s];
          var key = p.slug + '__' + col + '__' + sz;
          var count = cfg.manualQtys[key] || 0;
          if (count > 0) {
            var vCode = getVariantCode(p, col, sz);
            for (var n = 0; n < count; n++) {
              expanded.push({
                productSlug: p.slug,
                productName: p.name,
                color: col,
                size: sz,
                priceCents: p.priceCents,
                code: vCode
              });
            }
          }
        }
      }
    }
    return expanded;
  }

  function getPairedPrinter() {
    if (!state.printer || !state.printer.pairedId) return null;
    for (var i = 0; i < state.printer.devices.length; i++) {
      if (state.printer.devices[i].id === state.printer.pairedId) {
        return state.printer.devices[i];
      }
    }
    return null;
  }

  function pairPrinter(deviceId) {
    if (!deviceId) {
      state.printer.pairedId = null;
      notify();
      return null;
    }
    for (var i = 0; i < state.printer.devices.length; i++) {
      var dev = state.printer.devices[i];
      if (dev.id === deviceId) {
        state.printer.pairedId = dev.id;
        state.receiptWidthMm = dev.widthMm;
        notify();
        return dev;
      }
    }
    return null;
  }

  /* Online / Offline toggle with pending sale sync simulation */
  function setOnline(nextOnline, onSyncedCallback) {
    if (Boolean(nextOnline) === state.isOnline) return;
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }

    state.isOnline = Boolean(nextOnline);
    if (!state.isOnline) {
      state.syncingCount = 0;
      notify();
      return;
    }

    /* Count pending sales in chronological order (oldest first) */
    var pending = [];
    for (var i = state.sales.length - 1; i >= 0; i--) {
      if (state.sales[i].syncStatus === 'pending') {
        pending.push(state.sales[i]);
      }
    }

    if (pending.length === 0) {
      state.syncingCount = 0;
      notify();
      return;
    }

    state.syncingCount = pending.length;
    notify();

    syncTimer = setTimeout(function () {
      syncTimer = null;
      var syncedNumbers = [];
      for (var j = 0; j < pending.length; j++) {
        var sale = pending[j];
        var defStr = padSaleNumber(state.nextSaleSeq);
        state.nextSaleSeq += 1;
        sale.id = defStr;
        sale.number = '#' + defStr;
        sale.isProvisional = false;
        sale.syncStatus = 'completed';
        syncedNumbers.push(sale.number);
        addSaleNotification(sale);
      }
      state.syncingCount = 0;
      notify();
      if (typeof onSyncedCallback === 'function') {
        onSyncedCallback(syncedNumbers);
      }
    }, 1500);
  }

  function setCashOpen(isOpen) {
    state.cashSession.isOpen = Boolean(isOpen);
    if (state.cashSession.isOpen && !state.cashSession.openedAt) {
      state.cashSession.openedAt = getCurrentTimeHHMM();
      state.cashSession.openedBy = getActiveOperator().name;
      state.cashSession.openingCents = 10000;
    }
    notify();
  }

  function setReceiptWidth(mm) {
    state.receiptWidthMm = mm === 58 ? 58 : 80;
    notify();
  }

  function getUnreadNotificationCount() {
    var count = 0;
    for (var i = 0; i < state.notifications.length; i++) {
      if (state.notifications[i].unread) count += 1;
    }
    return count;
  }

  function markNotificationRead(id) {
    for (var i = 0; i < state.notifications.length; i++) {
      if (state.notifications[i].id === id) {
        state.notifications[i].unread = false;
        notify();
        return;
      }
    }
  }

  function markAllNotificationsRead() {
    for (var i = 0; i < state.notifications.length; i++) {
      state.notifications[i].unread = false;
    }
    notify();
  }

  function triggerSimulatedNotification() {
    var simNum = padSaleNumber(state.nextSaleSeq);
    var amountFormatted = formatMoney(8990);
    var channelLabel = window.t('pos.channels.whatsapp');
    var pushText = window.t('demo.simulatedPushText', {
      num: simNum,
      amount: amountFormatted,
      seller: 'Jéssica',
      channel: channelLabel
    });

    state.notifications.unshift({
      id: 'n_sim_' + Date.now(),
      title: pushText,
      body: window.t('demo.simulatedPushBody'),
      time: getCurrentTimeHHMM(),
      unread: true,
      targetHash: '#/notificacoes'
    });
    notify();
    return pushText;
  }

  function resetData() {
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* Ignore */
    }
    var fresh = createSeedState();
    var keys = Object.keys(fresh);
    for (var i = 0; i < keys.length; i++) {
      state[keys[i]] = fresh[keys[i]];
    }
    notify();
  }

  window.LojumeStore = {
    getState: function () { return state; },
    subscribe: subscribe,
    formatMoney: formatMoney,
    formatDecimal: formatDecimal,
    parseMoneyInput: parseMoneyInput,
    normalizeText: normalizeText,
    extractDigits: extractDigits,
    formatPhoneMask: formatPhoneMask,
    getStoreInfo: getStoreInfo,
    updateStoreSettings: updateStoreSettings,
    updatePermissions: updatePermissions,
    getActiveOperator: getActiveOperator,
    setProfile: setProfile,
    getProductBySlug: getProductBySlug,
    getVariantStock: getVariantStock,
    getVariantCode: getVariantCode,
    findVariantByCode: findVariantByCode,
    getProductSummary: getProductSummary,
    searchProducts: searchProducts,
    getSizePresets: getSizePresets,
    createProduct: createProduct,
    calculateCart: calculateCart,
    getCartQtyForVariant: getCartQtyForVariant,
    addCartItem: addCartItem,
    setCartLineQty: setCartLineQty,
    removeCartLine: removeCartLine,
    clearCart: clearCart,
    setCartChannel: setCartChannel,
    setCartCustomer: setCartCustomer,
    setOrderDiscount: setOrderDiscount,
    setLineDiscount: setLineDiscount,
    getSaleItemUnitPaidCents: getSaleItemUnitPaidCents,
    startExchange: startExchange,
    cancelCartExchange: cancelCartExchange,
    canEmployeeCancelDirectly: canEmployeeCancelDirectly,
    cancelSale: cancelSale,
    getCustomerById: getCustomerById,
    findCustomerByPhone: findCustomerByPhone,
    createCustomer: createCustomer,
    saveCustomerDetails: saveCustomerDetails,
    searchCustomers: searchCustomers,
    getCustomerProfile: getCustomerProfile,
    getMockContacts: getMockContacts,
    completeSale: completeSale,
    getSaleById: getSaleById,
    getShiftMetrics: getShiftMetrics,
    getTodayMetrics: getTodayMetrics,
    openCashSession: openCashSession,
    addCashMovement: addCashMovement,
    closeCashSession: closeCashSession,
    getShiftById: getShiftById,
    getPurchaseDraft: getPurchaseDraft,
    setPurchaseHeader: setPurchaseHeader,
    addPurchaseLine: addPurchaseLine,
    removePurchaseLine: removePurchaseLine,
    setPurchaseVariantQty: setPurchaseVariantQty,
    setPurchaseColorCost: setPurchaseColorCost,
    applyPurchaseBulkCost: applyPurchaseBulkCost,
    calculatePurchaseDraft: calculatePurchaseDraft,
    completeTripPurchase: completeTripPurchase,
    getReplenishmentList: getReplenishmentList,
    prefillTripFromReplenishment: prefillTripFromReplenishment,
    setLabelSource: setLabelSource,
    setLabelPaperSize: setLabelPaperSize,
    toggleLabelField: toggleLabelField,
    setManualLabelQty: setManualLabelQty,
    fillManualLabelsFromStock: fillManualLabelsFromStock,
    clearManualLabels: clearManualLabels,
    getLabelItems: getLabelItems,
    getPairedPrinter: getPairedPrinter,
    pairPrinter: pairPrinter,
    setOnline: setOnline,
    setCashOpen: setCashOpen,
    setReceiptWidth: setReceiptWidth,
    getUnreadNotificationCount: getUnreadNotificationCount,
    markNotificationRead: markNotificationRead,
    markAllNotificationsRead: markAllNotificationsRead,
    triggerSimulatedNotification: triggerSimulatedNotification,
    resetData: resetData
  };
})();
