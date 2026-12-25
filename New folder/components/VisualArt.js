import { escapeHtml } from './icons.js';

/**
 * Рендерит визуальную обложку карточки/шторки:
 * - если в конфиге указан item.image (URL), показывает <img> с плавным fallback
 * - иначе рисует минималистичную эстетичную векторную композицию под тон ниши
 */
const TONE_MAP = {
  'warm-sand': { bg: 'linear-gradient(135deg, #EFE5D8 0%, #DFCEBC 100%)', fg: '#9A785A', accent: '#FFFFFF' },
  champagne: { bg: 'linear-gradient(135deg, #F3ECE2 0%, #E2D5C4 100%)', fg: '#8D7458', accent: '#FAF7F2' },
  'rose-stone': { bg: 'linear-gradient(135deg, #F0E3E0 0%, #DFC9C3 100%)', fg: '#9A6C64', accent: '#FCF8F7' },
  linen: { bg: 'linear-gradient(135deg, #EAE6DF 0%, #D9D2C7 100%)', fg: '#787064', accent: '#F8F6F2' },
  sage: { bg: 'linear-gradient(135deg, #E2EAE2 0%, #C6D5C8 100%)', fg: '#3E5E4B', accent: '#F7FAF7' },
  terracotta: { bg: 'linear-gradient(135deg, #F2E2D8 0%, #E0C2B1 100%)', fg: '#8F5940', accent: '#FBF6F3' },
  blush: { bg: 'linear-gradient(135deg, #F3E4E8 0%, #E3C9D0 100%)', fg: '#8B5A68', accent: '#FCF7F9' },
  'olive-stone': { bg: 'linear-gradient(135deg, #E4E7DC 0%, #CCD2BE 100%)', fg: '#4F5C42', accent: '#F7F8F3' },
};

export function renderCardVisual(item, { large = false } = {}) {
  const cls = large ? 'visual-cover visual-cover--large' : 'visual-cover';

  if (item?.image) {
    return `
      <div class="${cls}">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title || '')}" loading="lazy" />
      </div>
    `;
  }

  const tone = TONE_MAP[item?.artTone] || TONE_MAP['warm-sand'];
  const monogram = escapeHtml((item?.category || item?.title || '•').slice(0, 1).toUpperCase());

  return `
    <div class="${cls}" style="background: ${tone.bg};" aria-hidden="true">
      <svg class="visual-cover__svg" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="122" cy="28" r="44" fill="${tone.accent}" fill-opacity="0.35" />
        <circle cx="38" cy="96" r="36" stroke="${tone.fg}" stroke-opacity="0.22" stroke-width="1.2" />
        <path d="M24 84 C54 44, 102 42, 138 78" stroke="${tone.fg}" stroke-opacity="0.28" stroke-width="1.3" stroke-linecap="round" />
        <circle cx="80" cy="60" r="18" fill="${tone.accent}" fill-opacity="0.7" />
      </svg>
      <span class="visual-cover__mono" style="color: ${tone.fg};">${monogram}</span>
    </div>
  `;
}

export function renderHeroAmbient(artType) {
  if (artType === 'flowers') {
    return `
      <svg class="hero-ambient" viewBox="0 0 320 180" fill="none" aria-hidden="true">
        <circle cx="268" cy="36" r="76" fill="currentColor" fill-opacity="0.06" />
        <path d="M210 150 C228 96, 260 60, 304 42" stroke="currentColor" stroke-opacity="0.14" stroke-width="1.4" stroke-linecap="round" />
        <ellipse cx="266" cy="78" rx="22" ry="11" transform="rotate(-32 266 78)" stroke="currentColor" stroke-opacity="0.14" stroke-width="1.2" />
        <ellipse cx="238" cy="112" rx="18" ry="9" transform="rotate(24 238 112)" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2" />
      </svg>
    `;
  }

  if (artType === 'kitchens') {
    return `
      <svg class="hero-ambient" viewBox="0 0 320 180" fill="none" aria-hidden="true">
        <rect x="214" y="18" width="90" height="90" rx="12" stroke="currentColor" stroke-opacity="0.11" stroke-width="1.2" />
        <rect x="234" y="38" width="50" height="50" rx="8" fill="currentColor" fill-opacity="0.05" />
        <line x1="184" y1="138" x2="310" y2="138" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2" />
        <line x1="259" y1="18" x2="259" y2="138" stroke="currentColor" stroke-opacity="0.09" stroke-width="1.2" />
      </svg>
    `;
  }

  return `
    <svg class="hero-ambient" viewBox="0 0 320 180" fill="none" aria-hidden="true">
      <circle cx="268" cy="44" r="68" fill="currentColor" fill-opacity="0.06" />
      <circle cx="268" cy="44" r="46" stroke="currentColor" stroke-opacity="0.12" stroke-width="1.2" />
      <path d="M196 138 Q254 92 312 118" stroke="currentColor" stroke-opacity="0.13" stroke-width="1.2" stroke-linecap="round" />
    </svg>
  `;
}
