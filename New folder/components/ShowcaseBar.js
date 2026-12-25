import { escapeHtml, ICONS } from './icons.js';

/**
 * Верхняя витринная панель для таргетологов и демонстраций (?showcase=1).
 * В обычном клиентском режиме полностью скрыта, чтобы не создавать шума.
 */
export function renderShowcaseBar({ niches, activeNicheId, onSelectNiche, onCopyClientLink }) {
  const bar = document.createElement('div');
  bar.className = 'showcase-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Выбор демо-ниши');

  const tabsHtml = niches
    .map((niche) => {
      const isActive = niche.id === activeNicheId;
      return `
        <button
          type="button"
          class="showcase-pill ${isActive ? 'is-active' : ''}"
          data-niche-id="${escapeHtml(niche.id)}"
          aria-pressed="${isActive ? 'true' : 'false'}"
        >
          ${escapeHtml(niche.tabLabel)}
        </button>
      `;
    })
    .join('');

  bar.innerHTML = `
    <div class="showcase-bar__top">
      <span class="showcase-bar__label">Showcase · Демо-ниши</span>
      <button type="button" class="showcase-copy-btn" data-action="copy-client-link" title="Скопировать чистую ссылку для клиента">
        ${ICONS.share}
        <span>Ссылка клиенту</span>
      </button>
    </div>
    <div class="showcase-bar__tabs">${tabsHtml}</div>
  `;

  bar.addEventListener('click', (event) => {
    const tabBtn = event.target.closest('[data-niche-id]');
    if (tabBtn) {
      const id = tabBtn.getAttribute('data-niche-id');
      if (id && id !== activeNicheId) {
        onSelectNiche(id);
      }
      return;
    }

    const copyBtn = event.target.closest('[data-action="copy-client-link"]');
    if (copyBtn) {
      onCopyClientLink(copyBtn);
    }
  });

  return bar;
}
