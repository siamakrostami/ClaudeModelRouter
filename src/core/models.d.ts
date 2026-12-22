import type { Model } from './defaults.js';

/** Per family, the version seen answering its name this session ("opus" → "5.6"). */
export type Latest = Readonly<Record<string, string>> | null;

/** The versions offered per family, newest first. */
export const VERSIONS: Record<Model, string[]>;
/** The family and version ('' when none) in any model string; null when it names no family. */
export function parseModel(model: unknown): { family: Model; version: string } | null;
/** The family of any model string, or ''. */
export function familyOf(model: unknown): string;
export function modelId(family: string, version: string): string;
/** A typed name as a setup stores it: a family (latest) or a known version's id; else null. */
export function normalModel(name: unknown): string | null;
/** As normalModel, but an unknown version becomes its family. */
export function storedModel(value: unknown): string | null;
/** The full id a model stands for; the family when no version is known; '' for no model. */
export function exactModel(model: unknown, latest?: Latest): string;
/** Whether two strings name the same model (the same family when either has no version). */
export function sameModel(a: unknown, b: unknown, latest?: Latest): boolean;
/** The name to send for a model that answered. */
export function sendable(model: unknown, latest?: Latest): string;
/** "Opus 5.6", or '' when the string names no family. */
export function modelLabel(model: unknown, latest?: Latest): string;
/** The family name (latest), then the ids of its other versions. */
export function versionChoices(family: string, latest?: Latest): string[];

/** Per model, the models tried in order when it is not available. */
export const FALLBACK: Record<Model, Model[]>;

/**
 * The model families the `/config` "model" row offers, or null when that is unknown
 * (row missing or odd, or no family named).
 */
export function availableFrom(rows: unknown): Model[] | null;

/** `model`, or the first available fallback for it; unchanged when availability is unknown. */
export function resolveModel(model: string, available: readonly string[] | null | undefined): string;
