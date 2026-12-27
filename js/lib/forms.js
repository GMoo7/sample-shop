/* ==========================================================================
   FORMS  -  checks what people type, shows friendly error messages under the
   field, and hands the page a tidy object with the form's values.

   Public API (Shop.forms):
     validate(form, { focus })     -> true / false. Shows messages; focuses the first problem
                                      (pass { focus: false } to skip that). Also works on any
                                      container, e.g. one step of the checkout.
     validateField(input)          -> true / false for one field
     serialize(form)               -> { name: value }  text is trimmed; one checkbox = true/false;
                                      several checkboxes with the same name = array of ticked values;
                                      radios = the chosen value ('' when none); multi-select = array
     fill(form, obj)               puts values back into the fields (by name)
     bind(form, onValid(data, form))   stops the normal submit, validates, then calls you.
                                      Blocks double submits; if onValid returns a Promise the
                                      submit button shows as busy until it finishes.
     setError(input, message)      show your own message (e.g. from the server); '' clears it
     clearErrors(form)             remove every message
     addRule(name, fn, message)    add your own rule: fn(value, arg, input, form) returns true,
                                      false, or a message
     luhn(number)                  -> true when a card number passes the checksum
     cardBrand(number)             -> 'visa' | 'mastercard' | 'amex' | 'discover' | 'diners' |
                                      'jcb' | 'unionpay' | 'maestro' | ''
     parseExpiry(text)             -> { month, year } or null   ("08/29", "8/2029", "0829")

   Rules go on the field:  data-rules="required|email|min:8|max:50|match:#password"
     required  email  url  phone  postal  number  integer  card  expiry  cvc
     min:N / max:N   (number of characters; for number fields the value itself)
     match:#other    (must equal another field, e.g. "repeat your password")
   Plain HTML attributes count too: required, type="email", type="url",
   type="number" with min/max, minlength, maxlength, pattern.
   Your own wording:  data-msg="..."  (any rule)  or  data-msg-required="..."  (one rule).

   Fields that are switched off (disabled) or hidden are skipped, except fields
   on a hidden tab: those are checked and their tab is opened if there is a problem.

   Safe to change: the wording in MESSAGES below (or translate it in data/i18n.js).
   ========================================================================== */
