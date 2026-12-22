// Model names and versions, which families the account can pick, and what to use when a setup
// names one it cannot.
//
// A setup, a pin or a route names a model in one of two ways:
// - a family ("opus"): the latest version. Claude Code resolves it, so a new release needs no change here.
// - a full id ("claude-opus-5-5"): that version, and it stays on it.

import { MODELS } from './defaults.js';

/** The versions offered per family, newest first. The first is what the family name is shown as. */
export const VERSIONS = {
  fable: ['5.2', '5.1', '5'],
  opus: ['5.6', '5.5', '5', '4.8', '4.7', '4.6'],
  sonnet: ['5.6', '5.5', '5', '4.6'],
  haiku: ['5.5', '4.5'],
};

// Finds the family and version in any spelling: claude-opus-5-6[1m], us.anthropic.claude-opus-4-5-20251101-v1:0.
// Version parts have at most two digits, so a release date is never read as a version.
const ANY_RE = /(fable|opus|sonnet|haiku)(?:[- ](\d{1,2})(?:[-.](\d{1,2}))?(?!\d))?/i;
// What a person may type or a setup may hold: opus, opus-5.5, "opus 5.5", claude-opus-5-5.
const NAME_RE = /^(?:claude-)?(fable|opus|sonnet|haiku)(?:[- ](\d{1,2})(?:[-.](\d{1,2}))?)?$/i;
const CAP = w => w.charAt(0).toUpperCase() + w.slice(1);

function parts(m) {
  return m ? { family: m[1].toLowerCase(), version: m[2] ? (m[3] ? `${m[2]}.${m[3]}` : m[2]) : '' } : null;
}

/** The family and version ('' when it names none) of any model string, or null when it names no family. */
export function parseModel(model) {
  return typeof model === 'string' ? parts(ANY_RE.exec(model)) : null;
}

/** The family of any model string, or ''. */
export function familyOf(model) {
  return parseModel(model)?.family ?? '';
}

export const modelId = (family, version) => `claude-${family}-${version.replace('.', '-')}`;

/** A typed model name as a setup stores it: the family (latest) or the id of a known version; else null. */
export function normalModel(name) {
  const p = typeof name === 'string' ? parts(NAME_RE.exec(name.trim())) : null;
  if (!p) return null;
  if (!p.version) return p.family;
  return VERSIONS[p.family].includes(p.version) ? modelId(p.family, p.version) : null;
}

/**
 * A model read from a file: as normalModel, but a version this router does not know (a retired one,
 * or one saved by a newer router) becomes the latest of its family. Null when it names no model.
 */
export function storedModel(value) {
  return normalModel(value) ?? (typeof value === 'string' ? parts(NAME_RE.exec(value.trim()))?.family ?? null : null);
}

/** The version a family name stands for: the one seen answering it this session, else the newest known. */
function latestOf(family, latest) {
  return (latest && Object.hasOwn(latest, family) && latest[family]) || VERSIONS[family][0];
}

/** The full id a model stands for; a family name when the string names a family but no version. */
export function exactModel(model, latest) {
  const p = parseModel(model);
  if (!p) return '';
  const version = p.version || (MODELS.includes(model) ? latestOf(p.family, latest) : '');
  return version ? modelId(p.family, version) : p.family;
}

/** Whether two strings name the same model; with a version missing on either side, the same family. */
export function sameModel(a, b, latest) {
  const x = exactModel(a, latest);
  const y = exactModel(b, latest);
  if (!x || !y) return false;
  return x === y || ((MODELS.includes(x) || MODELS.includes(y)) && familyOf(x) === familyOf(y));
}

/** The name to send for a model that answered: its family when that is the latest, else its id. */
export function sendable(model, latest) {
  const p = parseModel(model);
  if (!p) return '';
  if (!p.version || p.version === latestOf(p.family, latest)) return p.family;
  return VERSIONS[p.family].includes(p.version) ? modelId(p.family, p.version) : p.family;
}

/** "Opus 5.6" for a family name or an id; '' when the string names no family. */
export function modelLabel(model, latest) {
  const p = parseModel(exactModel(model, latest));
  return p ? `${CAP(p.family)}${p.version ? ` ${p.version}` : ''}` : '';
}

/** What a picker offers for one family: the family name (latest) first, then its other versions. */
export function versionChoices(family, latest) {
  const newest = latestOf(family, latest);
  return [family, ...VERSIONS[family].filter(v => v !== newest).map(v => modelId(family, v))];
}

/** When a model is not available, the first of these that is. */
export const FALLBACK = {
  fable: ['opus', 'sonnet', 'haiku'],
  opus: ['sonnet', 'haiku', 'fable'],
  sonnet: ['haiku', 'opus', 'fable'],
  haiku: ['sonnet', 'opus', 'fable'],
};

/**
 * The families the `/config` rows offer: the row keyed `model` lists what `/model` offers
 * ("opus", "fable[1m]", ...), and a family is available when any option contains its name.
 * Null (unknown) when the row is missing or odd, or names no family: never a reason to stop routing.
 */
export function availableFrom(rows) {
  if (!Array.isArray(rows)) return null;
  const row = rows.find(r => r && typeof r === 'object' && r.key === 'model');
  const options = Array.isArray(row?.options) ? row.options.filter(o => typeof o === 'string').map(o => o.toLowerCase()) : [];
  const found = MODELS.filter(m => options.some(o => o.includes(m)));
  return found.length ? found : null;
}

/**
 * The model to send instead of `model` when the account cannot use it (see FALLBACK).
 * Availability is by family; a fallback is the latest of its family. Unknown availability (null or
 * empty), an available model or an unknown name: unchanged.
 */
export function resolveModel(model, available) {
  const family = familyOf(model);
  if (!Array.isArray(available) || !available.length || !family || available.includes(family)) return model;
  return FALLBACK[family].find(m => available.includes(m)) ?? model;
}
