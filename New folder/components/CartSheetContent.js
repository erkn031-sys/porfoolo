import { escapeHtml, ICONS } from './icons.js';
import { calculateOrderTotals, formatPrice } from '../utils/formatLead.js';

/**
 * Контент нижней шторки корзины (shop).
 * Использует calculateOrderTotals — единый источник правды для доставки и самовывоза.
 */
export function mountCartSheet({
  bodyEl,
  setFooter,
  niche,
  getItems,
  getFulfillmentMethod,
  onChangeQty,
  onSetFulfillment,
  onProceedToCheckout,
  onClose,
}) {
  function render() {
    const items = getItems();
    const fulfillmentMethod = getFulfillmentMethod();
    const totals = calculateOrderTotals(items, niche.delivery, fulfillmentMethod);

    if (totals.itemsCount === 0) {
      bodyEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon">${ICONS.bag}</div>
          <p class="empty-state__title">Корзина пуста</p>
          <p class="empty-state__sub">Выберите понравившийся букет или композицию из коллекции.</p>
          <button type="button" class="btn btn--subtle" data-action="close-empty">Вернуться к каталогу</button>
        </div>
      `;
      setFooter(null);
      bodyEl.querySelector('[data-action="close-empty"]')?.addEventListener('click', onClose);
      return;
    }

    const freeFrom = totals.freeFrom;
    const freeBarPct =
      freeFrom > 0 ? Math.min(100, Math.round((totals.subtotal / freeFrom) * 100)) : 100;

    const freeBannerHtml =
      fulfillmentMethod === 'delivery' && freeFrom > 0
        ? totals.isFreeDelivery
          ? `<div class="delivery-banner is-free">${ICONS.check}<span>У вас бесплатная доставка</span></div>`
          : `
            <div class="delivery-banner">
              <div class="delivery-banner__text">
                До бесплатной доставки осталось <strong>${escapeHtml(
                  formatPrice(totals.remainingForFreeDelivery, { nonBreaking: true })
                )}</strong>
              </div>
              <div class="delivery-banner__track">
                <div class="delivery-banner__fill" style="width: ${freeBarPct}%"></div>
              </div>
            </div>
          `
        : '';

    const itemsHtml = totals.items
      .map(
        (item) => `
        <div class="cart-item">
          <div class="cart-item__info">
            <div class="cart-item__title">${escapeHtml(item.title)}</div>
            <div class="cart-item__unit">${escapeHtml(
              formatPrice(item.price, { nonBreaking: true })
            )} за шт.</div>
          </div>
          <div class="cart-item__controls">
            <div class="qty-stepper qty-stepper--sm">
              <button type="button" class="qty-btn" data-qty-delta="-1" data-product-id="${escapeHtml(
                item.id
              )}" aria-label="Уменьшить">${ICONS.minus}</button>
              <span class="qty-val">${item.qty}</span>
              <button type="button" class="qty-btn" data-qty-delta="1" data-product-id="${escapeHtml(
                item.id
              )}" aria-label="Увеличить">${ICONS.plus}</button>
            </div>
            <div class="cart-item__sum">${escapeHtml(
              formatPrice(item.price * item.qty, { nonBreaking: true })
            )}</div>
          </div>
        </div>
      `
      )
      .join('');

    bodyEl.innerHTML = `
      <div class="cart-sheet">
        <div class="segmented" role="radiogroup" aria-label="Способ получения">
          <button
            type="button"
            class="segmented__btn ${fulfillmentMethod === 'delivery' ? 'is-active' : ''}"
            data-fulfillment="delivery"
            aria-checked="${fulfillmentMethod === 'delivery'}"
            role="radio"
          >
            ${ICONS.truck}
            <span>Доставка</span>
          </button>
          <button
            type="button"
            class="segmented__btn ${fulfillmentMethod === 'pickup' ? 'is-active' : ''}"
            data-fulfillment="pickup"
            aria-checked="${fulfillmentMethod === 'pickup'}"
            role="radio"
          >
            ${ICONS.store}
            <span>Самовывоз · 0 ₽</span>
          </button>
        </div>

        ${
          fulfillmentMethod === 'pickup' && niche.delivery?.pickupNote
            ? `<div class="pickup-note">${ICONS.pin}<span>${escapeHtml(niche.delivery.pickupNote)}</span></div>`
            : ''
        }

        ${freeBannerHtml}

        <div class="cart-list">${itemsHtml}</div>

        <div class="totals-box">
          <div class="totals-row">
            <span>Товары (${totals.itemsCount})</span>
            <span>${escapeHtml(formatPrice(totals.subtotal, { nonBreaking: true }))}</span>
          </div>
          <div class="totals-row">
            <span>${fulfillmentMethod === 'pickup' ? 'Самовывоз' : 'Доставка'}</span>
            <span class="${totals.deliveryCost === 0 ? 'text-positive' : ''}">
              ${
                totals.deliveryCost === 0
                  ? 'Бесплатно'
                  : escapeHtml(formatPrice(totals.deliveryCost, { nonBreaking: true }))
              }
            </span>
          </div>
          <div class="totals-row totals-row--grand">
            <span>Итого</span>
            <strong>${escapeHtml(formatPrice(totals.total, { nonBreaking: true }))}</strong>
          </div>
        </div>
      </div>
    `;

    const footerWrap = document.createElement('div');
    footerWrap.innerHTML = `
      <button type="button" class="btn btn--primary btn--lg btn--full" data-action="checkout">
        <span>Оформить заказ · ${escapeHtml(formatPrice(totals.total, { nonBreaking: true }))}</span>
        ${ICONS.arrowRight}
      </button>
    `;
    footerWrap.querySelector('[data-action="checkout"]').addEventListener('click', onProceedToCheckout);
    setFooter(footerWrap);
  }

  const handleClick = (event) => {
    const qtyBtn = event.target.closest('[data-qty-delta]');
    if (qtyBtn) {
      const id = qtyBtn.getAttribute('data-product-id');
      const delta = Number(qtyBtn.getAttribute('data-qty-delta'));
      onChangeQty(id, delta);
      render();
      return;
    }

    const modeBtn = event.target.closest('[data-fulfillment]');
    if (modeBtn) {
      const next = modeBtn.getAttribute('data-fulfillment');
      if (next && next !== getFulfillmentMethod()) {
        onSetFulfillment(next);
        render();
      }
    }
  };

  bodyEl.addEventListener('click', handleClick);
  render();

  return () => {
    bodyEl.removeEventListener('click', handleClick);
  };
}
