import { escapeHtml, ICONS } from './icons.js';
import { renderCardVisual } from './VisualArt.js';
import { formatPrice } from '../utils/formatLead.js';

/**
 * Список услуг для ниши типа "booking" (Запись).
 */
export function renderServiceList({
  niche,
  activeCategory,
  selectedIds,
  selectedSlot,
  onSelectCategory,
  onToggleService,
  onOpenDetail,
  onSelectSlot,
}) {
  const section = document.createElement('section');
  section.className = 'content-section';
  section.id = 'niche-main-section';

  const categories = niche.categories || [];
  const services = (niche.services || []).filter(
    (s) => !activeCategory || activeCategory === 'Все' || s.category === activeCategory
  );

  const catsHtml = categories
    .map((cat) => {
      const active = cat === activeCategory;
      return `<button type="button" class="filter-chip ${active ? 'is-active' : ''}" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
    })
    .join('');

  const cardsHtml = services
    .map((service) => {
      const isSelected = selectedIds.includes(service.id);
      return `
        <article class="item-card ${isSelected ? 'is-selected' : ''}" data-open-detail="${escapeHtml(service.id)}">
          <div class="item-card__media">
            ${renderCardVisual(service)}
            ${service.badge ? `<span class="item-badge">${escapeHtml(service.badge)}</span>` : ''}
          </div>
          <div class="item-card__body">
            <div class="item-card__meta">
              <span>${escapeHtml(service.category)}</span>
              <span class="meta-dot">·</span>
              <span class="meta-inline">${ICONS.clock} ${escapeHtml(service.duration)}</span>
            </div>
            <h3 class="item-card__title">${escapeHtml(service.title)}</h3>
            <p class="item-card__desc">${escapeHtml(service.shortDesc)}</p>
            <div class="item-card__footer">
              <span class="item-price">${escapeHtml(formatPrice(service.price, { nonBreaking: true }))}</span>
              <button
                type="button"
                class="btn-select ${isSelected ? 'is-selected' : ''}"
                data-toggle-service="${escapeHtml(service.id)}"
                aria-pressed="${isSelected ? 'true' : 'false'}"
              >
                ${isSelected ? `${ICONS.check}<span>Выбрано</span>` : `${ICONS.plus}<span>Выбрать</span>`}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  const slotsHtml = (niche.bookingSlots || [])
    .map((slot) => {
      const active = slot === selectedSlot;
      return `<button type="button" class="slot-chip ${active ? 'is-active' : ''}" data-slot="${escapeHtml(slot)}">${escapeHtml(slot)}</button>`;
    })
    .join('');

  section.innerHTML = `
    <div class="section-head">
      <h2 class="section-title">Процедуры и стоимость</h2>
      <p class="section-sub">Нажмите на карточку, чтобы увидеть детали протокола</p>
    </div>

    ${categories.length > 1 ? `<div class="filter-row" role="tablist">${catsHtml}</div>` : ''}

    <div class="card-stack">${cardsHtml}</div>

    ${
      slotsHtml
        ? `
      <div class="slot-block">
        <div class="slot-block__label">Предпочтительное время визита</div>
        <div class="slot-row">${slotsHtml}</div>
      </div>
    `
        : ''
    }
  `;

  section.addEventListener('click', (event) => {
    const catBtn = event.target.closest('[data-category]');
    if (catBtn) {
      onSelectCategory(catBtn.getAttribute('data-category'));
      return;
    }

    const toggleBtn = event.target.closest('[data-toggle-service]');
    if (toggleBtn) {
      event.stopPropagation();
      onToggleService(toggleBtn.getAttribute('data-toggle-service'));
      return;
    }

    const slotBtn = event.target.closest('[data-slot]');
    if (slotBtn) {
      const val = slotBtn.getAttribute('data-slot');
      onSelectSlot(val === selectedSlot ? '' : val);
      return;
    }

    const card = event.target.closest('[data-open-detail]');
    if (card) {
      onOpenDetail(card.getAttribute('data-open-detail'));
    }
  });

  return section;
}
