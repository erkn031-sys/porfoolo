const UTM_STORAGE_KEY = 'wa_miniapp_utm_v1';
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

function getSafeSessionStorage(customStorage) {
  if (customStorage) return customStorage;
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/**
 * Читает флаги и выбранную нишу из query-параметров URL.
 */
export function getUrlFlags(search = typeof window !== 'undefined' ? window.location.search : '') {
  const params = new URLSearchParams(search || '');
  const isTruthy = (val) => val === '1' || val === 'true' || val === 'yes';

  return {
    niche: params.get('niche')?.trim() || null,
    showcase: isTruthy(params.get('showcase')),
    debug: isTruthy(params.get('debug')),
  };
}

/**
 * Парсит UTM из URL и сохраняет в sessionStorage.
 * Если в текущем URL нет UTM, возвращает ранее сохранённые в текущей сессии.
 */
export function initUtm(search = typeof window !== 'undefined' ? window.location.search : '', customStorage) {
  const storage = getSafeSessionStorage(customStorage);
  const params = new URLSearchParams(search || '');
  const parsed = {};

  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim();
    if (value) {
      parsed[key] = value;
    }
  }

  if (Object.keys(parsed).length > 0) {
    if (storage) {
      try {
        storage.setItem(UTM_STORAGE_KEY, JSON.stringify(parsed));
      } catch {
        // Игнорируем ограничения приватного режима браузера
      }
    }
    return parsed;
  }

  return getStoredUtm(storage);
}

/**
 * Возвращает сохранённые в sessionStorage UTM-метки или null.
 */
export function getStoredUtm(customStorage) {
  const storage = getSafeSessionStorage(customStorage);
  if (!storage) return null;

  try {
    const raw = storage.getItem(UTM_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Object.keys(data).length === 0) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

/**
 * Очищает UTM из sessionStorage (используется в debug-панели и тестах).
 */
export function clearStoredUtm(customStorage) {
  const storage = getSafeSessionStorage(customStorage);
  if (!storage) return;
  try {
    storage.removeItem(UTM_STORAGE_KEY);
  } catch {
    // noop
  }
}

/**
 * Формирует аккуратную техническую строку в конце заявки WhatsApp:
 * "Источник: {utm_source} / {utm_campaign}"
 * Возвращает пустую строку, если UTM отсутствуют.
 */
export function formatUtmLine(utm) {
  if (!utm || typeof utm !== 'object') return '';

  const source = utm.utm_source?.trim() || '';
  const campaign = utm.utm_campaign?.trim() || '';

  if (source && campaign) {
    return `Источник: ${source} / ${campaign}`;
  }
  if (source) {
    return `Источник: ${source}`;
  }
  if (campaign) {
    return `Источник: ${campaign}`;
  }

  const fallbackParts = [utm.utm_medium, utm.utm_content, utm.utm_term]
    .map((v) => v?.trim())
    .filter(Boolean);

  return fallbackParts.length > 0 ? `Источник: ${fallbackParts.join(' / ')}` : '';
}
