import { escapeHtml, ICONS } from './icons.js';
import { calculateQuizEstimate, formatPrice } from '../utils/formatLead.js';

/**
 * Интерактивный квиз с сохранением прогресса в localStorage отдельно для каждой ниши.
 */
export function renderQuizFlow({
  niche,
  quizState,
  onSelectAnswer,
  onGoStep,
  onReset,
  onOpenLeadForm,
}) {
  const section = document.createElement('section');
  section.className = 'content-section';
  section.id = 'niche-main-section';

  const steps = niche.quiz?.steps || [];
  const totalSteps = steps.length;
  const answers = quizState.answers || {};
  const isCompleted = quizState.stepIndex >= totalSteps;

  if (isCompleted) {
    const estimate = calculateQuizEstimate(niche.quiz, answers);
    const summaryRows = steps
      .map(
        (step, i) => `
        <div class="quiz-summary-row">
          <span class="quiz-summary-row__q">${i + 1}. ${escapeHtml(step.title)}</span>
          <strong class="quiz-summary-row__a">${escapeHtml(answers[step.id] || '—')}</strong>
        </div>
      `
      )
      .join('');

    section.innerHTML = `
      <div class="quiz-card quiz-card--done">
        <div class="quiz-done-badge">${ICONS.sparkle}<span>Предварительный расчёт готов</span></div>
        <h2 class="quiz-result-price">
          ${escapeHtml(formatPrice(estimate.min, { nonBreaking: true }))} – ${escapeHtml(
      formatPrice(estimate.max, { nonBreaking: true })
    )}
        </h2>
        <p class="quiz-result-sub">
          Точную смету в двух комплектациях и 3D-эскиз отправим в WhatsApp без навязчивых звонков.
        </p>

        ${
          niche.quiz?.giftText
            ? `<div class="quiz-gift-box">${escapeHtml(niche.quiz.giftText)}</div>`
            : ''
        }

        <div class="quiz-summary-list">${summaryRows}</div>

        <div class="quiz-done-actions">
          <button type="button" class="btn btn--primary btn--lg btn--full" data-action="open-lead">
            ${ICONS.whatsapp}
            <span>Получить расчёт в WhatsApp</span>
          </button>
          <button type="button" class="btn btn--ghost btn--full" data-action="reset-quiz">
            Изменить ответы
          </button>
        </div>
      </div>
    `;

    section.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      if (action === 'open-lead') onOpenLeadForm();
      if (action === 'reset-quiz') onReset();
    });

    return section;
  }

  const currentStepIndex = Math.max(0, Math.min(quizState.stepIndex || 0, totalSteps - 1));
  const step = steps[currentStepIndex];
  const selectedVal = answers[step.id] || '';
  const progressPct = Math.round(((currentStepIndex + 1) / totalSteps) * 100);

  const optionsHtml = (step.options || [])
    .map((opt) => {
      const isSelected = selectedVal === opt.value;
      return `
        <button
          type="button"
          class="quiz-option ${isSelected ? 'is-selected' : ''}"
          data-answer-value="${escapeHtml(opt.value)}"
        >
          <span class="quiz-option__text">
            <span class="quiz-option__label">${escapeHtml(opt.label)}</span>
            ${opt.desc ? `<span class="quiz-option__desc">${escapeHtml(opt.desc)}</span>` : ''}
          </span>
          <span class="quiz-option__check" aria-hidden="true">${isSelected ? ICONS.check : ''}</span>
        </button>
      `;
    })
    .join('');

  section.innerHTML = `
    <div class="quiz-card">
      <div class="quiz-top">
        <div class="quiz-step-meta">
          <span class="quiz-step-count">Шаг ${currentStepIndex + 1} из ${totalSteps}</span>
          <span class="quiz-step-pct">${progressPct}%</span>
        </div>
        <div class="quiz-progress" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100">
          <div class="quiz-progress__fill" style="width: ${progressPct}%"></div>
        </div>
      </div>

      <h2 class="quiz-question">${escapeHtml(step.title)}</h2>
      ${step.hint ? `<p class="quiz-hint">${escapeHtml(step.hint)}</p>` : ''}

      <div class="quiz-options">${optionsHtml}</div>

      <div class="quiz-nav">
        ${
          currentStepIndex > 0
            ? `<button type="button" class="btn btn--ghost" data-action="prev">${ICONS.chevronLeft}<span>Назад</span></button>`
            : '<span class="quiz-autosave">Прогресс сохраняется автоматически</span>'
        }
        ${
          selectedVal
            ? `<button type="button" class="btn btn--subtle" data-action="next"><span>${
                currentStepIndex === totalSteps - 1 ? 'К расчёту' : 'Далее'
              }</span>${ICONS.arrowRight}</button>`
            : ''
        }
      </div>
    </div>
  `;

  section.addEventListener('click', (event) => {
    const optBtn = event.target.closest('[data-answer-value]');
    if (optBtn) {
      const value = optBtn.getAttribute('data-answer-value');
      onSelectAnswer(step.id, value, currentStepIndex);
      return;
    }

    const navBtn = event.target.closest('[data-action]');
    if (!navBtn) return;
    const action = navBtn.getAttribute('data-action');
    if (action === 'prev') onGoStep(currentStepIndex - 1);
    if (action === 'next') onGoStep(currentStepIndex + 1);
  });

  return section;
}
