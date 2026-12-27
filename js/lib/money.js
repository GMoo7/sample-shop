/* ==========================================================================
   MONEY  -  turns a number into a price the visitor can read.

   Every price in the shop data is a plain number in the BASE currency
   (config/store.config.js -> currency.base). This file converts it to the
   currency the visitor picked and writes it out nicely.

   Shop.money
     format(amount, {code?, rate?, plain?, trim?})
           Shop.money.format(1234.5)                  -> '$1,234.50'
           Shop.money.format(1234.5, {code: 'PKR'})   -> 'Rs 343,191'   (in that currency)
           Shop.money.format(1234.5, {plain: true})   -> '1,234.50'     (no symbol)
           Shop.money.format(150, {trim: true})       -> '$150'         (no ".00"; 149.5 stays '$149.50')
           Shop.money.format(-12)                     -> '-$12.00'
           rate: use this exchange rate instead of today's one. For an old order, so it
           still shows what the customer saw:
           Shop.money.format(order.totals.total, {code: order.currency, rate: order.currencyRate})
           (when `code` is no longer in your currency list, both are ignored and the
           visitor's currency is used.)
     formatParts(amounts, total?, {code?, rate?, plain?, trim?})
           -> {rows: [text, ...], total: text, values: [number, ...], totalValue, exact}
           For a list of amounts that add up to a total (subtotal, -discount, delivery, tax ...).
           In a currency without decimals each amount is rounded, and rounded rows can
           be 1 off from the rounded total. This rounds the rows so that they add up
           to the total that is shown:
           const p = Shop.money.formatParts([t.subtotal, -t.discount, t.shipping, t.tax, t.fee, -t.giftCard], t.total);
           p.rows[0] is the subtotal as text, p.total the total. Give only rows that are
           part of the sum (leave tax out when it is already inside the prices). Without
           `total` the rows are added up. exact = false means the rows do not add up to
           the total at all, so each was simply rounded by itself.
     convert(amount)   the number in the active currency, rounded (no text)
     current()         {code, symbol, rate, decimals, position} of the active currency
     set(code)         switch currency (saved for the next visit); returns true/false
     list()            all currencies from the config

   In the config, `rate` = how many of that currency equal 1 of the base
   currency, `decimals` = digits after the point, `position` = 'before' or
   'after' (where the symbol goes).

   Safe to change: nothing here; edit currency in config/store.config.js.
   ========================================================================== */
