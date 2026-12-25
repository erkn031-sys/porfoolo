import { escapeHtml, ICONS } from './icons.js';
import { formatPrice } from '../utils/formatLead.js';

/**
 * Нижняя плавающая панель действий (корзина для shop / выбранные услуги для booking).
 */
export function renderFloatingCartBar({ niche, count, total, onClick }) {
  if (count <= 0) return null;

  const bar = document.createElement('div');
  bar.className = 'floating-bar-wrap';

  const label =
    niche.mode === 'shop'
      ? `Корзина · ${count} ${pluralizeItems(count)}`
      : `Выбрано · ${count} ${pluralizeServices(count)}`;

  const actionText = niche.mode === 'shop' ? 'Оформить' : 'Записаться';

  bar.innerHTML = `
    <button type="button" class="floating-bar" data-action="open-bar">
      <span class="floating-bar__left">
        <span class="floating-bar__count">${count}</span>
        <span class="floating-bar__info">
          <span class="floating-bar__label">${escapeHtml(label)}</span>
          <strong class="floating-bar__total">${escapeHtml(formatPrice(total, { nonBreaking: true }))}</strong>
        </span>
      </span>
      <span class="floating-bar__cta">
        <span>${escapeHtml(actionText)}</span>
        ${ICONS.arrowRight}
      </span>
    </button>
  `;

  bar.querySelector('[data-action="open-bar"]').addEventListener('click', onClick);
  return bar;
}

function pluralizeItems(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'товар';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'товара';
  return 'товаров';
}

function pluralizeServices(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'услуга';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'услуги';
  return 'услуг';
}
