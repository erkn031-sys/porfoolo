import { getNicheById, getNicheList } from './data/niches.js';
import { getUrlFlags, initUtm } from './utils/utm.js';
import { initAnalytics, setAnalyticsNiche, trackEvent } from './utils/analytics.js';
import { loadNicheState, saveNicheState } from './utils/storage.js';
import { calculateOrderTotals } from './utils/formatLead.js';

import { escapeHtml, ICONS } from './components/icons.js';
import { renderShowcaseBar } from './components/ShowcaseBar.js';
import { createDebugPanel } from './components/DebugPanel.js';
import { renderHero } from './components/Hero.js';
import { renderServiceList } from './components/ServiceList.js';
import { renderProductCatalog } from './components/ProductCatalog.js';
import { renderQuizFlow } from './components/QuizFlow.js';
import { renderFloatingCartBar } from './components/FloatingCartBar.js';
import { createBottomSheet } from './components/BottomSheet.js';
import { renderDetailSheetContent } from './components/DetailSheetContent.js';
import { mountCartSheet } from './components/CartSheetContent.js';
import { mountLeadFormSheet } from './components/LeadFormSheetContent.js';

const showcaseMount = document.getElementById('showcase-mount');
const pageContent = document.getElementById('page-content');
const siteFooter = document.getElementById('site-footer');
const floatingMount = document.getElementById('floating-mount');
const sheetMount = document.getElementById('sheet-mount');
const debugMount = document.getElementById('debug-mount');
const toastRoot = document.getElementById('toast-root');
const metaThemeColor = document.getElementById('meta-theme-color');

// Инициализация URL-флагов и UTM (сохраняются в sessionStorage)
const flags = getUrlFlags();
initUtm();

let activeNiche = getNicheById(flags.niche);
let activeCategory = 'Все';

// Состояние активной ниши (подгружается из localStorage отдельно для каждой ниши)
let cartState = { items: {}, fulfillmentMethod: 'delivery' };
let bookingState = { selectedIds: [], slot: '' };
let quizState = { stepIndex: 0, answers: {} };

initAnalytics({
  nicheId: activeNiche.id,
  analyticsConfig: activeNiche.analytics,
  debug: flags.debug,
});

const sheet = createBottomSheet(sheetMount);

let debugPanel = null;
if (flags.debug) {
  debugPanel = createDebugPanel({
    getContext: () => ({ niche: activeNiche, flags }),
  });
  debugMount.appendChild(debugPanel.element);
}

let toastTimer = null;
function showToast(text) {
  toastRoot.innerHTML = `<div class="toast-pill">${escapeHtml(text)}</div>`;
  toastRoot.classList.add('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastRoot.classList.remove('is-visible');
  }, 2400);
}

function applyNicheTheme(niche) {
  const root = document.documentElement;
  const theme = niche.theme || {};
  const vars = {
    '--bg': theme.bg,
    '--surface': theme.surface,
    '--surface-muted': theme.surfaceMuted,
    '--text': theme.text,
    '--text-muted': theme.textMuted,
    '--accent': theme.accent,
    '--accent-text': theme.accentText,
    '--accent-soft': theme.accentSoft,
    '--highlight': theme.highlight,
    '--backdrop': theme.backdrop,
  };

  for (const [key, val] of Object.entries(vars)) {
    if (val) root.style.setProperty(key, val);
  }

  if (metaThemeColor && theme.bg) {
    metaThemeColor.setAttribute('content', theme.bg);
  }
  document.title = `${niche.brand} — ${niche.leadType}`;
}

