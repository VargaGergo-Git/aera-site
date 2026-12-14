import { AeraPaths, Tiles, routeLeg, usedEdges, linkPoint, PlanError, MAX_METRES } from './planner.mjs';
import { GROUND_VERSION } from './ground.mjs';
import { measure, along, profileFor, pace, separation } from './profile.mjs';

const native = new AeraPaths();
let fallback;
const recent = new Map();

export async function buildLine(plan, tiles) {
  const { sport, shape, points, ground, bike, suggested, legacy } = plan;
  const legs = [];
  const radius = legacy ? 250 : suggested ? 280 : 75;
  let length = 0;
  async function add(to, closing = false) {
    const from = legs.at(-1)?.coords.at(-1) || points[0];
    const key = JSON.stringify([tiles.version, from, to, sport, ground, bike, radius]);
    let segment = closing ? null : recent.get(key);
    if (!segment) {
      segment = await routeLeg(tiles, from, to, sport, { radius, ground, bike, suggested }, closing && shape === 'loop' ? usedEdges(legs) : null);
      if (!closing) {
        if (recent.size === 128) recent.delete(recent.keys().next().value);
        recent.set(key, segment);
      }
    }
    if (legs.length && separation(from, segment.coords[0]) > 1) throw new PlanError('nopath');
    if (closing && separation(segment.coords.at(-1), to) > 1) throw new PlanError('nopath');
    legs.push(segment);
    length += segment.metres;
    if (length > MAX_METRES * 1.01) throw new PlanError('long');
  }
  for (const point of points.slice(1)) await add(point);
  const oneWayRide = sport === 'ride' && legs.some(l => l.oneWay);
  if (shape === 'back' && !oneWayRide) {
    for (const leg of legs.slice().reverse()) {
      legs.push({ ...leg, ...Object.fromEntries(['coords','ground','town','trail'].map(key => [key, leg[key].slice().reverse()])) });
    }
  } else if (shape === 'loop' || shape === 'back') {
    const origin = legs[0].coords[0];
    if (separation(origin, legs.at(-1).coords.at(-1)) > 1) await add(origin, true);
    const last = legs.at(-1);
    legs[legs.length - 1] = { ...last, coords: [...last.coords.slice(0, -1), origin] };
  }
  const line = measure(legs);
  if (line.metres * plan.laps > MAX_METRES) throw new PlanError('long');
  return line;
}

async function shorter(plan, tiles, line) {
  const returning = plan.shape === 'back';
  const loop = plan.shape === 'loop';
  const limit = line.metres / (returning ? 2 : 1);
  if (limit <= 40) throw new PlanError('noShorter');
  let best;
  for (const part of loop ? [.4, .33, .28, .5] : [2 / 3]) {
    const target = limit * part;
    const points = plan.points.filter((p, i) => line.stops[i] < target - 3);
    points.push(linkPoint(along(line, target)));
    try {
      const candidate = await buildLine({ ...plan, points }, tiles);
      const factor = candidate.metres / line.metres;
      if (factor < .9 && (!best || Math.abs(factor - 2 / 3) < best.delta)) {
        best = { points, line: candidate, delta: Math.abs(factor - 2 / 3) };
        if (best.delta < .04) break;
      }
    } catch (e) { if (!['snap', 'nopath'].includes(e.code)) throw e; }
  }
  if (!best) throw new PlanError('noShorter');
  return best;
}

function loopPoints(start, metres, angle) {
  const radius = metres / (2 * Math.PI * 1.25);
  const east = 111320 * Math.cos(start[1] * Math.PI / 180);
  const n = Math.max(4, Math.ceil(metres / 4800));
  return Array.from({ length: n }, (_, i) => {
    const t = angle + i * 2 * Math.PI / n;
    return linkPoint([start[0] + (Math.cos(t) - Math.cos(angle)) * radius / east,
      start[1] + (Math.sin(t) - Math.sin(angle)) * radius / 111132]);
  });
}

export function lengthBand(timed, km) {
  const cap = km >= 21.1 ? Math.min(.025, .6 / km) : 1;
  const time = km < 2.5 ? .15 : .08;
  return { under: Math.min(cap, timed ? time : .02), over: Math.min(cap, timed ? time : .04) };
}

export function resizeLoop(miss, { under, over }, timed) {
  if (Math.abs(miss) > .72 || (miss >= -under / 2 - 1e-9 && miss <= over / 2 + 1e-9)) return null;
  return ((1 + (over - under) / 2) / Math.max(1 + miss, .05)) ** (timed ? .85 : .88);
}

async function suggest(plan, tiles, { unit, target, angle }) {
  const timed = unit === 'time', want = target / plan.laps;
  const km = timed ? want / pace[plan.sport] : want;
  const band = lengthBand(timed, km);
  let best;
  const directions = km > 30 ? 2 : 4;
  for (let i = 0; i < directions; i++) {
    let metres = km * 1000;
    for (let trial = 0; trial < 3; trial++) {
      const points = loopPoints(plan.points[0], metres, angle + i * Math.PI / 2);
      try {
        const line = await buildLine({ ...plan, points }, tiles);
        const profile = timed ? await profileFor(line, plan.sport).catch(() => null) : null;
        const result = timed ? profile?.minutes ?? Math.round(line.rounded * pace[plan.sport] / 1000) : line.rounded / 1000;
        const miss = result / want - 1;
        if (miss >= -band.under - 1e-9 && miss <= band.over + 1e-9 && (!best || Math.abs(miss) < best.delta)) {
          best = { points, line, profile, delta: Math.abs(miss) };
        }
        const scale = resizeLoop(miss, band, timed);
        if (scale === null) break;
        metres = Math.min(metres * scale, km * 1600);
      } catch (e) {
        if (!['snap', 'nopath','far','long'].includes(e.code)) throw e;
        break;
      }
    }
    if (best) return best;
  }
  throw new PlanError('noLoop');
}

export async function solve(plan, ask, previous) {
  const calculate = async tiles => {
    const result = ask ? await suggest(plan, tiles, ask) : previous ? await shorter(plan, tiles, previous) :
      { points: plan.points, line: await buildLine(plan, tiles) };
    return { ...result, version: tiles.version };
  };
  if (!plan.version || plan.version === GROUND_VERSION) {
    try { return await calculate(native); }
    catch (e) {
      if (e instanceof PlanError && e.code !== 'offline') throw e;
      if (plan.version === GROUND_VERSION) throw new PlanError('mapVersion');
    }
  }
  const version = plan.version && plan.version !== GROUND_VERSION ? plan.version : '';
  if (!fallback || fallback.version !== version) fallback = await Tiles.open(version);
  try { return await calculate(fallback); }
  catch (e) {
    if (version && (e.code === 'offline' || e instanceof TypeError)) throw new PlanError('mapVersion');
    throw e;
  }
}

if (typeof WorkerGlobalScope !== 'undefined') self.onmessage = async ({ data: { id, plan, ask, previous } }) => {
  try {
    const result = await solve(plan, ask, previous);
    self.postMessage({ id, result });
    if (!result.profile) {
      const profile = await profileFor(result.line, plan.sport).catch(() => null);
      self.postMessage({ id, profile });
    }
  } catch (e) {
    self.postMessage({ id, error: e.code || 'offline' });
  }
};
