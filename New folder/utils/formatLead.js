import { formatUtmLine } from './utm.js';

/**
 * Форматирует сумму в рублях (например: "5 400 ₽").
 */
export function formatPrice(amount, { nonBreaking = false } = {}) {
  const num = Math.max(0, Math.round(Number(amount) || 0));
  const formatted = num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, nonBreaking ? '\u00A0' : ' ');
  return `${formatted}${nonBreaking ? '\u00A0' : ' '}₽`;
}

/**
 * Единый источник правды для расчёта корзины, доставки и самовывоза.
 * Используется в корзине, форме заявки, тексте WhatsApp и JSON-вебхуке,
 * что полностью исключает расхождения в суммах.
 */
export function calculateOrderTotals(items = [], deliveryConfig = {}, fulfillmentMethod = 'delivery') {
  const safeItems = Array.isArray(items)
    ? items.filter((item) => item && Number(item.qty) > 0 && Number(item.price) >= 0)
    : [];

  const itemsCount = safeItems.reduce((sum, item) => sum + Number(item.qty), 0);
  const subtotal = safeItems.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);

  const method = fulfillmentMethod === 'pickup' ? 'pickup' : 'delivery';
  const baseFee = Math.max(0, Number(deliveryConfig?.fee) || 0);
  const freeFrom = Math.max(0, Number(deliveryConfig?.freeFrom) || 0);

  let deliveryCost = 0;
  let isFreeDelivery = true;
  let remainingForFreeDelivery = 0;

  if (method === 'delivery' && subtotal > 0) {
    if (freeFrom > 0 && subtotal >= freeFrom) {
      deliveryCost = 0;
      isFreeDelivery = true;
      remainingForFreeDelivery = 0;
    } else {
      deliveryCost = baseFee;
      isFreeDelivery = baseFee === 0;
      remainingForFreeDelivery = freeFrom > 0 ? Math.max(0, freeFrom - subtotal) : 0;
    }
  } else if (method === 'delivery' && subtotal === 0) {
    deliveryCost = 0;
    isFreeDelivery = false;
    remainingForFreeDelivery = freeFrom;
  }

  return {
    items: safeItems,
    itemsCount,
    subtotal,
    fulfillmentMethod: method,
    deliveryCost,
    isFreeDelivery,
    freeFrom,
    remainingForFreeDelivery,
    total: subtotal + deliveryCost,
  };
}

/**
 * Расчёт ориентировочного диапазона стоимости по ответам квиза.
 */
export function calculateQuizEstimate(quizConfig, answers = {}) {
  if (!quizConfig) return { min: 0, max: 0 };

  let base = Number(quizConfig.basePrice) || 0;
  for (const step of quizConfig.steps || []) {
    const selectedValue = answers[step.id];
    if (!selectedValue) continue;
    const option = (step.options || []).find((opt) => opt.value === selectedValue);
    if (option && Number.isFinite(Number(option.priceAdd))) {
      base += Number(option.priceAdd);
    }
  }

  const spread = Number(quizConfig.spreadRatio) || 0.12;
  const min = Math.round(base / 1000) * 1000;
  const max = Math.round((base * (1 + spread)) / 1000) * 1000;

  return { min, max };
}

/**
 * Формирует структурированный текст заявки для WhatsApp и копирования.
 */
