/**
 * Лёгкий модуль аналитики без внешних зависимостей.
 * Поддерживает Meta Pixel (fbq), Яндекс.Метрику (ym), GA4 (gtag)
 * и ведёт локальный журнал событий для режима ?debug=1.
 */

const MAX_LOG_ITEMS = 60;

const state = {
  debug: false,
  nicheId: null,
  analyticsConfig: {},
  events: [],
  listeners: new Set(),
};

const META_EVENT_MAP = {
  page_view: 'PageView',
  item_view: 'ViewContent',
  add_to_cart: 'AddToCart',
  sheet_open: 'InitiateCheckout',
  lead_submit: 'Lead',
  quiz_complete: 'CompleteRegistration',
};

export function initAnalytics({ nicheId, analyticsConfig = {}, debug = false } = {}) {
  state.nicheId = nicheId || null;
  state.analyticsConfig = analyticsConfig || {};
  state.debug = Boolean(debug);
}

export function setAnalyticsNiche(nicheId, analyticsConfig = {}) {
  state.nicheId = nicheId || null;
  state.analyticsConfig = analyticsConfig || {};
}

export function trackEvent(eventName, payload = {}) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toLocaleTimeString('ru-RU', { hour12: false }),
    nicheId: state.nicheId,
    event: eventName,
    payload,
  };

  state.events.unshift(entry);
  if (state.events.length > MAX_LOG_ITEMS) {
    state.events.length = MAX_LOG_ITEMS;
  }

  dispatchExternalProviders(eventName, payload);

  if (state.debug && typeof console !== 'undefined') {
    console.info(`[Analytics:${state.nicheId}] ${eventName}`, payload);
  }

  for (const listener of state.listeners) {
    try {
      listener(entry, state.events);
    } catch {
      // Ошибка подписчика не должна влиять на UX
    }
  }

  return entry;
}

function dispatchExternalProviders(eventName, payload) {
  if (typeof window === 'undefined') return;

  // Meta Pixel
  try {
    if (typeof window.fbq === 'function') {
      const standardEvent = META_EVENT_MAP[eventName];
      if (standardEvent) {
        window.fbq('track', standardEvent, { niche: state.nicheId, ...payload });
      } else {
        window.fbq('trackCustom', eventName, { niche: state.nicheId, ...payload });
      }
    }
  } catch {
    // noop
  }

  // Яндекс.Метрика
  try {
    const ymId = state.analyticsConfig?.yandexMetrikaId;
    if (ymId && typeof window.ym === 'function') {
      window.ym(ymId, 'reachGoal', eventName, { niche: state.nicheId, ...payload });
    }
  } catch {
    // noop
  }

  // Google Analytics 4
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, { niche: state.nicheId, ...payload });
    }
  } catch {
    // noop
  }
}

export function getAnalyticsEvents() {
  return [...state.events];
}

export function clearAnalyticsEvents() {
  state.events = [];
  for (const listener of state.listeners) {
    try {
      listener(null, state.events);
    } catch {
      // noop
    }
  }
}

export function subscribeAnalytics(listener) {
  state.listeners.add(listener);
  return () => state.listeners.delete(listener);
}