function hydrateNicheState(niche) {
  activeCategory = 'Все';

  if (niche.mode === 'shop') {
    const saved = loadNicheState(niche.id, 'cart', { items: {}, fulfillmentMethod: 'delivery' });
    cartState = {
      items: saved && typeof saved.items === 'object' && saved.items ? saved.items : {},
      fulfillmentMethod: saved?.fulfillmentMethod === 'pickup' ? 'pickup' : 'delivery',
    };
  } else if (niche.mode === 'booking') {
    const saved = loadNicheState(niche.id, 'booking', { selectedIds: [], slot: '' });
    const validIds = new Set((niche.services || []).map((s) => s.id));
    bookingState = {
      selectedIds: Array.isArray(saved?.selectedIds)
        ? saved.selectedIds.filter((id) => validIds.has(id))
        : [],
      slot: typeof saved?.slot === 'string' ? saved.slot : '',
    };
  } else if (niche.mode === 'quiz') {
    const saved = loadNicheState(niche.id, 'quiz', { stepIndex: 0, answers: {} });
    const maxStep = (niche.quiz?.steps || []).length;
    quizState = {
      stepIndex: Math.max(0, Math.min(Number(saved?.stepIndex) || 0, maxStep)),
      answers: saved && typeof saved.answers === 'object' && saved.answers ? saved.answers : {},
    };
  }
}

function persistCartState() {
  saveNicheState(activeNiche.id, 'cart', cartState);
}

function persistBookingState() {
  saveNicheState(activeNiche.id, 'booking', bookingState);
}

function persistQuizState() {
  saveNicheState(activeNiche.id, 'quiz', quizState);
}

function getCartItemsArray() {
  if (activeNiche.mode !== 'shop') return [];
  const list = [];
  for (const product of activeNiche.products || []) {
    const qty = Number(cartState.items[product.id] || 0);
    if (qty > 0) {
      list.push({ ...product, qty });
    }
  }
  return list;
}

function getSelectedBookingServices() {
  if (activeNiche.mode !== 'booking') return [];
  return (activeNiche.services || []).filter((s) => bookingState.selectedIds.includes(s.id));
}

function handleChangeCartQty(productId, delta) {
  const prev = Number(cartState.items[productId] || 0);
  const next = Math.max(0, prev + delta);
  if (next === 0) {
    delete cartState.items[productId];
    trackEvent('remove_from_cart', { productId });
  } else {
    cartState.items[productId] = next;
    if (delta > 0) trackEvent('add_to_cart', { productId, qty: next });
  }
  persistCartState();
  renderApp();
}

function handleToggleBookingService(serviceId) {
  const exists = bookingState.selectedIds.includes(serviceId);
  if (exists) {
    bookingState.selectedIds = bookingState.selectedIds.filter((id) => id !== serviceId);
  } else {
    bookingState.selectedIds = [...bookingState.selectedIds, serviceId];
    trackEvent('service_select', { serviceId });
  }
  persistBookingState();
  renderApp();
}

function openDetailSheet(itemId) {
  const sourceList = activeNiche.mode === 'shop' ? activeNiche.products : activeNiche.services;
  const item = (sourceList || []).find((entry) => entry.id === itemId);
  if (!item) return;

  trackEvent('item_view', { itemId: item.id, title: item.title, price: item.price });

  const isSelected =
    activeNiche.mode === 'booking' ? bookingState.selectedIds.includes(item.id) : false;
  const qty = activeNiche.mode === 'shop' ? Number(cartState.items[item.id] || 0) : 0;

  sheet.open({
    title: item.title,
    subtitle: activeNiche.brand,
    renderBody(bodyEl, api) {
      const { bodyNode, footerNode } = renderDetailSheetContent({
        item,
        mode: activeNiche.mode,
        isSelected,
        qty,
        onPrimaryAction() {
          if (activeNiche.mode === 'shop') {
            handleChangeCartQty(item.id, 1);
            api.close();
            showToast('Добавлено в корзину');
          } else {
            if (!bookingState.selectedIds.includes(item.id)) {
              bookingState.selectedIds = [...bookingState.selectedIds, item.id];
              persistBookingState();
              renderApp();
            }
            openLeadFormSheet();
          }
        },
      });
      bodyEl.appendChild(bodyNode);
      api.setFooter(footerNode);
    },
  });
}

