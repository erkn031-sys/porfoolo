import { escapeHtml, ICONS } from './icons.js';
import { formatUtmLine, getStoredUtm } from '../utils/utm.js';
import { clearAnalyticsEvents, getAnalyticsEvents, subscribeAnalytics } from '../utils/analytics.js';

/**
 * Компактная debug-панель для таргетологов (?debug=1).
 * Показывает UTM из sessionStorage, журнал событий аналитики и статус вебхука.
 */
export function createDebugPanel({ getContext }) {
  const root = document.createElement('div');
  root.className = 'debug-widget';

  let isOpen = false;

  function render() {
    const ctx = getContext();
    const utm = getStoredUtm();
    const utmLine = formatUtmLine(utm);
    const events = getAnalyticsEvents();

    const utmEntries = utm
      ? Object.entries(utm)
          .map(
            ([k, v]) =>
              `<div class="debug-kv"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`
          )
          .join('')
      : '<div class="debug-empty">UTM в sessionStorage не заданы</div>';

    const eventsHtml =
      events.length > 0
        ? events
            .slice(0, 14)
            .map(
              (item) => `
              <div class="debug-event">
                <div class="debug-event__head">
                  <span class="debug-event__name">${escapeHtml(item.event)}</span>
                  <span class="debug-event__time">${escapeHtml(item.timestamp)}</span>
                </div>
                <div class="debug-event__meta">${escapeHtml(item.nicheId || '')} ${escapeHtml(
                  Object.keys(item.payload || {}).length ? JSON.stringify(item.payload) : ''
                )}</div>
              </div>
            `
            )
            .join('')
        : '<div class="debug-empty">Событий пока нет</div>';

    root.innerHTML = `
      <button type="button" class="debug-toggle" data-action="toggle" aria-expanded="${isOpen}">
        ${ICONS.bug}
        <span>Debug · ${events.length}</span>
      </button>
      ${
        isOpen
          ? `
        <div class="debug-drawer" role="dialog" aria-label="Панель отладки">
          <div class="debug-drawer__header">
            <strong>Отладка аналитики и UTM</strong>
            <button type="button" class="debug-icon-btn" data-action="close" aria-label="Закрыть">${ICONS.close}</button>
          </div>
          <div class="debug-section">
            <div class="debug-section__title">Текущая ниша</div>
            <div class="debug-kv"><span>nicheId / mode</span><strong>${escapeHtml(ctx.niche.id)} / ${escapeHtml(ctx.niche.mode)}</strong></div>
            <div class="debug-kv"><span>webhookUrl</span><strong>${ctx.niche.webhookUrl ? 'Задан' : 'Не задан'}</strong></div>
          </div>
          <div class="debug-section">
            <div class="debug-section__title">UTM (sessionStorage)</div>
            ${utmEntries}
            ${
              utmLine
                ? `<div class="debug-utm-preview">${escapeHtml(utmLine)}</div>`
                : ''
            }
          </div>
          <div class="debug-section">
            <div class="debug-section__head">
              <span class="debug-section__title">События (${events.length})</span>
              <button type="button" class="debug-clear-btn" data-action="clear-events">Очистить</button>
            </div>
            <div class="debug-events-list">${eventsHtml}</div>
          </div>
        </div>
      `
          : ''
      }
    `;
  }

  root.addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.getAttribute('data-action');
    if (action === 'toggle') {
      isOpen = !isOpen;
      render();
    } else if (action === 'close') {
      isOpen = false;
      render();
    } else if (action === 'clear-events') {
      clearAnalyticsEvents();
      render();
    }
  });

  const unsubscribe = subscribeAnalytics(() => {
    render();
  });

  render();

  return {
    element: root,
    refresh: render,
    destroy() {
      unsubscribe();
      root.remove();
    },
  };
}
