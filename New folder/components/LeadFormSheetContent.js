import { escapeHtml, ICONS } from './icons.js';
import {
  buildLeadPayload,
  buildWhatsAppUrl,
  calculateOrderTotals,
  calculateQuizEstimate,
  formatLeadMessage,
  formatPrice,
  sendLeadWebhook,
} from '../utils/formatLead.js';
import { attachPhoneMask, isValidRuPhone } from '../utils/phone.js';
import { formatUtmLine, getStoredUtm } from '../utils/utm.js';
import { trackEvent } from '../utils/analytics.js';

/**
 * Копирование текста в буфер с запасным механизмом для iOS/in-app WebView.
 */
async function copyTextSafe(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Переходим к fallback
    }
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Монтирует форму заявки внутри BottomSheet без пересоздания инпутов при переключении доставки,
 * чтобы мобильная клавиатура и фокус оставались стабильными.
 */
export function mountLeadFormSheet({
  bodyEl,
  setTitle,
  setFooter,
  niche,
  getItems,
  getFulfillmentMethod,
  onSetFulfillment,
  getBookingServices,
  getBookingSlot,
  onSelectBookingSlot,
  getQuizAnswers,
  onClose,
  showToast,
}) {
  const utm = getStoredUtm();
  const utmLine = formatUtmLine(utm);

  const formDraft = {
    name: '',
    phone: '',
    address: '',
    comment: '',
  };

  function getCurrentLeadData() {
    const items = getItems();
    const fulfillmentMethod = getFulfillmentMethod();
    const bookingServices = getBookingServices();
    const bookingSlot = getBookingSlot();
    const quizAnswers = getQuizAnswers();

    const message = formatLeadMessage({
      niche,
      items,
      fulfillmentMethod,
      bookingServices,
      bookingSlot,
      quizAnswers,
      customer: formDraft,
      utm,
    });

    const payload = buildLeadPayload({
      niche,
      items,
      fulfillmentMethod,
      bookingServices,
      bookingSlot,
      quizAnswers,
      customer: formDraft,
      utm,
      message,
    });

    const waUrl = buildWhatsAppUrl(niche.whatsapp, message);
    return { message, payload, waUrl, items, fulfillmentMethod, bookingServices, bookingSlot, quizAnswers };
  }

  function renderSummaryHtml() {
    if (niche.mode === 'shop') {
      const items = getItems();
      const fulfillmentMethod = getFulfillmentMethod();
      const totals = calculateOrderTotals(items, niche.delivery, fulfillmentMethod);
      const list = totals.items
        .map(
          (i) =>
            `<div class="recap-line"><span>${escapeHtml(i.title)} × ${i.qty}</span><span>${escapeHtml(
              formatPrice(i.price * i.qty, { nonBreaking: true })
            )}</span></div>`
        )
        .join('');

      return `
        <div class="recap-card">
          <div class="recap-card__head">
            <span>Ваш заказ</span>
            <strong>${escapeHtml(formatPrice(totals.total, { nonBreaking: true }))}</strong>
          </div>
          <div class="recap-lines">
            ${list}
            <div class="recap-line recap-line--muted">
              <span>${fulfillmentMethod === 'pickup' ? 'Самовывоз' : 'Доставка'}</span>
              <span>${
                totals.deliveryCost === 0
                  ? 'Бесплатно'
                  : escapeHtml(formatPrice(totals.deliveryCost, { nonBreaking: true }))
              }</span>
            </div>
          </div>
        </div>
      `;
    }

    if (niche.mode === 'booking') {
      const services = getBookingServices();
      const total = services.reduce((s, item) => s + Number(item.price || 0), 0);
      if (services.length === 0) {
        return `
          <div class="recap-card">
            <div class="recap-card__head">
              <span>Консультация и подбор процедуры</span>
            </div>
            <p class="recap-empty-note">Врач поможет выбрать оптимальный протокол и озвучит точную стоимость.</p>
          </div>
        `;
      }
      const list = services
        .map(
          (s) =>
            `<div class="recap-line"><span>${escapeHtml(s.title)}</span><span>${escapeHtml(
              formatPrice(s.price, { nonBreaking: true })
            )}</span></div>`
        )
        .join('');

      return `
        <div class="recap-card">
          <div class="recap-card__head">
            <span>Выбранные услуги (${services.length})</span>
            <strong>${escapeHtml(formatPrice(total, { nonBreaking: true }))}</strong>
          </div>
          <div class="recap-lines">${list}</div>
        </div>
      `;
    }

    const answers = getQuizAnswers();
    const estimate = calculateQuizEstimate(niche.quiz, answers);
    const steps = niche.quiz?.steps || [];
    const list = steps
      .map(
        (step) =>
          `<div class="recap-line"><span>${escapeHtml(step.title)}</span><strong>${escapeHtml(
            answers[step.id] || '—'
          )}</strong></div>`
      )
      .join('');

    return `
      <div class="recap-card">
        <div class="recap-card__head">
          <span>Расчёт по квизу</span>
          <strong>${escapeHtml(formatPrice(estimate.min, { nonBreaking: true }))} – ${escapeHtml(
      formatPrice(estimate.max, { nonBreaking: true })
    )}</strong>
        </div>
        <div class="recap-lines">${list}</div>
      </div>
    `;
  }

  const initialFulfillment = getFulfillmentMethod();
  const isShop = niche.mode === 'shop';
  const showAddressInitially = isShop && initialFulfillment === 'delivery';

  const bookingSlotsHtml =
    niche.mode === 'booking' && niche.bookingSlots?.length
      ? `
      <div class="form-field">
        <label class="form-label">Удобное время визита</label>
        <div class="slot-row slot-row--compact" id="lead-slot-row">
          ${niche.bookingSlots
            .map((slot) => {
              const active = slot === getBookingSlot();
              return `<button type="button" class="slot-chip ${active ? 'is-active' : ''}" data-lead-slot="${escapeHtml(
                slot
              )}">${escapeHtml(slot)}</button>`;
            })
            .join('')}
        </div>
      </div>
    `
      : '';

  bodyEl.innerHTML = `
    <form class="lead-form" id="lead-form" novalidate>
      <div id="lead-recap-slot">${renderSummaryHtml()}</div>

      ${
        isShop
          ? `
        <div class="form-field">
          <label class="form-label">Способ получения</label>
          <div class="segmented" id="lead-fulfillment" role="radiogroup" aria-label="Способ получения">
            <button type="button" class="segmented__btn ${
              initialFulfillment === 'delivery' ? 'is-active' : ''
            }" data-fulfillment="delivery" role="radio" aria-checked="${
              initialFulfillment === 'delivery'
            }">
              ${ICONS.truck}<span>Доставка</span>
            </button>
            <button type="button" class="segmented__btn ${
              initialFulfillment === 'pickup' ? 'is-active' : ''
            }" data-fulfillment="pickup" role="radio" aria-checked="${
              initialFulfillment === 'pickup'
            }">
              ${ICONS.store}<span>Самовывоз · 0 ₽</span>
            </button>
          </div>
          <p class="field-hint" id="lead-pickup-hint" ${initialFulfillment === 'pickup' ? '' : 'hidden'}>
            Адрес самовывоза: ${escapeHtml(niche.address)}
          </p>
        </div>
      `
          : ''
      }

      ${bookingSlotsHtml}

      <div class="form-field">
        <label class="form-label" for="lead-name">Ваше имя <span class="req">*</span></label>
        <input
          id="lead-name"
          name="name"
          type="text"
          class="form-input"
          placeholder="Анна"
          autocomplete="name"
          enterkeyhint="next"
          required
        />
        <span class="field-error" data-error-for="name"></span>
      </div>

      <div class="form-field">
        <label class="form-label" for="lead-phone">Телефон (WhatsApp) <span class="req">*</span></label>
        <input
          id="lead-phone"
          name="phone"
          type="tel"
          inputmode="tel"
          class="form-input"
          placeholder="+7 (999) 123-45-67"
          autocomplete="tel"
          enterkeyhint="${showAddressInitially ? 'next' : 'done'}"
          required
        />
        <span class="field-error" data-error-for="phone"></span>
      </div>

      <div class="form-field" id="lead-address-field" ${showAddressInitially ? '' : 'hidden'}>
        <label class="form-label" for="lead-address">Адрес доставки <span class="req">*</span></label>
        <input
          id="lead-address"
          name="address"
          type="text"
          class="form-input"
          placeholder="Улица, дом, подъезд, квартира"
          autocomplete="street-address"
          enterkeyhint="next"
          ${showAddressInitially ? 'required' : ''}
        />
        <span class="field-error" data-error-for="address"></span>
      </div>

      <div class="form-field">
        <label class="form-label" for="lead-comment">Комментарий <span class="opt">(необязательно)</span></label>
        <textarea
          id="lead-comment"
          name="comment"
          class="form-input form-textarea"
          rows="2"
          placeholder="${
            isShop
              ? 'Текст для открытки или пожелания курьеру'
              : 'Удобное время связи или вопросы'
          }"
        ></textarea>
      </div>

      ${
        utmLine
          ? `<div class="utm-note">${escapeHtml(utmLine)}</div>`
          : ''
      }
    </form>
  `;

  const footerWrap = document.createElement('div');
  footerWrap.className = 'lead-footer';
  footerWrap.innerHTML = `
    <button type="submit" form="lead-form" class="btn btn--primary btn--lg btn--full" id="lead-submit-btn">
      ${ICONS.whatsapp}
      <span>Отправить в WhatsApp</span>
    </button>
    <button type="button" class="btn btn--ghost btn--full btn--copy-fallback" id="lead-copy-btn">
      ${ICONS.copy}
      <span>Скопировать текст заявки</span>
    </button>
  `;
  setFooter(footerWrap);

  const formEl = bodyEl.querySelector('#lead-form');
  const recapSlot = bodyEl.querySelector('#lead-recap-slot');
  const nameInput = bodyEl.querySelector('#lead-name');
  const phoneInput = bodyEl.querySelector('#lead-phone');
  const addressField = bodyEl.querySelector('#lead-address-field');
  const addressInput = bodyEl.querySelector('#lead-address');
  const commentInput = bodyEl.querySelector('#lead-comment');
  const pickupHint = bodyEl.querySelector('#lead-pickup-hint');
  const copyBtn = footerWrap.querySelector('#lead-copy-btn');

  const detachPhoneMask = attachPhoneMask(phoneInput, (val) => {
    formDraft.phone = val;
    clearError('phone');
  });

  function setError(field, message) {
    const errEl = formEl.querySelector(`[data-error-for="${field}"]`);
    const input = formEl.querySelector(`[name="${field}"]`);
    if (errEl) errEl.textContent = message;
    if (input) input.classList.toggle('is-invalid', Boolean(message));
  }

  function clearError(field) {
    setError(field, '');
  }

  nameInput.addEventListener('input', () => {
    formDraft.name = nameInput.value;
    clearError('name');
  });

  addressInput.addEventListener('input', () => {
    formDraft.address = addressInput.value;
    clearError('address');
  });

  commentInput.addEventListener('input', () => {
    formDraft.comment = commentInput.value;
  });

  // Переключение Доставка / Самовывоз без перерендера полей формы
  const fulfillmentEl = bodyEl.querySelector('#lead-fulfillment');
  if (fulfillmentEl) {
    fulfillmentEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-fulfillment]');
      if (!btn) return;
      const next = btn.getAttribute('data-fulfillment');
      if (!next || next === getFulfillmentMethod()) return;

      onSetFulfillment(next);
      fulfillmentEl.querySelectorAll('[data-fulfillment]').forEach((el) => {
        const active = el.getAttribute('data-fulfillment') === next;
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-checked', String(active));
      });

      const needsAddress = next === 'delivery';
      addressField.hidden = !needsAddress;
      addressInput.required = needsAddress;
      if (!needsAddress) clearError('address');
      if (pickupHint) pickupHint.hidden = needsAddress;

      recapSlot.innerHTML = renderSummaryHtml();
    });
  }

  // Переключение слота времени в форме записи
  const slotRowEl = bodyEl.querySelector('#lead-slot-row');
  if (slotRowEl) {
    slotRowEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-lead-slot]');
      if (!btn) return;
      const val = btn.getAttribute('data-lead-slot');
      const next = val === getBookingSlot() ? '' : val;
      onSelectBookingSlot(next);
      slotRowEl.querySelectorAll('[data-lead-slot]').forEach((el) => {
        el.classList.toggle('is-active', el.getAttribute('data-lead-slot') === next);
      });
    });
  }

  function validateForm() {
    let valid = true;
    let firstInvalid = null;

    if (!formDraft.name.trim() || formDraft.name.trim().length < 2) {
      setError('name', 'Введите ваше имя');
      valid = false;
      firstInvalid = firstInvalid || nameInput;
    } else {
      clearError('name');
    }

    if (!isValidRuPhone(formDraft.phone)) {
      setError('phone', 'Введите номер в формате +7 (XXX) XXX-XX-XX');
      valid = false;
      firstInvalid = firstInvalid || phoneInput;
    } else {
      clearError('phone');
    }

    const needsAddress = niche.mode === 'shop' && getFulfillmentMethod() === 'delivery';
    if (needsAddress && formDraft.address.trim().length < 5) {
      setError('address', 'Укажите адрес доставки');
      valid = false;
      firstInvalid = firstInvalid || addressInput;
    } else {
      clearError('address');
    }

    if (firstInvalid) {
      firstInvalid.focus();
      firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    return valid;
  }

  function renderConfirmationState({ message, waUrl }) {
    setTitle('Заявка сформирована', 'Отправьте сообщение в открывшемся окне WhatsApp');

    bodyEl.innerHTML = `
      <div class="lead-success">
        <div class="lead-success__badge">${ICONS.check}<span>Готово к отправке</span></div>
        <p class="lead-success__note">
          Если WhatsApp не открылся автоматически, нажмите кнопку ниже или скопируйте готовый текст заявки.
        </p>
        <pre class="lead-preview">${escapeHtml(message)}</pre>
      </div>
    `;

    const doneFooter = document.createElement('div');
    doneFooter.className = 'lead-footer';
    doneFooter.innerHTML = `
      <a class="btn btn--primary btn--lg btn--full" href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer">
        ${ICONS.whatsapp}
        <span>Открыть WhatsApp ещё раз</span>
      </a>
      <button type="button" class="btn btn--subtle btn--full" data-action="copy-final">
        ${ICONS.copy}
        <span>Скопировать текст заявки</span>
      </button>
      <button type="button" class="btn btn--ghost btn--full" data-action="done-close">
        Вернуться на сайт
      </button>
    `;

    doneFooter.querySelector('[data-action="copy-final"]').addEventListener('click', async (e) => {
      const ok = await copyTextSafe(message);
      trackEvent('lead_copy', { stage: 'post_submit', ok });
      if (ok) {
        const span = e.currentTarget.querySelector('span');
        if (span) span.textContent = 'Текст заявки скопирован';
        showToast('Текст заявки скопирован');
      } else {
        showToast('Не удалось скопировать — выделите текст выше');
      }
    });

    doneFooter.querySelector('[data-action="done-close"]').addEventListener('click', onClose);
    setFooter(doneFooter);
  }

  // Запасная кнопка «Скопировать текст заявки» прямо в форме
  copyBtn.addEventListener('click', async () => {
    const { message } = getCurrentLeadData();
    const ok = await copyTextSafe(message);
    trackEvent('lead_copy', { stage: 'form', ok });
    if (ok) {
      const label = copyBtn.querySelector('span');
      if (label) {
        label.textContent = 'Текст скопирован';
        setTimeout(() => {
          label.textContent = 'Скопировать текст заявки';
        }, 2200);
      }
      showToast('Текст заявки скопирован');
    } else {
      showToast('Не удалось скопировать текст');
    }
  });

  formEl.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validateForm()) return;

    const { message, payload, waUrl } = getCurrentLeadData();

    trackEvent('lead_submit', {
      leadType: niche.leadType,
      mode: niche.mode,
      hasUtm: Boolean(utmLine),
      hasWebhook: Boolean(niche.webhookUrl),
    });

    // Параллельная отправка JSON-заявки на webhookUrl (не блокирует WhatsApp)
    if (niche.webhookUrl) {
      sendLeadWebhook(niche.webhookUrl, payload).then((res) => {
        trackEvent(res.ok ? 'webhook_sent' : 'webhook_error', {
          status: res.status || null,
          error: res.error || null,
        });
      });
    }

    // Открытие WhatsApp строго синхронно внутри user gesture
    const popup = window.open(waUrl, '_blank', 'noopener,noreferrer');
    if (!popup) {
      window.location.href = waUrl;
    }

    renderConfirmationState({ message, waUrl });
  });

  return () => {
    detachPhoneMask();
  };
}