function openCartSheet() {
  trackEvent('sheet_open', { sheet: 'cart' });

  sheet.open({
    title: 'Корзина',
    subtitle: activeNiche.brand,
    renderBody(bodyEl, api) {
      return mountCartSheet({
        bodyEl,
        setFooter: api.setFooter,
        niche: activeNiche,
        getItems: getCartItemsArray,
        getFulfillmentMethod: () => cartState.fulfillmentMethod,
        onChangeQty: handleChangeCartQty,
        onSetFulfillment(nextMethod) {
          cartState.fulfillmentMethod = nextMethod;
          persistCartState();
          renderApp();
        },
        onProceedToCheckout() {
          openLeadFormSheet();
        },
        onClose: api.close,
      });
    },
  });
}

function openLeadFormSheet() {
  trackEvent('sheet_open', { sheet: 'lead_form', leadType: activeNiche.leadType });

  const subtitleMap = {
    shop: 'Оформление заказа в WhatsApp',
    booking: 'Подтвердим запись за пару минут',
    quiz: 'Отправим смету и 3D-эскиз в WhatsApp',
  };

  sheet.open({
    title: activeNiche.leadType,
    subtitle: subtitleMap[activeNiche.mode] || activeNiche.brand,
    renderBody(bodyEl, api) {
      return mountLeadFormSheet({
        bodyEl,
        setTitle: api.setTitle,
        setFooter: api.setFooter,
        niche: activeNiche,
        getItems: getCartItemsArray,
        getFulfillmentMethod: () => cartState.fulfillmentMethod,
        onSetFulfillment(nextMethod) {
          cartState.fulfillmentMethod = nextMethod;
          persistCartState();
          renderApp();
        },
        getBookingServices: getSelectedBookingServices,
        getBookingSlot: () => bookingState.slot,
        onSelectBookingSlot(slot) {
          bookingState.slot = slot;
          persistBookingState();
          renderApp();
        },
        getQuizAnswers: () => quizState.answers,
        onClose: api.close,
        showToast,
      });
    },
  });
}

function switchNiche(nicheId) {
  sheet.close();
  activeNiche = getNicheById(nicheId);
  hydrateNicheState(activeNiche);
  applyNicheTheme(activeNiche);
  setAnalyticsNiche(activeNiche.id, activeNiche.analytics);

  // Обновляем ?niche= в URL, сохраняя showcase/debug/utm
  const url = new URL(window.location.href);
  url.searchParams.set('niche', activeNiche.id);
  window.history.replaceState({}, '', url.toString());

  trackEvent('page_view', { mode: activeNiche.mode, brand: activeNiche.brand });
  renderApp();
  debugPanel?.refresh();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function handleCopyClientLink(btn) {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('niche', activeNiche.id);
  const cleanUrl = url.toString();

  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(cleanUrl)
      .then(() => {
        showToast('Чистая ссылка для клиента скопирована');
        const label = btn?.querySelector('span');
        if (label) {
          label.textContent = 'Скопировано';
          setTimeout(() => {
            label.textContent = 'Ссылка клиенту';
          }, 1800);
        }
      })
      .catch(() => showToast(cleanUrl));
  } else {
    showToast(cleanUrl);
  }
}

function renderFooter() {
  siteFooter.innerHTML = `
    <div class="footer-info">
      <div class="footer-row">${ICONS.pin}<span>${escapeHtml(activeNiche.city)} · ${escapeHtml(
    activeNiche.address
  )}</span></div>
      <div class="footer-row">${ICONS.clock}<span>${escapeHtml(activeNiche.hours)}</span></div>
    </div>
    ${
      activeNiche.trustNote
        ? `<div class="footer-trust">${escapeHtml(activeNiche.trustNote)}</div>`
        : ''
    }
  `;
}