export function formatLeadMessage({
  niche,
  items = [],
  fulfillmentMethod = 'delivery',
  bookingServices = [],
  bookingSlot = '',
  quizAnswers = {},
  customer = {},
  utm = null,
}) {
  const lines = [];
  const leadType = niche?.leadType || 'Заявка';

  lines.push(`${niche?.brand || 'Заявка'} — ${leadType}`);
  lines.push('');

  if (niche?.mode === 'shop') {
    const totals = calculateOrderTotals(items, niche.delivery, fulfillmentMethod);
    lines.push('Состав заказа:');
    for (const item of totals.items) {
      const lineSum = Number(item.price) * Number(item.qty);
      lines.push(`• ${item.title} × ${item.qty} — ${formatPrice(lineSum)}`);
    }
    lines.push('');
    lines.push(`Сумма товаров: ${formatPrice(totals.subtotal)}`);

    if (totals.fulfillmentMethod === 'pickup') {
      lines.push(`Способ получения: Самовывоз (${niche.address})`);
      lines.push('Доставка: 0 ₽ (самовывоз)');
    } else {
      lines.push('Способ получения: Доставка');
      lines.push(
        totals.isFreeDelivery
          ? 'Доставка: Бесплатно'
          : `Доставка: ${formatPrice(totals.deliveryCost)}`
      );
    }

    lines.push(`Итого к оплате: ${formatPrice(totals.total)}`);
  } else if (niche?.mode === 'booking') {
    if (bookingServices.length > 0) {
      const total = bookingServices.reduce((sum, s) => sum + Number(s.price || 0), 0);
      lines.push('Выбранные услуги:');
      for (const service of bookingServices) {
        const dur = service.duration ? ` (${service.duration})` : '';
        lines.push(`• ${service.title}${dur} — ${formatPrice(service.price)}`);
      }
      lines.push(`Итого: ${formatPrice(total)}`);
    } else {
      lines.push('Запрос: Консультация и подбор процедуры');
    }

    if (bookingSlot) {
      lines.push(`Удобное время: ${bookingSlot}`);
    }
  } else if (niche?.mode === 'quiz') {
    const steps = niche.quiz?.steps || [];
    lines.push('Ответы на квиз:');
    steps.forEach((step, idx) => {
      const ans = quizAnswers[step.id] || 'Не указано';
      lines.push(`${idx + 1}. ${step.title} — ${ans}`);
    });
    const estimate = calculateQuizEstimate(niche.quiz, quizAnswers);
    if (estimate.min > 0) {
      lines.push('');
      lines.push(`Ориентировочный расчёт: ${formatPrice(estimate.min)} – ${formatPrice(estimate.max)}`);
    }
  }

  lines.push('');
  lines.push('Контакты клиента:');
  lines.push(`Имя: ${customer.name?.trim() || 'Не указано'}`);
  lines.push(`Телефон: ${customer.phone?.trim() || 'Не указан'}`);

  if (niche?.mode === 'shop' && fulfillmentMethod === 'delivery' && customer.address?.trim()) {
    lines.push(`Адрес доставки: ${customer.address.trim()}`);
  }

  if (customer.comment?.trim()) {
    lines.push(`Комментарий: ${customer.comment.trim()}`);
  }

  const utmLine = formatUtmLine(utm);
  if (utmLine) {
    lines.push('');
    lines.push(utmLine);
  }

  return lines.join('\n');
}

/**
 * Собирает ссылку https://wa.me/{phone}?text={encoded}
 */
export function buildWhatsAppUrl(whatsapp, message) {
  const digits = String(whatsapp || '').replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/**
 * Формирует структурированный JSON-payload для отправки на webhookUrl.
 */
export function buildLeadPayload({
  niche,
  items = [],
  fulfillmentMethod = 'delivery',
  bookingServices = [],
  bookingSlot = '',
  quizAnswers = {},
  customer = {},
  utm = null,
  message = '',
}) {
  const payload = {
    createdAt: new Date().toISOString(),
    nicheId: niche?.id,
    brand: niche?.brand,
    mode: niche?.mode,
    leadType: niche?.leadType,
    customer: {
      name: customer.name?.trim() || '',
      phone: customer.phone?.trim() || '',
      address:
        niche?.mode === 'shop' && fulfillmentMethod === 'delivery'
          ? customer.address?.trim() || ''
          : '',
      comment: customer.comment?.trim() || '',
    },
    utm: utm || null,
    pageUrl: typeof window !== 'undefined' ? window.location.href : '',
    message,
  };

  if (niche?.mode === 'shop') {
    const totals = calculateOrderTotals(items, niche.delivery, fulfillmentMethod);
    payload.order = {
      items: totals.items.map((item) => ({
        id: item.id,
        title: item.title,
        qty: item.qty,
        price: item.price,
        lineTotal: item.price * item.qty,
      })),
      fulfillmentMethod: totals.fulfillmentMethod,
      subtotal: totals.subtotal,
      deliveryCost: totals.deliveryCost,
      total: totals.total,
    };
  } else if (niche?.mode === 'booking') {
    payload.booking = {
      services: bookingServices.map((s) => ({
        id: s.id,
        title: s.title,
        duration: s.duration,
        price: s.price,
      })),
      total: bookingServices.reduce((sum, s) => sum + Number(s.price || 0), 0),
      preferredSlot: bookingSlot || '',
    };
  } else if (niche?.mode === 'quiz') {
    payload.quiz = {
      answers: { ...quizAnswers },
      estimate: calculateQuizEstimate(niche.quiz, quizAnswers),
    };
  }

  return payload;
}

/**
 * Параллельная отправка JSON-заявки на вебхук в try/catch.
 * Никогда не бросает исключение и не блокирует открытие WhatsApp.
 */
export async function sendLeadWebhook(webhookUrl, payload, fetchImpl = typeof fetch !== 'undefined' ? fetch : null) {
  if (!webhookUrl || typeof webhookUrl !== 'string' || !webhookUrl.trim()) {
    return { skipped: true, ok: false };
  }
  if (typeof fetchImpl !== 'function') {
    return { skipped: false, ok: false, error: 'fetch unavailable' };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 6000) : null;

  try {
    const response = await fetchImpl(webhookUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
      signal: controller?.signal,
    });

    return {
      skipped: false,
      ok: response.ok,
      status: response.status,
    };
  } catch (error) {
    return {
      skipped: false,
      ok: false,
      error: error?.message || 'Webhook request failed',
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
