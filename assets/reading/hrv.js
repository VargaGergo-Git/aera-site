(function (root) {
  'use strict';

  // The range formula from VitalsVerdictEngine, applied to daily SDNN: median of the prior 14 calendar
  // days with readings, at least 7 of them; spread = max(1.4826 x MAD, 10% of the median, 2 ms);
  // within 1 spread Usual, 1 to 2 Below/Above your usual, beyond 2 Notably low/high.
  var WINDOW_DAYS = 14, MIN_DAYS = 7, MAD_SCALE = 1.4826, REL_FLOOR = 0.10, ABS_FLOOR = 2;
  var DAY = 86400000;

  function median(xs) {
    var s = xs.slice().sort(function (a, b) { return a - b; }), n = s.length;
    if (!n) return null;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  }
  // A day's value: the app takes sorted[count / 2], the upper middle.
  function dayValue(xs) {
    var s = xs.slice().sort(function (a, b) { return a - b; });
    return s[Math.floor(s.length / 2)];
  }
  function band(z) {
    var a = Math.abs(z);
    if (a <= 1) return 'steady';
    if (a <= 2) return z < 0 ? 'belowUsual' : 'aboveUsual';
    return z < 0 ? 'notablyLow' : 'notablyHigh';
  }
  // days: [{t: dayIndex (integer), v: ms}] sorted by t. Reads day `t` against the 14 days before it.
  function usualFor(days, t) {
    var hist = days.filter(function (d) { return d.t >= t - WINDOW_DAYS && d.t < t; });
    if (hist.length < MIN_DAYS) return { learning: true, n: hist.length };
    var vals = hist.map(function (d) { return d.v; });
    var mid = median(vals);
    var mad = median(vals.map(function (v) { return Math.abs(v - mid); }));
    var floor = Math.max(ABS_FLOOR, REL_FLOOR * mid);
    var spread = Math.max(mad * MAD_SCALE, floor);
    return { learning: false, n: hist.length, from: hist[0].t, to: hist[hist.length - 1].t,
             mid: mid, mad: mad, raw: mad * MAD_SCALE, floor: floor, spread: spread,
             lo: mid - spread, hi: mid + spread };
  }
  function read(days) {
    if (!days.length) return null;
    var last = days[days.length - 1];
    var u = usualFor(days, last.t);
    var out = { last: last, usual: u };
    if (u.learning) return out;
    out.z = (last.v - u.mid) / u.spread;
    out.band = band(out.z);
    // The last 7 calendar days, each read against its own prior 14.
    var k = 0, n = 0;
    days.forEach(function (d) {
      if (d.t <= last.t - 7) return;
      var w = usualFor(days, d.t);
      if (w.learning) return;
      n++;
      if ((d.v - w.mid) / w.spread < -1) k++;
    });
    out.week = { k: k, n: n };
    return out;
  }
  // Readings {day: 'YYYY-MM-DD', v} -> one value per day.
  function toDays(byDay) {
    return Object.keys(byDay).sort().map(function (k) {
      return { key: k, t: Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / DAY), v: dayValue(byDay[k]) };
    });
  }
  // Typed text: "2026-11-20 52" lines, or plain numbers (dot decimals) one per day.
  function parseTyped(text) {
    var lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var dated = lines.length > 0 && lines.every(function (l) { return /\d{4}-\d{2}-\d{2}/.test(l); });
    if (dated) {
      var byDay = {};
      lines.forEach(function (l) {
        var m = l.match(/(\d{4}-\d{2}-\d{2})/), rest = l.replace(m[1], ' ');
        var nums = rest.match(/\d+(?:[.,]\d+)?/g);
        if (!nums) return;
        var v = Number(nums[nums.length - 1].replace(',', '.'));
        if (v >= 1 && v <= 500) (byDay[m[1]] = byDay[m[1]] || []).push(v);
      });
      return { dated: true, days: toDays(byDay) };
    }
    // One value per line (a comma there is a decimal comma); on one line, split on spaces or
    // semicolons, or on commas when nothing else separates the values.
    var toks = lines.length > 1 ? lines.map(function (l) { var m = l.match(/\d+(?:[.,]\d+)?/g); return m ? m[m.length - 1] : ''; })
      : (/[\s;]/.test(lines[0] || '') ? lines[0].split(/[\s;]+/) : (lines[0] || '').split(','));
    var vals = toks.map(function (x) { return Number(String(x).replace(',', '.')); }).filter(function (v) { return v >= 1 && v <= 500; });
    return { dated: false, days: vals.map(function (v, i) { return { t: i, v: v }; }) };
  }

  // ---- Apple Health export: streamed, never held whole. ----
  var TYPE = 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN';
  function makeScanner() {
    var buf = '', bySource = {};
    function attr(tag, name) {
      var i = tag.indexOf(' ' + name + '="');
      if (i < 0) return null;
      i += name.length + 3;
      return tag.slice(i, tag.indexOf('"', i));
    }
    function push(text) {
      buf += text;
      var pos = 0, lastEnd = 0;
      for (;;) {
        var i = buf.indexOf(TYPE, pos);
        if (i < 0) break;
        var start = buf.lastIndexOf('<', i), end = buf.indexOf('>', i);
        if (end < 0) break;
        pos = lastEnd = end + 1;
        var tag = buf.slice(start, end);
        if (tag.slice(0, 7) !== '<Record') continue;
        var v = Number(attr(tag, 'value')), d = attr(tag, 'startDate');
        if (!(v >= 1 && v <= 500) || !d || !/^\d{4}-\d{2}-\d{2}/.test(d)) continue;
        var src = (attr(tag, 'sourceName') || '?').replace(/&amp;/g, '&').replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16)); });
        var s = bySource[src] || (bySource[src] = { n: 0, byDay: {} });
        s.n++;
        (s.byDay[d.slice(0, 10)] = s.byDay[d.slice(0, 10)] || []).push(v);
      }
      var cut = buf.lastIndexOf('<');
      if (cut < lastEnd) cut = lastEnd;
      buf = buf.slice(cut);
    }
    return { push: push, sources: function () { return bySource; } };
  }

  root.AeraHrv = { median: median, dayValue: dayValue, band: band, usualFor: usualFor, read: read,
                   toDays: toDays, parseTyped: parseTyped, makeScanner: makeScanner };
  if (typeof document === 'undefined') return;

  var T = JSON.parse(document.getElementById('hrv-strings').textContent);
  var $ = function (id) { return document.getElementById(id); };
  function fill(tpl, map) { return tpl.replace(/\{(\w+)\}/g, function (_, k) { return map[k]; }); }
  var n0 = new Intl.NumberFormat(T.locale, { maximumFractionDigits: 0 });
  var n1 = new Intl.NumberFormat(T.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var dfmt = new Intl.DateTimeFormat(T.locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  var dfmtY = new Intl.DateTimeFormat(T.locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  var dated = true, thisYear = new Date().getUTCFullYear();
  function dayName(t) {
    if (!dated) return fill(T.dayN, { n: t + 1 });
    var dt = new Date(t * DAY);
    return (dt.getUTCFullYear() === thisYear ? dfmt : dfmtY).format(dt);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function chart(days, r) {
    var svg = $('r-chart'), W = Math.max(280, Math.round(svg.getBoundingClientRect().width) || 640),
        H = W < 480 ? 190 : 220, L = 30, R = 6, Tp = 22, B = 26;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    lastChart = [days, r];
    var last = r.last.t, first = last - 27;
    var shown = days.filter(function (d) { return d.t >= first; });
    if (days[0].t > first) first = Math.min(days[0].t, last - 6);
    var u = r.usual, vals = shown.map(function (d) { return d.v; }).concat(u.learning ? [] : [u.lo, u.hi]);
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = Math.max(3, (hi - lo) * 0.12);
    lo = Math.max(0, Math.floor((lo - pad) / 5) * 5); hi = Math.ceil((hi + pad) / 5) * 5;
    var x = function (t) { return L + (W - L - R) * (last === first ? 0.5 : (t - first) / (last - first)); };
    var y = function (v) { return Tp + (H - Tp - B) * (1 - (v - lo) / (hi - lo)); };
    var s = '<title id="r-chart-t">' + esc(T.key) + '</title>';
    if (!u.learning) {
      s += '<rect class="band" x="' + L + '" y="' + y(u.hi).toFixed(1) + '" width="' + (W - L - R) + '" height="' + (y(u.lo) - y(u.hi)).toFixed(1) + '" rx="6"/>';
      s += '<line class="mid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(u.mid).toFixed(1) + '" y2="' + y(u.mid).toFixed(1) + '"/>';
      s += '<text class="tb" x="' + (W - R - 4) + '" y="' + (y(u.hi) - 5).toFixed(1) + '" text-anchor="end">' + n0.format(u.lo) + '–' + n0.format(u.hi) + ' ms</text>';
    }
    [lo, (lo + hi) / 2, hi].forEach(function (v) {
      s += '<text class="t" x="0" y="' + (y(v) + 4).toFixed(1) + '">' + n0.format(v) + '</text>';
    });
    shown.forEach(function (d) {
      var isLast = d.t === last;
      s += '<circle class="' + (isLast ? 'last' : 'd') + '" cx="' + x(d.t).toFixed(1) + '" cy="' + y(d.v).toFixed(1) + '" r="' + (isLast ? 6.5 : 4.5) + '"/>';
    });
    s += '<text class="t" x="' + L + '" y="' + (H - 6) + '">' + esc(dayName(first)) + '</text>';
    s += '<text class="t" x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end">' + esc(dayName(last)) + '</text>';
    svg.innerHTML = s;
    svg.setAttribute('aria-label', T.key);
  }

  var lastChart = null;
  window.addEventListener('resize', function () { if (lastChart && !$('result').hidden) chart(lastChart[0], lastChart[1]); });

  function show(days, totalReadings) {
    var res = $('result');
    if (days.length < 2) { res.hidden = true; return false; }
    var r = read(days), u = r.usual;
    res.hidden = false;
    if (u.learning) {
      $('r-head').textContent = '';
      $('r-range').textContent = fill(T.learning, { n: Math.min(u.n, 7) });
      $('r-sub').textContent = T.learningSub;
      $('r-verdict').innerHTML = ''; $('r-week').textContent = ''; $('r-ledger').innerHTML = '';
      $('r-key').textContent = T.key;
      chart(days, r);
      return true;
    }
    var m = { lo: n0.format(u.lo), hi: n0.format(u.hi), mid: n0.format(u.mid), n: u.n,
              from: dayName(u.from), to: dayName(u.to), day: dayName(r.last.t), v: n0.format(r.last.v) };
    $('r-head').textContent = T.head;
    $('r-range').textContent = fill(T.range, m);
    $('r-sub').textContent = fill(T.sub, m);
    $('r-verdict').innerHTML = fill(T.verdict[r.band], { day: esc(m.day), v: m.v });
    $('r-week').textContent = r.week.n >= 3 ? fill(T.week, r.week) : '';
    $('r-key').textContent = T.key;
    chart(days, r);
    var L = [];
    if (totalReadings) L.push(fill(T.l1, { r: n0.format(totalReadings), d: n0.format(days.length) }));
    L.push(fill(T.l2, m));
    L.push(fill(T.l3, { mad: n1.format(u.mad), s1: n1.format(u.raw), floor: n1.format(u.floor), s: n1.format(u.spread) }));
    L.push(fill(T.l4, { mid: n0.format(u.mid), s: n1.format(u.spread), lo: m.lo, hi: m.hi }));
    L.push(fill(T.l5, { day: esc(m.day), v: m.v, z: n1.format(Math.abs(r.z)), dir: r.z < 0 ? T.under : T.over }));
    $('r-ledger').innerHTML = L.map(function (x) { return '<li>' + x + '</li>'; }).join('');
    return true;
  }

  // ---- modes ----
  function mode() { return $('mode-type').checked ? 'type' : 'file'; }
  function onMode() {
    $('pane-file').hidden = mode() !== 'file';
    $('pane-type').hidden = mode() !== 'type';
    $('result').hidden = true;
    if (mode() === 'file' && fileSources) renderSource();
  }
  $('mode-file').addEventListener('change', onMode);
  $('mode-type').addEventListener('change', onMode);

  function runTyped() {
    var p = parseTyped($('typed').value);
    dated = p.dated;
    if (p.days.length < 2) { $('type-status').textContent = T.typedBad; $('result').hidden = true; return; }
    $('type-status').textContent = fill(T.typedFound, { d: p.days.length });
    show(p.days, 0);
    if ($('typed').value === T.example) $('r-head').textContent = $('example').dataset.sample;
  }
  $('go').addEventListener('click', runTyped);
  $('typed').addEventListener('input', function () {
    $('example').hidden = !!this.value.trim() && this.value !== T.example;
    $('type-status').textContent = '';
    $('result').hidden = true;
  });
  $('example').addEventListener('click', function () {
    $('mode-type').checked = true;
    onMode();
    $('typed').value = T.example;
    runTyped();
    $('result').focus({ preventScroll: true });
    $('result').scrollIntoView({ block: 'start' });
  });

  // ---- file ----
  var fileSources = null, currentImport = 0;
  function renderSource() {
    if (mode() !== 'file' || !fileSources) return;
    var name = $('src').value, s = fileSources[name];
    if (!s) return;
    dated = true;
    var days = toDays(s.byDay);
    show(days, s.n);
  }
  $('src').addEventListener('change', renderSource);

  function u32(dv, o) { return dv.getUint32(o, true); }
  function u64(dv, o) { return dv.getUint32(o, true) + dv.getUint32(o + 4, true) * 4294967296; }
  function bytes(file, a, b) { return file.slice(a, b).arrayBuffer().then(function (ab) { return new DataView(ab); }); }

  // Find export.xml in the zip's central directory; return {offset, size, method}.
  function findInZip(file) {
    var tailLen = Math.min(file.size, 65557 + 20);
    return bytes(file, file.size - tailLen, file.size).then(function (dv) {
      var e = -1;
      for (var i = dv.byteLength - 22; i >= 0; i--) if (u32(dv, i) === 0x06054b50) { e = i; break; }
      if (e < 0) throw new Error('bad');
      var cdSize = u32(dv, e + 12), cdOff = u32(dv, e + 16);
      var z64 = e - 20 >= 0 && u32(dv, e - 20) === 0x07064b50 ? u64(dv, e - 12) : -1;
      var next = z64 >= 0 && (cdOff === 0xFFFFFFFF || cdSize === 0xFFFFFFFF)
        ? bytes(file, z64, z64 + 56).then(function (z) { return { size: u64(z, 40), off: u64(z, 48) }; })
        : Promise.resolve({ size: cdSize, off: cdOff });
      return next;
    }).then(function (cd) {
      return bytes(file, cd.off, cd.off + cd.size);
    }).then(function (dv) {
      var p = 0, dec = new TextDecoder();
      while (p + 46 <= dv.byteLength && u32(dv, p) === 0x02014b50) {
        var method = dv.getUint16(p + 10, true), comp = u32(dv, p + 20), unc = u32(dv, p + 24);
        var nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
        var loc = u32(dv, p + 42);
        var name = dec.decode(new Uint8Array(dv.buffer, dv.byteOffset + p + 46, nl));
        if (/(^|\/)export\.xml$/.test(name)) {
          var x = p + 46 + nl, xe = x + xl;
          while (x + 4 <= xe) {
            var id = dv.getUint16(x, true), sz = dv.getUint16(x + 2, true), q = x + 4;
            if (id === 1) {
              if (unc === 0xFFFFFFFF) { unc = u64(dv, q); q += 8; }
              if (comp === 0xFFFFFFFF) { comp = u64(dv, q); q += 8; }
              if (loc === 0xFFFFFFFF) { loc = u64(dv, q); q += 8; }
            }
            x += 4 + sz;
          }
          return { loc: loc, comp: comp, unc: unc, method: method };
        }
        p += 46 + nl + xl + cl;
      }
      throw new Error('noXml');
    }).then(function (ent) {
      return bytes(file, ent.loc, ent.loc + 30).then(function (h) {
        if (u32(h, 0) !== 0x04034b50) throw new Error('bad');
        var start = ent.loc + 30 + h.getUint16(26, true) + h.getUint16(28, true);
        return { start: start, comp: ent.comp, unc: ent.unc, method: ent.method };
      });
    });
  }

  function status(t) { $('status').textContent = t; }

  function scan(stream, tpl, id) {
    var sc = makeScanner(), reader = stream.pipeThrough(new TextDecoderStream()).getReader(), seen = 0, tick = 0;
    function step() {
      return reader.read().then(function (r) {
        if (id !== currentImport) return reader.cancel();
        if (r.done) return sc.sources();
        seen += r.value.length; sc.push(r.value);
        if (++tick % 40 === 0) status(fill(tpl, { mb: n0.format(seen / 1048576) }));
        return step();
      });
    }
    return step();
  }

  function load(file) {
    if (!file) return;
    var id = ++currentImport;
    $('result').hidden = true; $('src-box').hidden = true; fileSources = null;
    var isZip = /\.zip$/i.test(file.name) || file.type === 'application/zip';
    var p;
    if (isZip) {
      if (typeof DecompressionStream === 'undefined' || typeof TextDecoderStream === 'undefined') { status(T.noZip); return; }
      status(fill(T.readingZip, { mb: 0 }));
      p = findInZip(file).then(function (e) {
        var s = file.slice(e.start, e.start + e.comp).stream();
        if (e.method === 8) {
          try { s = s.pipeThrough(new DecompressionStream('deflate-raw')); } catch (x) { throw new Error('noZip'); }
        } else if (e.method !== 0) throw new Error('noZip');
        return scan(s, T.readingZip, id);
      });
    } else {
      if (typeof TextDecoderStream === 'undefined') { status(T.bad); return; }
      status(fill(T.reading, { mb: 0 }));
      p = scan(file.stream(), T.reading, id);
    }
    p.then(function (src) {
      if (id !== currentImport) return;
      var names = Object.keys(src).sort(function (a, b) { return src[b].n - src[a].n; });
      if (!names.length) { status(T.none); return; }
      fileSources = src;
      $('src').innerHTML = names.map(function (n) {
        return '<option value="' + esc(n) + '">' + esc(fill(T.sources, { name: n, n: n0.format(src[n].n) })) + '</option>';
      }).join('');
      $('src-box').hidden = names.length < 2;
      var top = src[names[0]];
      status(fill(T.found, { r: n0.format(top.n), d: n0.format(Object.keys(top.byDay).length) }));
      renderSource();
    }).catch(function (e) {
      if (id === currentImport) status(T[e && e.message] || T.bad);
    });
  }
  $('file').addEventListener('change', function () { load(this.files && this.files[0]); });
  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { e.preventDefault(); load(e.dataTransfer && e.dataTransfer.files[0]); });
})(this);
