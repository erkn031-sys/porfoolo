import { escapeHtml, ICONS } from './icons.js';
import { renderCardVisual } from './VisualArt.js';
import { formatPrice } from '../utils/formatLead.js';

/**
 * Контент нижней шторки деталей услуги или товара.
 */
export function renderDetailSheetContent({
  item,
  mode,
  isSelected,
  qty = 0,
  onPrimaryAction,
  onSecondaryAction,
}) {
  const container = document.createElement('div');
  container.className = 'detail-sheet';

  const includesHtml = (item.includes || [])
    .map((line) => `<li>${ICONS.check}<span>${escapeHtml(line)}</span></li>`)
    .join('');

  const metaLine =
    mode === 'booking'
      ? `${escapeHtml(item.category)} · ${escapeHtml(item.duration || '')}`
      : `${escapeHtml(item.category)}${item.specs ? ` · ${escapeHtml(item.specs)}` : ''}`;

  container.innerHTML = `
    <div class="detail-sheet__visual">
      ${renderCardVisual(item, { large: true })}
      ${item.badge ? `<span class="item-badge item-badge--lg">${escapeHtml(item.badge)}</span>` : ''}
    </div>

    <div class="detail-sheet__meta">${metaLine}</div>
    <p class="detail-sheet__desc">${escapeHtml(item.fullDesc || item.shortDesc)}</p>

    ${
      includesHtml
        ? `
      <div class="detail-sheet__block">
        <div class="detail-sheet__block-title">Что входит</div>
        <ul class="detail-checklist">${includesHtml}</ul>
      </div>
    `
        : ''
    }
  `;

  const footer = document.createElement('div');
  footer.className = 'detail-footer';

  if (mode === 'shop') {
    footer.innerHTML = `
      <div class="detail-footer__price-col">
        <span class="detail-footer__label">Стоимость</span>
        <strong class="detail-footer__price">${escapeHtml(formatPrice(item.price, { nonBreaking: true }))}</strong>
      </div>
      <div class="detail-footer__actions">
        <button type="button" class="btn btn--primary btn--lg" data-action="primary">
          ${qty > 0 ? `<span>Добавить ещё (в корзине ${qty})</span>` : `<span>В корзину</span>`}
        </button>
      </div>
    `;
  } else {
    footer.innerHTML = `
      <div class="detail-footer__price-col">
        <span class="detail-footer__label">Стоимость</span>
        <strong class="detail-footer__price">${escapeHtml(formatPrice(item.price, { nonBreaking: true }))}</strong>
      </div>
      <div class="detail-footer__actions">
        <button type="button" class="btn btn--primary btn--lg" data-action="primary">
          <span>${isSelected ? 'Перейти к записи' : 'Записаться'}</span>
          ${ICONS.arrowRight}
        </button>
      </div>
    `;
  }

  footer.querySelector('[data-action="primary"]').addEventListener('click', () => {
    onPrimaryAction(item);
  });

  if (onSecondaryAction) {
    // reserved for future secondary action
  }

  return { bodyNode: container, footerNode: footer };
}
