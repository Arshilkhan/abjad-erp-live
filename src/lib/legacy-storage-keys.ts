/**
 * Browser storage keys used to start with "abjad-" / "abjad-erp-". They now
 * start with "erp-". This moves any saved values over once, so users keep
 * their sort order, view mode and selected financial year.
 */
export function migrateLegacyStorageKeys() {
  if (typeof window === "undefined") return;

  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      const legacy: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key?.startsWith("abjad-")) legacy.push(key);
      }
      for (const key of legacy) {
        const next = `erp-${key.replace(/^abjad-(erp-)?/, "")}`;
        const value = storage.getItem(key);
        if (value !== null && storage.getItem(next) === null) storage.setItem(next, value);
        storage.removeItem(key);
      }
    } catch {
      // Storage can be unavailable (private mode, blocked cookies): nothing to move.
    }
  }
}
