(function (root) {
  'use strict';
  var KM_PER_MILE = 1.609344;

  // Distance in the pace's own unit: minutes divided by minutes per unit.
  function distance(minutes, paceMinPerUnit) {
    if (!(minutes > 0) || !(paceMinPerUnit > 0)) return null;
    return minutes / paceMinPerUnit;
  }

  // Daniels and Gilbert (1979): oxygen cost of running at v metres per minute,
  // and the share of that maximum a runner can hold for t minutes.
  function oxygenCost(v) { return -4.60 + 0.182258 * v + 0.000104 * v * v; }
  function sustainableShare(t) {
    return 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
  }
  function vdot(meters, minutes) {
    if (!(meters > 0) || !(minutes > 0)) return null;
    return oxygenCost(meters / minutes) / sustainableShare(minutes);
  }
  // Speed (metres per minute) whose oxygen cost equals vo2: the positive root.
  function speedFor(vo2) {
    var a = 0.000104, b = 0.182258, c = -4.60 - vo2;
    return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  }
  // Easy range: 59 to 74 percent of VDOT (Daniels' Running Formula).
  // Returns minutes per km for the quick and the slow end.
  function easyPaceRange(meters, minutes) {
    var v = vdot(meters, minutes);
    if (v === null || !(v > 15) || !(v < 90)) return null;
    return { vdot: v, quick: 1000 / speedFor(0.74 * v), slow: 1000 / speedFor(0.59 * v) };
  }

  root.AeraHowFar = { distance: distance, vdot: vdot, easyPaceRange: easyPaceRange, KM_PER_MILE: KM_PER_MILE };
  if (typeof document === 'undefined') return;

  var T = JSON.parse(document.getElementById('howfar-strings').textContent);
  var $ = function (id) { return document.getElementById(id); };
  var nf = new Intl.NumberFormat(T.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function num(id) {
    var raw = String($(id).value).replace(',', '.').trim();
    return raw === '' ? 0 : Number(raw);
  }
  function unit() { return $('unit-mi').checked ? 'mi' : 'km'; }
  function pace() {
    if (!$('pace-m').value || !$('pace-m').validity.valid || !$('pace-s').validity.valid) return null;
    return num('pace-m') + num('pace-s') / 60;
  }
  function fmtPace(min) {
    var s = Math.round(min * 60), m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
  function fmtTime(min) {
    var s = Math.round(min * 60), m = Math.floor(s / 60), r = s % 60;
    return r ? T.minSec.replace('{m}', m).replace('{s}', r) : T.minOnly.replace('{m}', m);
  }
  function fill(tpl, map) {
    return tpl.replace(/\{(\w+)\}/g, function (_, k) { return map[k]; });
  }

  function render() {
    var u = unit(), mins = num('mins');
    var km = distance(mins, pacePerKm || (u === 'mi' ? pace() / KM_PER_MILE : pace()));
    if (km === null || !$('mins').validity.valid) {
      $('out-dist').textContent = '–';
      $('out-alt').textContent = T.needInput;
      $('out-turn').textContent = '';
      return;
    }
    var miles = km / KM_PER_MILE;
    var d = u === 'km' ? km : miles, other = u === 'km' ? miles : km;
    $('out-dist').textContent = nf.format(d) + ' ' + T.unit[u];
    $('out-alt').textContent = fill(T.alt, { d: nf.format(other), u: T.unit[u === 'km' ? 'mi' : 'km'] });
    $('out-turn').textContent = fill(T.turn, { t: fmtTime(mins / 2), d: nf.format(d / 2), u: T.unit[u] });
  }

  // Switching units keeps the same speed: 6:00 per km becomes 9:39 per mile.
  var lastUnit = unit();
  var estimateShown = false;
  var pacePerKm;
  function paceBounds() {
    var converted = pacePerKm ? num('pace-m') : 1;
    $('pace-m').min = Math.min(1, converted);
    $('pace-m').max = Math.max(unit() === 'mi' ? 49 : 30, converted);
  }
  function onUnit() {
    var u = unit();
    if (u !== lastUnit) {
      var p = pace();
      if (estimateShown) {
        estimate();
      } else if (p !== null) {
        if (!pacePerKm) pacePerKm = lastUnit === 'mi' ? p / KM_PER_MILE : p;
        var s = Math.round(pacePerKm * (u === 'mi' ? KM_PER_MILE : 1) * 60);
        $('pace-m').value = Math.floor(s / 60);
        $('pace-s').value = s % 60;
      }
      paceBounds();
      $('pace-unit').textContent = T.paceUnit[u];
      lastUnit = u;
    }
    render();
  }

  function estimate(e) {
    if (e) e.preventDefault();
    var minutes = num('race-h') * 60 + num('race-m') + num('race-s') / 60;
    var r = easyPaceRange(Number($('race-dist').value), minutes);
    estimateShown = !!r;
    if (!r) { $('race-out').textContent = T.raceBad; return; }
    var u = unit(), k = u === 'mi' ? KM_PER_MILE : 1;
    pacePerKm = (r.quick + r.slow) / 2;
    var quick = r.quick * k, slow = r.slow * k, mid = pacePerKm * k;
    var s = Math.round(mid * 60);
    $('pace-m').value = Math.floor(s / 60);
    $('pace-s').value = s % 60;
    $('race-out').textContent = fill(T.raceOut, {
      quick: fmtPace(quick), slow: fmtPace(slow), mid: fmtPace(mid), pu: T.paceUnit[u]
    });
    render();
  }

  function clearEstimate() {
    estimateShown = false;
    $('race-out').textContent = '';
  }
  $('race-form').addEventListener('input', clearEstimate);
  $('mins').addEventListener('input', render);
  ['pace-m', 'pace-s'].forEach(function (id) {
    $(id).addEventListener('input', function () {
      pacePerKm = null;
      paceBounds();
      clearEstimate();
      render();
    });
  });
  $('unit-km').addEventListener('change', onUnit);
  $('unit-mi').addEventListener('change', onUnit);
  $('race-form').addEventListener('submit', estimate);
  paceBounds();
  $('pace-unit').textContent = T.paceUnit[unit()];
  render();
})(this);
