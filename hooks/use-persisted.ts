"use client"

import { useCallback, useSyncExternalStore } from "react"

const PREFIX = "et:v1:"
const TAB_STORE = "store:tab"
const URL_DEBOUNCE_MS = 300

const listeners = new Map<string, Set<() => void>>()
const rawCache = new Map<string, string | null>()
const defaults = new Map<string, unknown>()
const jsonCache = new Map<string, { raw: string; value: unknown }>()

let urlTimer: ReturnType<typeof setTimeout> | undefined
let pendingInput: string | null = null

const hasWindow = () => typeof window !== "undefined"

function notify(key: string) {
  listeners.get(key)?.forEach((cb) => cb())
}

function subscribeKey(key: string, cb: () => void) {
  let set = listeners.get(key)
  if (!set) {
    set = new Set()
    listeners.set(key, set)
  }
  set.add(cb)
  return () => {
    set?.delete(cb)
  }
}

function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(PREFIX + key)
  } catch {
    return null
  }
}

function storageSet(key: string, raw: string) {
  try {
    window.localStorage.setItem(PREFIX + key, raw)
  } catch {
    // Storage can be unavailable (private mode, quota) — ignore.
  }
}

function urlTab(): string | null {
  return new URLSearchParams(window.location.search).get("tab")
}

/* Active tab -------------------------------------------------------------- */

/** Tab from `?tab=`, then the last used tab, then the first tab. */
export function readActiveTab(): string {
  if (!rawCache.has(TAB_STORE)) {
    const fromUrl = hasWindow() ? urlTab() : null
    rawCache.set(TAB_STORE, fromUrl ?? (hasWindow() ? storageGet("tab") : null))
  }
  return rawCache.get(TAB_STORE) ?? "protobuf"
}

export function writeActiveTab(tab: string) {
  rawCache.set(TAB_STORE, tab)
  storageSet("tab", tab)
  if (hasWindow()) {
    const url = new URL(window.location.href)
    url.searchParams.set("tab", tab)
    window.history.replaceState(null, "", url)
  }
  notify(TAB_STORE)
}

/* Tool input (string) ----------------------------------------------------- */

function readRaw(key: string): string | null {
  if (!rawCache.has(key)) {
    let value: string | null = null
    if (hasWindow()) {
      // Only the tab named in `?tab=` adopts `?input=`; otherwise every
      // mounted tab would load the same value.
      if (readActiveTab() === key) {
        const fromUrl = new URLSearchParams(window.location.search).get("input")
        if (fromUrl !== null && fromUrl !== "") value = fromUrl
      }
      if (value === null) value = storageGet(key)
    }
    rawCache.set(key, value)
  }
  return rawCache.get(key) ?? null
}

function writeRaw(key: string, value: string) {
  rawCache.set(key, value)
  storageSet(key, value)
  notify(key)
}

function writeUrl(value: string) {
  const url = new URL(window.location.href)
  if (value.trim() === "") url.searchParams.delete("input")
  else url.searchParams.set("input", value)
  window.history.replaceState(null, "", url)
}

function scheduleUrl(value: string) {
  pendingInput = value
  if (urlTimer !== undefined) clearTimeout(urlTimer)
  urlTimer = setTimeout(() => {
    urlTimer = undefined
    if (pendingInput !== null) {
      writeUrl(pendingInput)
      pendingInput = null
    }
  }, URL_DEBOUNCE_MS)
}

/** Applies a pending debounced URL update immediately (used by "share"). */
export function flushShareUrl() {
  if (urlTimer !== undefined) {
    clearTimeout(urlTimer)
    urlTimer = undefined
  }
  if (pendingInput !== null && typeof window !== "undefined") {
    writeUrl(pendingInput)
    pendingInput = null
  }
}

/* JSON value -------------------------------------------------------------- */

function readDefault<T>(key: string, initial: T): T {
  if (!defaults.has(key)) defaults.set(key, initial)
  return defaults.get(key) as T
}

function readJson<T>(key: string, initial: T): T {
  const raw = readRaw(key)
  if (raw === null) return readDefault(key, initial)
  const cached = jsonCache.get(key)
  if (cached && cached.raw === raw) return cached.value as T
  try {
    const value = JSON.parse(raw) as T
    jsonCache.set(key, { raw, value })
    return value
  } catch {
    return readDefault(key, initial)
  }
}

function writeJson<T>(key: string, value: T) {
  writeRaw(key, JSON.stringify(value))
}

/* Hooks ------------------------------------------------------------------- */

/**
 * Two-way input state backed by `localStorage`, mirrored into `?input=` with a
 * debounce. `?input=` wins on load when `?tab=` names the same tool.
 */
export function usePersistedInput(key: string, initial: string) {
  const subscribe = useCallback(
    (cb: () => void) => subscribeKey(key, cb),
    [key]
  )
  const value = useSyncExternalStore(
    subscribe,
    () => readRaw(key) ?? initial,
    () => initial
  )

  const update = useCallback(
    (next: string) => {
      writeRaw(key, next)
      scheduleUrl(next)
    },
    [key]
  )

  return [value, update] as const
}

/** `useState`-like JSON state persisted in `localStorage`. */
export function useStoredState<T>(
  key: string,
  initial: T
): [T, (next: T | ((prev: T) => T)) => void] {
  const subscribe = useCallback(
    (cb: () => void) => subscribeKey(key, cb),
    [key]
  )
  const value = useSyncExternalStore(
    subscribe,
    () => readJson(key, initial),
    () => readDefault(key, initial)
  )

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      const current = readJson(key, initial)
      const resolved =
        typeof next === "function" ? (next as (prev: T) => T)(current) : next
      writeJson(key, resolved)
    },
    [key, initial]
  )

  return [value, update]
}

/** Active tab of the toolbox, synced with `?tab=` and `localStorage`. */
export function useActiveTab(fallback = "protobuf") {
  const subscribe = useCallback(
    (cb: () => void) => subscribeKey(TAB_STORE, cb),
    []
  )
  return useSyncExternalStore(subscribe, readActiveTab, () => fallback)
}
