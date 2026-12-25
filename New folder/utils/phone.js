/**
 * Маска и валидация российского номера телефона +7 (XXX) XXX-XX-XX
 */

export function normalizeRuDigits(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('8')) {
    digits = '7' + digits.slice(1);
  } else if (digits.startsWith('9')) {
    digits = '7' + digits;
  } else if (!digits.startsWith('7')) {
    digits = '7' + digits;
  }

  return digits.slice(0, 11);
}

export function formatRuPhone(raw) {
  const digits = normalizeRuDigits(raw);
  if (!digits) return '';

  const p1 = digits.slice(1, 4);
  const p2 = digits.slice(4, 7);
  const p3 = digits.slice(7, 9);
  const p4 = digits.slice(9, 11);

  let result = '+7';
  if (p1) result += ` (${p1}`;
  if (p1.length === 3) result += ')';
  if (p2) result += ` ${p2}`;
  if (p3) result += `-${p3}`;
  if (p4) result += `-${p4}`;

  return result;
}

export function isValidRuPhone(raw) {
  const digits = normalizeRuDigits(raw);
  return digits.length === 11 && digits.startsWith('7');
}

/**
 * Подключает мягкую маску +7 к input[type="tel"] с корректным поведением при удалении.
 */
export function attachPhoneMask(input, onChange) {
  if (!input) return () => {};

  const handleFocus = () => {
    if (!input.value) {
      input.value = '+7 ';
    }
  };

  const handleBlur = () => {
    if (input.value.trim() === '+7') {
      input.value = '';
      if (onChange) onChange('');
    }
  };

  const handleInput = () => {
    const formatted = formatRuPhone(input.value);
    input.value = formatted;
    if (onChange) onChange(formatted);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Backspace' && input.value.length <= 3) {
      input.value = '';
      if (onChange) onChange('');
    }
  };

  input.addEventListener('focus', handleFocus);
  input.addEventListener('blur', handleBlur);
  input.addEventListener('input', handleInput);
  input.addEventListener('keydown', handleKeyDown);

  return () => {
    input.removeEventListener('focus', handleFocus);
    input.removeEventListener('blur', handleBlur);
    input.removeEventListener('input', handleInput);
    input.removeEventListener('keydown', handleKeyDown);
  };
}
