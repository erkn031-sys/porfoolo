import { escapeHtml, ICONS } from './icons.js';
import { renderCardVisual } from './VisualArt.js';
import { formatPrice } from '../utils/formatLead.js';

/**
 * Каталог товаров для ниши типа "shop" (Заказ с корзиной и доставкой/самовывозом).
 */
export function renderProductCatalog({
  niche,
  activeCategory,
  cartMap,
  onSelectCategory,
  onChangeQty,
  onOpenDetail,
}) {
  const section = document.createElement('section');
  section.className = 'content-section';
  section.id = 'niche-main-section';

  const categories = niche.categories || [];
  const products = (niche.products || []).filter(
    (p) => !activeCategory || activeCategory === 'Все' || p.category === activeCategory
  );

  const catsHtml = categories
    .map((cat) => {
      const active = cat === activeCategory;
      return `<button type="button" class="filter-chip ${active ? 'is-active' : ''}" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
    })
    .join('');

  const cardsHtml = products
    .map((product) => {
      const qty = Number(cartMap[product.id] || 0);
      return `
        <article class="item-card ${qty > 0 ? 'is-selected' : ''}" data-open-detail="${escapeHtml(product.id)}">
          <div class="item-card__media">
            ${renderCardVisual(product)}
            ${product.badge ? `<span class="item-badge">${escapeHtml(product.badge)}</span>` : ''}
          </div>
          <div class="item-card__body">
            <div class="item-card__meta">
              <span>${escapeHtml(product.category)}</span>
              ${product.specs ? `<span class="meta-dot">·</span><span>${escapeHtml(product.specs)}</span>` : ''}
            </div>
            <h3 class="item-card__title">${escapeHtml(product.title)}</h3>
            <p class="item-card__desc">${escapeHtml(product.shortDesc)}</p>
            <div class="item-card__footer">
              <span class="item-price">${escapeHtml(formatPrice(product.price, { nonBreaking: true }))}</span>
              ${
                qty > 0
                  ? `
                <div class="qty-stepper" data-stepper="${escapeHtml(product.id)}">
                  <button type="button" class="qty-btn" data-qty-delta="-1" data-product-id="${escapeHtml(product.id)}" aria-label="Уменьшить количество">${ICONS.minus}</button>
                  <span class="qty-val">${qty}</span>
                  <button type="button" class="qty-btn" data-qty-delta="1" data-product-id="${escapeHtml(product.id)}" aria-label="Увеличить количество">${ICONS.plus}</button>
                </div>
              `
                  : `
                <button type="button" class="btn-select" data-qty-delta="1" data-product-id="${escapeHtml(product.id)}">
                  ${ICONS.plus}<span>В корзину</span>
                </button>
              `
              }
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  const deliveryNote = niche.delivery
    ? `Доставка ${escapeHtml(formatPrice(niche.delivery.fee, { nonBreaking: true }))} · Бесплатно от ${escapeHtml(
        formatPrice(niche.delivery.freeFrom, { nonBreaking: true })
      )} · Самовывоз 0 ₽`
    : '';

  section.innerHTML = `
    <div class="section-head">
      <h2 class="section-title">Коллекция</h2>
      ${deliveryNote ? `<p class="section-sub">${deliveryNote}</p>` : ''}
    </div>

    ${categories.length > 1 ? `<div class="filter-row" role="tablist">${catsHtml}</div>` : ''}

    <div class="card-stack">${cardsHtml}</div>
  `;

  section.addEventListener('click', (event) => {
    const catBtn = event.target.closest('[data-category]');
    if (catBtn) {
      onSelectCategory(catBtn.getAttribute('data-category'));
      return;
    }

    const qtyBtn = event.target.closest('[data-qty-delta]');
    if (qtyBtn) {
      event.stopPropagation();
      const id = qtyBtn.getAttribute('data-product-id');
      const delta = Number(qtyBtn.getAttribute('data-qty-delta'));
      onChangeQty(id, delta);
      return;
    }

    const card = event.target.closest('[data-open-detail]');
    if (card) {
      onOpenDetail(card.getAttribute('data-open-detail'));
    }
  });

  return section;
}
