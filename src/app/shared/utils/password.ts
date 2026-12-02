import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export function wellFormedUnicode(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(++i);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
    } else if (code >= 0xdc00 && code <= 0xdfff) return false;
  }
  return true;
}
export function passwordRequirements(value: string) {
  return [
    { label: 'Pelo menos 8 caracteres', met: Array.from(value).length >= 8 },
    { label: 'Uma letra maiúscula', met: /\p{Uppercase}/u.test(value) },
    { label: 'Uma letra minúscula', met: /\p{Lowercase}/u.test(value) },
    { label: 'Um número', met: /\p{Nd}/u.test(value) },
    { label: 'Um símbolo ou sinal de pontuação', met: /[\p{P}\p{S}]/u.test(value) },
    {
      label: 'Máximo de 72 caracteres',
      met: !!value && wellFormedUnicode(value) && new TextEncoder().encode(value).length <= 72,
    },
  ];
}
export const strongPassword: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && passwordRequirements(control.value).every((rule) => rule.met)
    ? null
    : { passwordPolicy: true };
export const loginPassword: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' &&
  control.value.length > 0 &&
  wellFormedUnicode(control.value) &&
  new TextEncoder().encode(control.value).length <= 72
    ? null
    : { loginPassword: true };
