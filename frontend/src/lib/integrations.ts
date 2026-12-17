import { useSyncExternalStore } from "react";

/**
 * Client-side integration config (frontend-only).
 * Keys are stored in the browser's localStorage so nothing is hard-coded in
 * the codebase. The user pastes their own credentials in the Integrations panel.
 *
 *  - OpenAI: API key (used directly from the browser for AI features)
 *  - Cloudinary: cloud name + unsigned upload preset (no secret needed in the
 *    browser — uploads use an unsigned preset)
 */
export type IntegrationConfig = {
  openaiKey: string;
  openaiModel: string;
  cloudName: string;
  uploadPreset: string;
};

const STORAGE_KEY = "jm_integrations_v1";

const defaults: IntegrationConfig = {
  openaiKey: "",
  openaiModel: "gpt-4o-mini",
  cloudName: "",
  uploadPreset: "",
};

let current: IntegrationConfig = load();
const listeners = new Set<() => void>();

function load(): IntegrationConfig {
  if (typeof window === "undefined") return defaults;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

export function getIntegrations(): IntegrationConfig {
  return current;
}

export function setIntegrations(patch: Partial<IntegrationConfig>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function hasOpenAi() {
  return current.openaiKey.trim().length > 0;
}

export function hasCloudinary() {
  return current.cloudName.trim().length > 0 && current.uploadPreset.trim().length > 0;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useIntegrations() {
  return useSyncExternalStore(subscribe, getIntegrations, () => defaults);
}
