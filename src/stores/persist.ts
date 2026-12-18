import { create, type StateCreator } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export const STORAGE_PREFIX = 'dayspace:';

/** zustand store persisted to localStorage under dayspace:<name> */
export function createPersisted<T extends object>(name: string, init: StateCreator<T, [], []>, version = 1, partialize?: (s: T) => Partial<T>) {
  return create<T>()(
    persist(init, {
      name: STORAGE_PREFIX + name,
      version,
      storage: createJSONStorage(() => localStorage),
      // only pass partialize when given: an explicit `undefined` would replace zustand's default
      ...(partialize ? { partialize: partialize as (s: T) => T } : {}),
    }),
  );
}
