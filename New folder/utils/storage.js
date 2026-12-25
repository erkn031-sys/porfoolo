/**
 * Изолированное хранилище состояния в localStorage отдельно для каждой ниши.
 * Корзина и прогресс квиза в одной нише никогда не пересекаются с другой.
 */

const PREFIX = 'wa_miniapp_v1';

function buildKey(nicheId, slice) {
  return `${PREFIX}:${nicheId}:${slice}`;
}

export function loadNicheState(nicheId, slice, fallback, customStorage) {
  const storage = customStorage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (!storage || !nicheId) return fallback;

  try {
    const raw = storage.getItem(buildKey(nicheId, slice));
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveNicheState(nicheId, slice, value, customStorage) {
  const storage = customStorage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (!storage || !nicheId) return false;

  try {
    storage.setItem(buildKey(nicheId, slice), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearNicheState(nicheId, slice, customStorage) {
  const storage = customStorage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (!storage || !nicheId) return;

  try {
    storage.removeItem(buildKey(nicheId, slice));
  } catch {
    // noop
  }
}
