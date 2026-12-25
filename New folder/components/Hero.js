import { escapeHtml, ICONS } from './icons.js';
import { renderHeroAmbient } from './VisualArt.js';

/**
 * Первый экран (above the fold):
 * За 2 секунды считывается бренд, предложение, доверие и главная целевая кнопка.
 */
export function renderHero({ niche, cartCount = 0, onPrimaryCta, onQuickContact, onOpenCart }) {
  const section = document.createElement('header');
  section.className = 'hero';

  const topActionHtml =
    niche.mode === 'shop'
      ? `
        <button type="button" class="hero-icon-btn" data-action="open-cart" aria-label="Открыть корзину">
          ${ICONS.bag}
          ${cartCount > 0 ? `<span class="hero-icon-btn__badge">${cartCount}</span>` : ''}
        </button>
      `
      : `
        <button type="button" class="hero-icon-btn" data-action="quick-contact" aria-label="Написать в WhatsApp">
          ${ICONS.whatsapp}
        </button>
      `;

  const metricsHtml = (niche.hero.metrics || [])
    .map(
      (m) => `
      <div class="hero-metric">
        <span class="hero-metric__val">${escapeHtml(m.value)}</span>
        <span class="hero-metric__label">${escapeHtml(m.label)}</span>
      </div>
    `
    )
    .join('');

  section.innerHTML = `
    <div class="topbar">
      <div class="brand-lockup">
        <span class="brand-name">${escapeHtml(niche.brand)}</span>
        <span class="brand-sub">${escapeHtml(niche.category)}</span>
      </div>
      ${topActionHtml}
    </div>

    <div class="hero-card">
      ${renderHeroAmbient(niche.hero.artType)}
      <div class="hero-card__content">
        <div class="hero-badge">${escapeHtml(niche.hero.badge)}</div>
        <h1 class="hero-title">${escapeHtml(niche.hero.title)}</h1>
        <p class="hero-subtitle">${escapeHtml(niche.hero.subtitle)}</p>

        <div class="hero-actions">
          <button type="button" class="btn btn--primary btn--lg btn--full" data-action="primary-cta">
            <span>${escapeHtml(niche.hero.ctaText)}</span>
            ${ICONS.arrowRight}
          </button>
          <p class="hero-note">${escapeHtml(niche.hero.secondaryNote)}</p>
        </div>
      </div>
    </div>

    <div class="hero-metrics" aria-label="Ключевые показатели">
      ${metricsHtml}
    </div>
  `;

  section.addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.getAttribute('data-action');
    if (action === 'primary-cta' && onPrimaryCta) onPrimaryCta();
    if (action === 'quick-contact' && onQuickContact) onQuickContact();
    if (action === 'open-cart' && onOpenCart) onOpenCart();
  });

  return section;
}