(function () {
  'use strict';

  const Shop = window.Shop = window.Shop || {};
  const FALLBACK = { code: 'USD', symbol: '$', rate: 1, decimals: 2, position: 'before' };

  function cfg() { return (Shop.config && Shop.config.currency) || {}; }

  function tidy(c) {
    const rate = Number(c.rate);
    const decimals = Number(c.decimals);
    return {
      code: String(c.code),
      symbol: c.symbol == null ? String(c.code) + ' ' : String(c.symbol),
      rate: rate > 0 ? rate : 1,
      decimals: decimals >= 0 && decimals <= 6 ? Math.floor(decimals) : 2,
      position: c.position === 'after' ? 'after' : 'before'
    };
  }

  function list() {
    const items = (Array.isArray(cfg().list) ? cfg().list : []).filter((c) => c && c.code).map(tidy);
    return items.length ? items : [Object.assign({}, FALLBACK, cfg().base ? { code: String(cfg().base) } : {})];
  }

  function find(code) {
    if (!code) return null;
    const wanted = String(code).toUpperCase();
    const items = list();
    for (let i = 0; i < items.length; i++) if (items[i].code.toUpperCase() === wanted) return items[i];
    return null;
  }

  let active = null;      // remembered code

  function current() {
    if (!active) {
      let saved = null;
      try { saved = Shop.store ? Shop.store.get('currency', null) : null; } catch (e) { saved = null; }
      const multi = !(Shop.config.features && Shop.config.features.multiCurrency === false);   // switched off: a choice saved earlier no longer counts
      const picked = (multi && find(saved)) || find(cfg().default) || find(cfg().base) || list()[0];
      active = picked.code;
    }
    return Object.assign({}, find(active) || list()[0]);
  }

  function baseRate() {
    const base = find(cfg().base);
    return base ? base.rate : 1;
  }

  function round(n, decimals) {
    const f = Math.pow(10, decimals);
    const r = Math.round((Math.abs(n) + 1e-9) * f) / f;
    return n < 0 ? -r : r;
  }

  const num = (amount) => { const n = Number(amount); return isFinite(n) ? n : 0; };

  function toCurrency(amount, cur) {
    return round(num(amount) * (cur.rate / baseRate()), cur.decimals);
  }

  /* The currency to write an amount in: opts.code (or the active one), with
     opts.rate in place of its own rate when one is given. */
  function pick(o) {
    const wanted = o.code ? find(o.code) : null;
    const cur = wanted || current();
    const rate = Number(o.rate);
    if (rate > 0 && isFinite(rate) && (wanted || !o.code)) cur.rate = rate;
    return cur;
  }

  function convert(amount) {
    return toCurrency(amount, current());
  }

  const formatters = {};

  function groupDigits(n, decimals) {
    let lang;
    try { lang = Shop.i18n && Shop.i18n.lang ? Shop.i18n.lang() : undefined; } catch (e) { lang = undefined; }
    const key = (lang || '') + '|' + decimals;
    if (formatters[key] === undefined) {
      try {
        formatters[key] = new Intl.NumberFormat(lang, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
      } catch (e) {
        formatters[key] = null;                 // no Intl, or a language it does not know
      }
    }
    if (formatters[key]) {
      try { return formatters[key].format(n); } catch (e) { /* fall through */ }
    }
    const parts = n.toFixed(decimals).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  /* Writes a number that is already in currency `cur`. */
  function write(value, cur, o) {
    const negative = value < 0;
    const size = Math.abs(value);
    const whole = o.trim && Math.abs(size - Math.round(size)) < 1e-9;
    const digits = groupDigits(size, whole ? 0 : cur.decimals);
    if (o.plain) return (negative ? '-' : '') + digits;
    const text = cur.position === 'after' ? digits + cur.symbol : cur.symbol + digits;
    return (negative ? '-' : '') + text;
  }

  function format(amount, opts) {
    const o = opts || {};
    const cur = pick(o);
    return write(toCurrency(amount, cur), cur, o);
  }

  /* Rows that add up to a total, rounded so they still add up after rounding.
     Done in whole units of the smallest coin (cents, or whole rupees): every row
     is rounded down, then the rows that lost the most get one unit back until
     the sum matches the rounded total. */
  function formatParts(amounts, total, opts) {
    const o = opts || {};
    const cur = pick(o);
    const list = Array.isArray(amounts) ? amounts.map(num) : [];
    const unit = Math.pow(10, cur.decimals);
    const factor = (cur.rate / baseRate()) * unit;
    const snap = (x) => { const near = Math.round(x); return Math.abs(x - near) < 1e-6 ? near : x; };
    const sum = total == null || total === '' ? list.reduce((a, b) => a + b, 0) : num(total);
    const target = Math.round(toCurrency(sum, cur) * unit);

    const exact = list.map((n) => snap(n * factor));
    const units = exact.map(Math.floor);
    const left = target - units.reduce((a, b) => a + b, 0);
    const lost = exact.reduce((a, x, i) => a + (x - units[i]), 0);          // what rounding down took away
    const fits = left >= 0 && left <= list.length && Math.abs(left - lost) <= 0.5 + 1e-6;
    if (fits) {
      exact.map((x, i) => ({ i, rest: x - units[i] }))
        .sort((a, b) => b.rest - a.rest || a.i - b.i)
        .slice(0, left)
        .forEach((x) => { units[x.i] += 1; });
    }
    const values = fits ? units.map((u) => u / unit) : list.map((n) => toCurrency(n, cur));
    const totalValue = target / unit;
    return {
      rows: values.map((v) => write(v, cur, o)), total: write(totalValue, cur, o),
      values, totalValue, exact: fits
    };
  }

  function set(code) {
    const next = find(code);
    if (!next) return false;
    const changed = next.code !== current().code;
    active = next.code;
    try { if (Shop.store) Shop.store.set('currency', next.code); } catch (e) { /* not saved: still switch for this page */ }
    if (changed && typeof Shop.emit === 'function') Shop.emit('currency:change', Object.assign({}, next));
    return true;
  }

  Shop.money = { format, formatParts, convert, current, set, list };

  // Another tab switched currency: follow it.
  if (typeof Shop.on === 'function') {
    Shop.on('storage:currency', function (e) {
      if (!e || e.source !== 'remote') return;
      active = null;
      Shop.emit('currency:change', current());
    });
  }
})();
