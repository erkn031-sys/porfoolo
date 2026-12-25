import test from 'node:test';
import assert from 'node:assert/strict';

import { NICHES, getNicheById } from '../data/niches.js';
import {
  buildLeadPayload,
  buildWhatsAppUrl,
  calculateOrderTotals,
  calculateQuizEstimate,
  formatLeadMessage,
  sendLeadWebhook,
} from '../utils/formatLead.js';
import { formatUtmLine, getStoredUtm, getUrlFlags, initUtm } from '../utils/utm.js';
import { loadNicheState, saveNicheState } from '../utils/storage.js';
import { formatRuPhone, isValidRuPhone } from '../utils/phone.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

test('calculateOrderTotals: доставка платная ниже порога, бесплатная от порога, самовывоз всегда 0 ₽', () => {
  const delivery = { fee: 550, freeFrom: 6000 };

  const below = calculateOrderTotals([{ id: 'a', title: 'Букет', price: 3900, qty: 1 }], delivery, 'delivery');
  assert.equal(below.subtotal, 3900);
  assert.equal(below.deliveryCost, 550);
  assert.equal(below.total, 4450);
  assert.equal(below.isFreeDelivery, false);
  assert.equal(below.remainingForFreeDelivery, 2100);

  const above = calculateOrderTotals([{ id: 'a', title: 'Букет', price: 3900, qty: 2 }], delivery, 'delivery');
  assert.equal(above.subtotal, 7800);
  assert.equal(above.deliveryCost, 0);
  assert.equal(above.total, 7800);
  assert.equal(above.isFreeDelivery, true);
  assert.equal(above.remainingForFreeDelivery, 0);

  const pickup = calculateOrderTotals([{ id: 'a', title: 'Букет', price: 3900, qty: 1 }], delivery, 'pickup');
  assert.equal(pickup.subtotal, 3900);
  assert.equal(pickup.deliveryCost, 0);
  assert.equal(pickup.total, 3900);
  assert.equal(pickup.fulfillmentMethod, 'pickup');
});

test('UTM сохраняется в sessionStorage и корректно форматируется в Источник', () => {
  const session = createMemoryStorage();

  const utm = initUtm('?showcase=1&utm_source=instagram&utm_campaign=demo&debug=1', session);
  assert.deepEqual(utm, { utm_source: 'instagram', utm_campaign: 'demo' });

  // Повторный вызов без UTM в URL должен вернуть сохранённые метки из sessionStorage
  const restored = initUtm('?niche=flowers', session);
  assert.deepEqual(restored, { utm_source: 'instagram', utm_campaign: 'demo' });
  assert.equal(formatUtmLine(getStoredUtm(session)), 'Источник: instagram / demo');

  const flags = getUrlFlags('?showcase=1&utm_source=instagram&utm_campaign=demo&debug=1&niche=quiz');
  assert.equal(flags.showcase, true);
  assert.equal(flags.debug, true);
  assert.equal(flags.niche, 'quiz');
});

test('formatLeadMessage: Заказ с доставкой + UTM и без UTM при самовывозе', () => {
  const niche = getNicheById('flowers');
  const items = [{ ...niche.products[2], qty: 1 }]; // 3900 ₽

  const msgDelivery = formatLeadMessage({
    niche,
    items,
    fulfillmentMethod: 'delivery',
    customer: {
      name: 'Мария',
      phone: '+7 (999) 123-45-67',
      address: 'Невский пр., 10, кв 5',
      comment: 'Позвонить за 15 мин',
    },
    utm: { utm_source: 'instagram', utm_campaign: 'demo' },
  });

  assert.match(msgDelivery, /BOTANICA — Заказ/);
  assert.match(msgDelivery, /Доставка: 550 ₽/);
  assert.match(msgDelivery, /Итого к оплате: 4 450 ₽/);
  assert.match(msgDelivery, /Адрес доставки: Невский пр\., 10, кв 5/);
  assert.match(msgDelivery, /Источник: instagram \/ demo$/);

  const waUrl = buildWhatsAppUrl(niche.whatsapp, msgDelivery);
  assert.ok(waUrl.startsWith(`https://wa.me/${niche.whatsapp}?text=`));
  assert.equal(decodeURIComponent(waUrl.split('?text=')[1]), msgDelivery);

  const msgPickup = formatLeadMessage({
    niche,
    items,
    fulfillmentMethod: 'pickup',
    customer: {
      name: 'Мария',
      phone: '+7 (999) 123-45-67',
      address: 'Не должно попасть',
      comment: '',
    },
    utm: null,
  });

  assert.match(msgPickup, /Способ получения: Самовывоз/);
  assert.match(msgPickup, /Итого к оплате: 3 900 ₽/);
  assert.doesNotMatch(msgPickup, /Адрес доставки:/);
  assert.doesNotMatch(msgPickup, /Источник:/);
});