function renderFloating() {
  floatingMount.innerHTML = '';

  if (activeNiche.mode === 'shop') {
    const items = getCartItemsArray();
    const totals = calculateOrderTotals(items, activeNiche.delivery, cartState.fulfillmentMethod);
    const bar = renderFloatingCartBar({
      niche: activeNiche,
      count: totals.itemsCount,
      total: totals.total,
      onClick: openCartSheet,
    });
    if (bar) floatingMount.appendChild(bar);
    return;
  }

  if (activeNiche.mode === 'booking') {
    const selected = getSelectedBookingServices();
    const total = selected.reduce((sum, s) => sum + Number(s.price || 0), 0);
    const bar = renderFloatingCartBar({
      niche: activeNiche,
      count: selected.length,
      total,
      onClick: openLeadFormSheet,
    });
    if (bar) floatingMount.appendChild(bar);
  }
}

function renderApp() {
  // Showcase bar (только с ?showcase=1)
  showcaseMount.innerHTML = '';
  if (flags.showcase) {
    showcaseMount.appendChild(
      renderShowcaseBar({
        niches: getNicheList(),
        activeNicheId: activeNiche.id,
        onSelectNiche: switchNiche,
        onCopyClientLink: handleCopyClientLink,
      })
    );
  }

  // Основная страница
  pageContent.innerHTML = '';

  const cartItems = getCartItemsArray();
  const cartCount = cartItems.reduce((sum, item) => sum + item.qty, 0);

  const heroEl = renderHero({
    niche: activeNiche,
    cartCount,
    onPrimaryCta() {
      trackEvent('cta_click', { mode: activeNiche.mode });
      const target = document.getElementById('niche-main-section');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    onQuickContact() {
      trackEvent('cta_click', { source: 'topbar_whatsapp' });
      openLeadFormSheet();
    },
    onOpenCart: openCartSheet,
  });
  pageContent.appendChild(heroEl);

  if (activeNiche.mode === 'booking') {
    pageContent.appendChild(
      renderServiceList({
        niche: activeNiche,
        activeCategory,
        selectedIds: bookingState.selectedIds,
        selectedSlot: bookingState.slot,
        onSelectCategory(cat) {
          activeCategory = cat;
          renderApp();
        },
        onToggleService: handleToggleBookingService,
        onOpenDetail: openDetailSheet,
        onSelectSlot(slot) {
          bookingState.slot = slot;
          persistBookingState();
          renderApp();
        },
      })
    );
  } else if (activeNiche.mode === 'shop') {
    pageContent.appendChild(
      renderProductCatalog({
        niche: activeNiche,
        activeCategory,
        cartMap: cartState.items,
        onSelectCategory(cat) {
          activeCategory = cat;
          renderApp();
        },
        onChangeQty: handleChangeCartQty,
        onOpenDetail: openDetailSheet,
      })
    );
  } else if (activeNiche.mode === 'quiz') {
    pageContent.appendChild(
      renderQuizFlow({
        niche: activeNiche,
        quizState,
        onSelectAnswer(stepId, value, stepIdx) {
          quizState.answers = { ...quizState.answers, [stepId]: value };
          const totalSteps = (activeNiche.quiz?.steps || []).length;
          quizState.stepIndex = Math.min(stepIdx + 1, totalSteps);
          persistQuizState();

          trackEvent('quiz_step', { stepId, value, stepIndex: stepIdx + 1 });
          if (quizState.stepIndex >= totalSteps) {
            trackEvent('quiz_complete', { answersCount: Object.keys(quizState.answers).length });
          }

          renderApp();
        },
        onGoStep(nextIdx) {
          const totalSteps = (activeNiche.quiz?.steps || []).length;
          quizState.stepIndex = Math.max(0, Math.min(nextIdx, totalSteps));
          persistQuizState();
          renderApp();
        },
        onReset() {
          quizState = { stepIndex: 0, answers: {} };
          persistQuizState();
          renderApp();
        },
        onOpenLeadForm: openLeadFormSheet,
      })
    );
  }

  renderFooter();
  renderFloating();
}

// Старт приложения
hydrateNicheState(activeNiche);
applyNicheTheme(activeNiche);
trackEvent('page_view', { mode: activeNiche.mode, brand: activeNiche.brand });
renderApp();
