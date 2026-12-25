import { escapeHtml, ICONS } from './icons.js';

/**
 * Плавная нижняя шторка (Bottom Sheet), корректно работающая
 * с открытой мобильной клавиатурой (visualViewport + плавный scrollIntoView).
 */
export function createBottomSheet(hostContainer) {
  const overlay = document.createElement('div');
  overlay.className = 'sheet-overlay';
  overlay.setAttribute('aria-hidden', 'true');

  overlay.innerHTML = `
    <div class="sheet-backdrop" data-sheet-close></div>
    <div class="sheet-dialog" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div class="sheet-handle-bar" data-sheet-drag>
        <span class="sheet-handle"></span>
      </div>
      <div class="sheet-header">
        <div class="sheet-header__titles">
          <h2 class="sheet-title" id="sheet-title"></h2>
          <p class="sheet-subtitle" id="sheet-subtitle" hidden></p>
        </div>
        <button type="button" class="sheet-close-btn" data-sheet-close aria-label="Закрыть">
          ${ICONS.close}
        </button>
      </div>
      <div class="sheet-body" id="sheet-body"></div>
      <div class="sheet-footer" id="sheet-footer" hidden></div>
    </div>
  `;

  hostContainer.appendChild(overlay);

  const dialog = overlay.querySelector('.sheet-dialog');
  const titleEl = overlay.querySelector('#sheet-title');
  const subtitleEl = overlay.querySelector('#sheet-subtitle');
  const bodyEl = overlay.querySelector('#sheet-body');
  const footerEl = overlay.querySelector('#sheet-footer');
  const dragHandle = overlay.querySelector('[data-sheet-drag]');

  let isOpen = false;
  let currentCleanup = null;
  let onCloseCallback = null;
  let previousActiveElement = null;

  // Адаптация высоты шторки под открытую мобильную клавиатуру
  function syncVisualViewport() {
    if (!isOpen) return;
    const vv = window.visualViewport;
    if (!vv) {
      overlay.style.removeProperty('--vvh');
      overlay.style.removeProperty('--kb-inset');
      return;
    }

    const vvh = Math.round(vv.height);
    const kbInset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));

    overlay.style.setProperty('--vvh', `${vvh}px`);
    overlay.style.setProperty('--kb-inset', `${kbInset}px`);
    overlay.classList.toggle('is-keyboard-open', kbInset > 100);
  }

  function handleFocusIn(event) {
    const target = event.target;
    if (!target || !dialog.contains(target)) return;
    if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

    // Даём клавиатуре iOS/Android время раскрыться, затем мягко доскролливаем поле в видимую область
    setTimeout(() => {
      syncVisualViewport();
      if (typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 180);
  }

  function handleKeyDown(event) {
    if (isOpen && event.key === 'Escape') {
      close();
    }
  }

  // Лёгкий свайп вниз за ручку шторки для закрытия на смартфоне
  let dragStartY = null;
  let dragDeltaY = 0;

  function onTouchStart(event) {
    if (!event.touches || event.touches.length !== 1) return;
    dragStartY = event.touches[0].clientY;
    dragDeltaY = 0;
    dialog.style.transition = 'none';
  }

  function onTouchMove(event) {
    if (dragStartY === null) return;
    const currentY = event.touches[0].clientY;
    dragDeltaY = Math.max(0, currentY - dragStartY);
    if (dragDeltaY > 0) {
      dialog.style.transform = `translateY(${dragDeltaY}px)`;
    }
  }

  function onTouchEnd() {
    if (dragStartY === null) return;
    dialog.style.transition = '';
    if (dragDeltaY > 90) {
      dialog.style.transform = '';
      close();
    } else {
      dialog.style.transform = '';
    }
    dragStartY = null;
    dragDeltaY = 0;
  }

  dragHandle.addEventListener('touchstart', onTouchStart, { passive: true });
  dragHandle.addEventListener('touchmove', onTouchMove, { passive: true });
  dragHandle.addEventListener('touchend', onTouchEnd, { passive: true });

  overlay.addEventListener('click', (event) => {
    if (event.target.closest('[data-sheet-close]')) {
      close();
    }
  });

  dialog.addEventListener('focusin', handleFocusIn);
  window.addEventListener('keydown', handleKeyDown);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncVisualViewport);
    window.visualViewport.addEventListener('scroll', syncVisualViewport);
  }

  function open({ title = '', subtitle = '', renderBody, renderFooter, onClose } = {}) {
    if (currentCleanup) {
      try {
        currentCleanup();
      } catch {
        // noop
      }
      currentCleanup = null;
    }

    if (!isOpen) {
      previousActiveElement = document.activeElement;
    }
    onCloseCallback = onClose || null;

    titleEl.textContent = title;
    if (subtitle) {
      subtitleEl.textContent = subtitle;
      subtitleEl.hidden = false;
    } else {
      subtitleEl.textContent = '';
      subtitleEl.hidden = true;
    }

    bodyEl.innerHTML = '';
    bodyEl.scrollTop = 0;

    footerEl.innerHTML = '';
    footerEl.hidden = true;

    if (typeof renderBody === 'function') {
      const cleanup = renderBody(bodyEl, {
        setTitle(nextTitle, nextSubtitle) {
          titleEl.textContent = nextTitle;
          if (nextSubtitle !== undefined) {
            subtitleEl.textContent = nextSubtitle || '';
            subtitleEl.hidden = !nextSubtitle;
          }
        },
        setFooter(nodeOrHtml) {
          footerEl.innerHTML = '';
          if (!nodeOrHtml) {
            footerEl.hidden = true;
            return;
          }
          if (typeof nodeOrHtml === 'string') {
            footerEl.innerHTML = nodeOrHtml;
          } else {
            footerEl.appendChild(nodeOrHtml);
          }
          footerEl.hidden = false;
        },
        close,
      });
      if (typeof cleanup === 'function') {
        currentCleanup = cleanup;
      }
    }

    if (typeof renderFooter === 'function') {
      const result = renderFooter(footerEl, { close });
      if (footerEl.childNodes.length > 0 || result) {
        footerEl.hidden = false;
      }
    }

    isOpen = true;
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('sheet-lock');

    requestAnimationFrame(() => {
      syncVisualViewport();
      overlay.classList.add('is-open');
    });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    overlay.classList.remove('is-open', 'is-keyboard-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('sheet-lock');
    overlay.style.removeProperty('--vvh');
    overlay.style.removeProperty('--kb-inset');

    if (currentCleanup) {
      try {
        currentCleanup();
      } catch {
        // noop
      }
      currentCleanup = null;
    }

    if (typeof onCloseCallback === 'function') {
      const cb = onCloseCallback;
      onCloseCallback = null;
      cb();
    }

    if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
      try {
        previousActiveElement.focus({ preventScroll: true });
      } catch {
        // noop
      }
    }
  }

  return {
    open,
    close,
    isOpen: () => isOpen,
    destroy() {
      close();
      window.removeEventListener('keydown', handleKeyDown);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', syncVisualViewport);
        window.visualViewport.removeEventListener('scroll', syncVisualViewport);
      }
      overlay.remove();
    },
  };
}