test('formatLeadMessage: Запись и Расчёт по квизу', () => {
  const beauty = getNicheById('beauty');
  const bookingMsg = formatLeadMessage({
    niche: beauty,
    bookingServices: [beauty.services[0]],
    bookingSlot: 'Завтра утром',
    customer: { name: 'Елена', phone: '+7 (901) 555-44-33' },
    utm: { utm_source: 'vk', utm_campaign: 'spring' },
  });
  assert.match(bookingMsg, /LUMIÈRE — Запись/);
  assert.match(bookingMsg, /HydraFacial Signature/);
  assert.match(bookingMsg, /Удобное время: Завтра утром/);
  assert.match(bookingMsg, /Источник: vk \/ spring$/);

  const kitchens = getNicheById('kitchens');
  const answers = {
    layout: 'Угловая (Г-образная)',
    size: '2.5 – 4 м',
    facade: 'Эмаль МДФ',
    timeline: 'Через 1–3 месяца',
  };
  const estimate = calculateQuizEstimate(kitchens.quiz, answers);
  assert.ok(estimate.min > 0 && estimate.max > estimate.min);

  const quizMsg = formatLeadMessage({
    niche: kitchens,
    quizAnswers: answers,
    customer: { name: 'Дмитрий', phone: '+7 (916) 222-33-44' },
    utm: null,
  });
  assert.match(quizMsg, /MONOLITH — Расчёт по квизу/);
  assert.match(quizMsg, /Угловая \(Г-образная\)/);
  assert.match(quizMsg, /Ориентировочный расчёт:/);
});

test('sendLeadWebhook: не падает при ошибке сети и отправляет JSON при наличии URL', async () => {
  const skipped = await sendLeadWebhook('', { ok: true });
  assert.equal(skipped.skipped, true);

  let receivedBody = null;
  const okRes = await sendLeadWebhook(
    'https://example.com/hook',
    buildLeadPayload({
      niche: NICHES.beauty,
      bookingServices: [],
      customer: { name: 'Анна', phone: '+7 (999) 111-22-33' },
    }),
    async (_url, opts) => {
      receivedBody = JSON.parse(opts.body);
      return { ok: true, status: 200 };
    }
  );
  assert.equal(okRes.ok, true);
  assert.equal(receivedBody.brand, 'LUMIÈRE');

  const failRes = await sendLeadWebhook('https://example.com/broken', { a: 1 }, async () => {
    throw new Error('Network down');
  });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.error, 'Network down');
});

test('localStorage изолирован отдельно для каждой ниши', () => {
  const ls = createMemoryStorage();
  saveNicheState('flowers', 'cart', { items: { 'peony-silk': 2 }, fulfillmentMethod: 'delivery' }, ls);
  saveNicheState('kitchens', 'quiz', { stepIndex: 2, answers: { layout: 'Прямая' } }, ls);

  assert.deepEqual(loadNicheState('flowers', 'cart', null, ls), {
    items: { 'peony-silk': 2 },
    fulfillmentMethod: 'delivery',
  });
  assert.equal(loadNicheState('beauty', 'cart', null, ls), null);
  assert.deepEqual(loadNicheState('kitchens', 'quiz', null, ls), {
    stepIndex: 2,
    answers: { layout: 'Прямая' },
  });
});

test('Маска телефона +7 корректно форматирует и валидирует номер', () => {
  assert.equal(formatRuPhone('89991234567'), '+7 (999) 123-45-67');
  assert.equal(formatRuPhone('9991234567'), '+7 (999) 123-45-67');
  assert.equal(isValidRuPhone('+7 (999) 123-45-67'), true);
  assert.equal(isValidRuPhone('+7 (999) 123'), false);
});
