// Device settings, kept in localStorage.
import { useSyncExternalStore } from 'react'

const KEY = 'studyflash-settings'
const DEFAULTS = { animations: true, darkBackground: false, photos: true }
const listeners = new Set()
let current = load()

function load() {
  try {
    return { ...DEFAULTS, ...JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

export function updateSettings(changes) {
  current = { ...current, ...changes }
  localStorage.setItem(KEY, JSON.stringify(current))
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSettings = () => useSyncExternalStore(subscribe, () => current)