(function () {
  'use strict';

  const Shop = (window.Shop = window.Shop || {});
  let idCount = 0;

  function t(text, vars) {
    if (Shop.i18n && typeof Shop.i18n.t === 'function') return Shop.i18n.t(text, vars);
    return String(text).replace(/\{(\w+)\}/g, function (m, key) { return vars && vars[key] != null ? vars[key] : m; });
  }

  /* ---------- wording (English text is also the translation key) ---------- */

  const MESSAGES = {
    required: 'Please fill this in',
    requiredCheckbox: 'Please tick this box to continue',
    requiredChoice: 'Please choose an option',
    requiredFile: 'Please choose a file',
    email: 'Please enter a valid email, like name@example.com',
    url: 'Please enter a valid web address',
    phone: 'Please enter a valid phone number',
    postal: 'Please enter a valid postal code',
    number: 'Please enter a number',
    integer: 'Please enter a whole number',
    minLength: 'Please use at least {n} characters',
    maxLength: 'Please use {n} characters or fewer',
    minValue: 'Please enter {n} or more',
    maxValue: 'Please enter {n} or less',
    match: 'These two do not match',
    matchPassword: 'The passwords do not match',
    card: 'That card number does not look right. Please check it.',
    expiry: 'Please use MM/YY, for example {example}',
    expired: 'This card has expired',
    cvc: 'Please enter the 3 or 4 digit security code',
    pattern: 'Please use the format asked for'
  };

  /* ---------- card helpers ------------------------------------------------- */

  function digitsOf(value) { return String(value == null ? '' : value).replace(/\D/g, ''); }

  // Checksum used by every payment card. Spaces and dashes are allowed.
  function luhn(number) {
    const text = String(number == null ? '' : number);
    if (!/^[\d\s-]+$/.test(text)) return false;
    const digits = digitsOf(text);
    if (digits.length < 12 || digits.length > 19 || /^0+$/.test(digits)) return false;
    let sum = 0;
    let double = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let d = digits.charCodeAt(i) - 48;
      if (double) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
      double = !double;
    }
    return sum % 10 === 0;
  }

  const BRANDS = [
    ['amex', /^3[47]/],
    ['diners', /^3(?:0[0-5]|[689])/],
    ['jcb', /^35(?:2[89]|[3-8])/],
    ['visa', /^4/],
    ['mastercard', /^(?:5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/],
    ['discover', /^(?:6011|65|64[4-9])/],
    ['unionpay', /^62/],
    ['maestro', /^(?:50|5[6-9]|6)/]
  ];

  function cardBrand(number) {
    const digits = digitsOf(number);
    if (!digits) return '';
    const found = BRANDS.find(function (brand) { return brand[1].test(digits); });
    return found ? found[0] : '';
  }

  // "08/29", "8/2029", "08 / 29", "08-29" or "0829"  ->  { month: 8, year: 2029 }
  function parseExpiry(text) {
    const value = String(text == null ? '' : text).trim();
    const match = /^(\d{1,2})\s*[\/-]\s*(\d{2}|\d{4})$/.exec(value) || /^(\d{2})(\d{2})$/.exec(value);
    if (!match) return null;
    const month = parseInt(match[1], 10);
    let year = parseInt(match[2], 10);
    if (match[2].length === 2) year += 2000;
    if (month < 1 || month > 12) return null;
    return { month: month, year: year };
  }

  /* ---------- the rules ----------------------------------------------------
     Each returns true when the value is fine, false for the standard message,
     or a string to show a special message. Empty fields are only checked by
     "required" (and "match"). */

  function isNumberField(input, ruleList) {
    return input.type === 'number' || input.type === 'range' ||
      (ruleList || []).some(function (r) { return r.name === 'number' || r.name === 'integer'; });
  }

  function toNumber(value) { return Number(String(value).replace(',', '.')); }

  const RULES = {
    required: function (value, arg, input) {
      if (input.type === 'checkbox' || input.type === 'radio') return value === true || (Array.isArray(value) && value.length > 0) || (typeof value === 'string' && value !== '');
      if (Array.isArray(value)) return value.length > 0;
      if (input.type === 'file') return !!(input.files && input.files.length);
      return String(value == null ? '' : value).trim() !== '';
    },
    email: function (value) {
      return /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(String(value).trim());
    },
    url: function (value) {
      let text = String(value).trim();
      if (/\s/.test(text)) return false;
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = 'https://' + text;
      try {
        const parsed = new URL(text);
        return /^https?:$/.test(parsed.protocol) && (parsed.hostname === 'localhost' || /\.[a-z0-9-]{2,}$/i.test(parsed.hostname));
      } catch (err) { return false; }
    },
    phone: function (value) {
      const text = String(value).trim();
      const count = digitsOf(text).length;
      return /^\+?[\d\s().-]+$/.test(text) && count >= 7 && count <= 15;
    },
    postal: function (value) {
      return /^[A-Za-z0-9][A-Za-z0-9 -]{1,9}[A-Za-z0-9]$/.test(String(value).trim());
    },
    number: function (value, arg, input) {
      if (input.validity && input.validity.badInput) return false;
      const text = String(value).trim();
      return /^-?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text) && isFinite(toNumber(text));
    },
    integer: function (value) {
      return /^-?\d+$/.test(String(value).trim());
    },
    min: function (value, arg, input, form, ruleList) {
      const n = Number(arg);
      if (isNaN(n)) return true;
      if (isNumberField(input, ruleList)) return toNumber(value) >= n ? true : t(MESSAGES.minValue, { n: arg });
      return String(value).length >= n ? true : t(MESSAGES.minLength, { n: arg });
    },
    max: function (value, arg, input, form, ruleList) {
      const n = Number(arg);
      if (isNaN(n)) return true;
      if (isNumberField(input, ruleList)) return toNumber(value) <= n ? true : t(MESSAGES.maxValue, { n: arg });
      return String(value).length <= n ? true : t(MESSAGES.maxLength, { n: arg });
    },
    match: function (value, arg, input, form) {
      let other = null;
      try { other = (form && form.querySelector(arg)) || document.querySelector(arg); } catch (err) { other = null; }
      if (!other) return true;
      if (String(value) === String(other.value)) return true;
      return t(other.type === 'password' || input.type === 'password' ? MESSAGES.matchPassword : MESSAGES.match);
    },
    card: function (value) {
      const digits = digitsOf(value);
      return digits.length >= 13 && digits.length <= 19 && luhn(value);
    },
    expiry: function (value) {
      const now = new Date();
      const parsed = parseExpiry(value);
      const example = '08/' + String((now.getFullYear() + 3) % 100).padStart(2, '0');
      if (!parsed || parsed.year > now.getFullYear() + 25) return t(MESSAGES.expiry, { example: example });
      // A card is good until the end of the month printed on it.
      if (parsed.year < now.getFullYear() || (parsed.year === now.getFullYear() && parsed.month < now.getMonth() + 1)) return t(MESSAGES.expired);
      return true;
    },
    cvc: function (value) {
      return /^\d{3,4}$/.test(String(value).trim());
    },
    pattern: function (value, arg) {
      try { return new RegExp('^(?:' + arg + ')$').test(String(value)); } catch (err) { return true; }
    }
  };

  function addRule(name, fn, message) {
    if (!name || typeof fn !== 'function') return;
    RULES[name] = fn;
    if (message) MESSAGES[name] = message;
  }

  /* ---------- finding fields ------------------------------------------------ */

  const NOT_FIELDS = ['submit', 'button', 'reset', 'image'];

  function isField(el) {
    return !!el && el.nodeType === 1 && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && NOT_FIELDS.indexOf(el.type) < 0;
  }

  function fieldsOf(root) {
    if (!root) return [];
    if (isField(root)) return [root];
    return Array.from(root.querySelectorAll('input, select, textarea')).filter(isField);
  }

  function isCheck(el) { return el.type === 'checkbox' || el.type === 'radio'; }

  function formOf(el) { return el.form || (el.closest ? el.closest('form') : null); }

  // Checkboxes or radios that share a name act as one field.
  function groupOf(el) {
    if (!isCheck(el) || !el.name) return [el];
    const scope = formOf(el) || document;
    const list = Array.from(scope.querySelectorAll('input[type="' + el.type + '"]')).filter(function (other) {
      return other.name === el.name && !other.disabled && formOf(other) === formOf(el);
    });
    return list.length ? list : [el];
  }

  function isTabPanel(el) { return el.matches('.tabs__panel, [role="tabpanel"]'); }

  function isRendered(el) { return typeof el.getClientRects !== 'function' || el.getClientRects().length > 0; }

  // Skipped: disabled fields and fields the visitor cannot see (but not fields waiting on another tab).
  function isSkipped(el) {
    if (el.disabled || el.type === 'hidden') return true;
    let hiddenBox = el.closest('[hidden]');
    let onHiddenTab = false;
    while (hiddenBox) {
      if (!isTabPanel(hiddenBox)) return true;
      onHiddenTab = true;
      hiddenBox = hiddenBox.parentElement ? hiddenBox.parentElement.closest('[hidden]') : null;
    }
    if (onHiddenTab) return false;
    // A styled checkbox or radio may itself be invisible while its label is what people see.
    return !groupOf(el).some(function (member) {
      if (isRendered(member)) return true;
      const label = isCheck(member) ? member.closest('label') : null;
      return !!label && isRendered(label);
    });
  }

  function valueOf(el) {
    if (el.type === 'checkbox') {
      const members = groupOf(el);
      if (members.length > 1) return members.filter(function (m) { return m.checked; }).map(function (m) { return m.value; });
      return el.checked;
    }
    if (el.type === 'radio') {
      const chosen = groupOf(el).find(function (m) { return m.checked; });
      return chosen ? chosen.value : '';
    }
    if (el.tagName === 'SELECT' && el.multiple) {
      return Array.from(el.options).filter(function (o) { return o.selected; }).map(function (o) { return o.value; });
    }
    if (el.type === 'file') return el.files ? Array.from(el.files) : [];
    if (el.type === 'password') return el.value;                 // spaces can be part of a password
    return String(el.value == null ? '' : el.value).trim();
  }

  function isEmpty(value) {
    return value === '' || value === false || value == null || (Array.isArray(value) && value.length === 0);
  }

  /* ---------- which rules apply to a field ----------------------------------- */

  function rulesOf(el) {
    const list = [];
    const has = function (name) { return list.some(function (r) { return r.name === name; }); };
    const add = function (name, arg, first) {
      if (has(name)) return;
      if (first) list.unshift({ name: name, arg: arg == null ? '' : String(arg) });
      else list.push({ name: name, arg: arg == null ? '' : String(arg) });
    };
    groupOf(el).forEach(function (member) {
      String(member.getAttribute('data-rules') || '').split('|').forEach(function (part) {
        const text = part.trim();
        if (!text) return;
        const colon = text.indexOf(':');
        if (colon < 0) add(text, '');
        else add(text.slice(0, colon).trim(), text.slice(colon + 1).trim());
      });
      // Plain HTML attributes count as rules too.
      if (member.required) add('required', '', true);
    });
    const attr = function (name) { const v = el.getAttribute(name); return v == null || v === '' ? null : v; };
    if (el.type === 'email') add('email');
    if (el.type === 'url') add('url');
    if (el.type === 'number') {
      add('number');
      if (attr('min') != null) add('min', attr('min'));
      if (attr('max') != null) add('max', attr('max'));
    }
    if (!isCheck(el) && el.tagName !== 'SELECT' && el.type !== 'number') {
      if (attr('minlength') != null) add('min', attr('minlength'));
      if (attr('maxlength') != null) add('max', attr('maxlength'));
      if (attr('pattern') != null) add('pattern', attr('pattern'));
    }
    // "required" always runs first.
    const at = list.findIndex(function (r) { return r.name === 'required'; });
    if (at > 0) list.unshift(list.splice(at, 1)[0]);
    return list;
  }

  function defaultMessage(rule, el) {
    if (rule.name === 'required') {
      if (el.type === 'checkbox') return t(groupOf(el).length > 1 ? MESSAGES.requiredChoice : MESSAGES.requiredCheckbox);
      if (el.type === 'radio' || el.tagName === 'SELECT') return t(MESSAGES.requiredChoice);
      if (el.type === 'file') return t(MESSAGES.requiredFile);
      return t(MESSAGES.required);
    }
    if (rule.name === 'pattern' && el.getAttribute('title')) return el.getAttribute('title');
    return t(MESSAGES[rule.name] || 'Please check this field', { n: rule.arg });
  }

  function messageFor(el, rule, result) {
    const members = groupOf(el);
    const pick = function (name) {
      const holder = members.find(function (m) { return m.getAttribute(name); });
      return holder ? holder.getAttribute(name) : '';
    };
    const custom = pick('data-msg-' + rule.name) || pick('data-msg');
    if (custom) return t(custom);
    return typeof result === 'string' && result ? result : defaultMessage(rule, el);
  }

  /* ---------- showing and clearing messages ---------------------------------- */

  const errorBoxes = new WeakMap();      // field -> its message element

  function tokens(el, name) { return String(el.getAttribute(name) || '').split(/\s+/).filter(Boolean); }

  function addToken(el, name, token) {
    const list = tokens(el, name);
    if (list.indexOf(token) < 0) list.push(token);
    el.setAttribute(name, list.join(' '));
  }

  function removeToken(el, name, token) {
    const list = tokens(el, name).filter(function (x) { return x !== token; });
    if (list.length) el.setAttribute(name, list.join(' '));
    else el.removeAttribute(name);
  }

  function fieldBox(el) { return el.closest('.form-field'); }

  function errorBoxFor(el, members, create) {
    let box = errorBoxes.get(members[0]);
    if (box && box.isConnected) return box;
    box = null;

    // 1. A place the page chose:  data-error="#some-id"
    const wanted = members.map(function (m) { return m.getAttribute('data-error'); }).find(Boolean);
    if (wanted) { try { box = document.querySelector(wanted); } catch (err) { box = null; } }
    // 2. A .form-error already written inside the same .form-field
    const field = fieldBox(el);
    if (!box && field) box = field.querySelector('.form-error:not([data-forms-error])');
    // 3. Make one
    if (!box && create) {
      box = document.createElement('p');
      box.className = 'form-error';
      box.setAttribute('data-forms-error', '');
      const last = members[members.length - 1];
      if (members.length > 1) {
        const home = field || last.closest('fieldset, .fieldset');
        if (home) home.appendChild(box);
        else (last.closest('label') || last).insertAdjacentElement('afterend', box);
      } else {
        const anchor = last.closest('.input-group') || (isCheck(last) ? last.closest('label') : null) || last;
        anchor.insertAdjacentElement('afterend', box);
      }
    }
    if (box) {
      if (!box.id) box.id = 'form-error-' + (++idCount);
      members.forEach(function (m) { errorBoxes.set(m, box); });
    }
    return box;
  }

  function showError(el, message) {
    const members = groupOf(el);
    const box = errorBoxFor(el, members, true);
    box.textContent = message;
    box.hidden = false;
    members.forEach(function (m) {
      m.classList.add('is-invalid');
      m.setAttribute('aria-invalid', 'true');
      addToken(m, 'aria-describedby', box.id);
    });
    const field = fieldBox(el);
    if (field) field.classList.add('is-invalid');
    watch(formOf(el) || el);
  }

  function clearError(el) {
    const members = groupOf(el);
    const box = errorBoxFor(el, members, false);
    members.forEach(function (m) {
      m.classList.remove('is-invalid');
      m.removeAttribute('aria-invalid');
      if (box) removeToken(m, 'aria-describedby', box.id);
      errorBoxes.delete(m);
    });
    if (box) {
      if (box.hasAttribute('data-forms-error')) box.remove();
      else { box.textContent = ''; box.hidden = true; }
    }
    const field = fieldBox(el);
    if (field && !field.querySelector('[aria-invalid="true"]')) field.classList.remove('is-invalid');
  }

  function setError(input, message) {
    if (!input || input.nodeType !== 1) return;
    if (message) showError(input, String(message));
    else clearError(input);
  }

  function clearErrors(root) {
    fieldsOf(root).forEach(clearError);
  }

  /* ---------- checking ------------------------------------------------------- */

  function validateField(el) {
    if (!isField(el)) return true;
    if (isSkipped(el)) { clearError(el); return true; }
    const ruleList = rulesOf(el);
    const value = valueOf(el);
    // A number box holding letters reports an empty value, but it is not really empty.
    const empty = isEmpty(value) && !(el.validity && el.validity.badInput);
    const form = formOf(el);
    for (let i = 0; i < ruleList.length; i++) {
      const rule = ruleList[i];
      const fn = RULES[rule.name];
      if (!fn) continue;                                         // unknown rule name: ignore it
      if (empty && rule.name !== 'required' && rule.name !== 'match') continue;
      const result = fn(value, rule.arg, el, form, ruleList);
      if (result !== true) {
        showError(el, messageFor(el, rule, result));
        return false;
      }
    }
    clearError(el);
    return true;
  }

  // If the field sits on a tab that is not showing, open that tab first.
  function bringIntoView(el) {
    let panel = el.closest('[hidden]');
    while (panel) {
      if (isTabPanel(panel)) {
        const tab = document.getElementById(panel.getAttribute('aria-labelledby') || '');
        if (tab && typeof tab.click === 'function') tab.click();
      }
      panel = panel.parentElement ? panel.parentElement.closest('[hidden]') : null;
    }
  }

  function focusField(el) {
    if (!el) return;
    bringIntoView(el);
    const target = isRendered(el) ? el : (groupOf(el).find(isRendered) || el);
    try { target.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    if (typeof target.scrollIntoView === 'function') {
      let calm = false;
      try { calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (err) { calm = false; }
      const box = fieldBox(target) || target;
      box.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    }
  }

  function validate(root, opts) {
    opts = opts || {};
    if (!root) return true;
    const seen = new Set();
    let firstBad = null;
    fieldsOf(root).forEach(function (el) {
      const key = isCheck(el) && el.name ? groupOf(el)[0] : el;   // a group is checked once
      if (seen.has(key)) return;
      seen.add(key);
      if (!validateField(el) && !firstBad) firstBad = el;
    });
    watch(root.nodeType === 1 && root.tagName === 'FORM' ? root : (root.closest && root.closest('form')) || root);
    if (firstBad && opts.focus !== false) focusField(firstBad);
    return !firstBad;
  }

  // After a field has shown a message, re-check it while the visitor fixes it.
  const watched = new WeakSet();

  function watch(root) {
    if (!root || !root.addEventListener || watched.has(root)) return;
    watched.add(root);
    const recheck = function (e) {
      const el = e.target;
      if (!isField(el)) return;
      if (el.getAttribute('aria-invalid') === 'true') validateField(el);
      // "Repeat password" style fields depend on another field: re-check those too.
      if (e.type !== 'focusout' && root.querySelectorAll) {
        Array.from(root.querySelectorAll('[aria-invalid="true"][data-rules*="match:"]')).forEach(function (other) {
          if (other !== el) validateField(other);
        });
      }
    };
    root.addEventListener('input', recheck);
    root.addEventListener('change', recheck);
    root.addEventListener('focusout', recheck);
  }

  /* ---------- reading and filling a form ------------------------------------- */

  function cleanName(name) { return String(name).replace(/\[\]$/, ''); }

  function serialize(root) {
    const data = {};
    if (!root) return data;
    const all = Array.from(root.querySelectorAll('input, select, textarea')).filter(function (el) {
      return el.name && !el.disabled && NOT_FIELDS.indexOf(el.type) < 0;
    });
    const count = {};
    all.forEach(function (el) {
      const key = el.type + '|' + el.name;
      count[key] = (count[key] || 0) + 1;
    });

    all.forEach(function (el) {
      const name = cleanName(el.name);
      const many = count[el.type + '|' + el.name] > 1 || /\[\]$/.test(el.name);
      if (el.type === 'radio') {
        if (!(name in data)) data[name] = '';
        if (el.checked) data[name] = el.value;
      } else if (el.type === 'checkbox') {
        if (many) {
          if (!Array.isArray(data[name])) data[name] = [];
          if (el.checked) data[name].push(el.value);
        } else {
          data[name] = el.checked;
        }
      } else {
        const value = valueOf(el);
        if (many && !(el.tagName === 'SELECT' && el.multiple)) {
          if (!Array.isArray(data[name])) data[name] = [];
          data[name].push(value);
        } else {
          data[name] = value;
        }
      }
    });
    return data;
  }

  function fill(root, values) {
    if (!root || !values) return;
    const all = Array.from(root.querySelectorAll('input, select, textarea')).filter(function (el) {
      return el.name && NOT_FIELDS.indexOf(el.type) < 0 && el.type !== 'file';
    });
    const seen = {};
    all.forEach(function (el) {
      const name = cleanName(el.name);
      if (!Object.prototype.hasOwnProperty.call(values, name)) return;
      const value = values[name];
      const list = Array.isArray(value) ? value.map(String) : null;
      if (el.type === 'checkbox') {
        if (list) el.checked = list.indexOf(el.value) >= 0;
        else if (typeof value === 'boolean' || value == null) el.checked = !!value;
        else el.checked = String(value) === el.value || value === 1 || value === 'true';
      } else if (el.type === 'radio') {
        el.checked = value != null && String(value) === el.value;
      } else if (el.tagName === 'SELECT' && el.multiple) {
        const wanted = list || (value == null ? [] : [String(value)]);
        Array.from(el.options).forEach(function (o) { o.selected = wanted.indexOf(o.value) >= 0; });
      } else if (list) {
        seen[name] = (seen[name] || 0) + 1;                       // several text fields with one name
        el.value = list[seen[name] - 1] == null ? '' : list[seen[name] - 1];
      } else {
        el.value = value == null ? '' : String(value);
      }
    });
  }

  /* ---------- bind: the usual "check, then do something" form ----------------- */

  const bindings = new WeakMap();

  function setBusy(button, on) {
    if (!button) return;
    if (Shop.ui && typeof Shop.ui.loading === 'function') Shop.ui.loading(button, on);
    else button.disabled = on;
  }

  function bind(form, onValid) {
    if (!form || !form.addEventListener) return function () {};
    if (bindings.has(form)) bindings.get(form)();                 // bound before: replace the old handler
    form.setAttribute('novalidate', '');                          // we show our own messages, not the browser's
    let busy = false;

    function onSubmit(e) {
      e.preventDefault();
      if (busy) return;                                           // double click / double Enter
      if (!validate(form)) return;
      const data = serialize(form);
      const button = (e.submitter && e.submitter.nodeType === 1 ? e.submitter : null) ||
        form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
      busy = true;
      let result;
      try {
        result = typeof onValid === 'function' ? onValid(data, form) : undefined;
      } catch (err) {
        busy = false;
        throw err;
      }
      if (result && typeof result.then === 'function') {
        setBusy(button, true);
        const release = function () { busy = false; setBusy(button, false); };
        result.then(release, function (err) {
          release();
          console.error('[shop] form handler failed', err);
        });
      } else {
        setTimeout(function () { busy = false; }, 600);
      }
    }

    form.addEventListener('submit', onSubmit);
    watch(form);
    const unbind = function () {
      form.removeEventListener('submit', onSubmit);
      bindings.delete(form);
    };
    bindings.set(form, unbind);
    return unbind;
  }

  Shop.forms = {
    validate: validate,
    validateField: validateField,
    serialize: serialize,
    fill: fill,
    bind: bind,
    setError: setError,
    clearErrors: clearErrors,
    addRule: addRule,
    luhn: luhn,
    cardBrand: cardBrand,
    parseExpiry: parseExpiry,
    messages: MESSAGES
  };
})();
