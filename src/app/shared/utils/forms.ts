import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Group, GroupInput, ParticipantInput } from '../../core/models/api.models';
import { loginPassword, strongPassword } from './password';
export const notBlank: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  typeof c.value === 'string' && c.value.trim() ? null : { blank: true };
export const passwordValidators = [strongPassword];
export const loginPasswordValidators = [loginPassword];
function moneyCents(value: string): number | null {
  const raw = value.trim();
  if (!raw) return null;
  if (!/^\d{1,10}(?:[,.]\d{1,2})?$/.test(raw)) throw new Error('Valor monetário inválido.');
  const [integer, decimal = ''] = raw.split(/[,.]/);
  const cents = Number(integer) * 100 + Number(decimal.padEnd(2, '0'));
  if (cents <= 0 || cents > 999999999999) throw new Error('Valor monetário inválido.');
  return cents;
}
export function moneyValue(value: string): number | null {
  const cents = moneyCents(value);
  return cents === null ? null : cents / 100;
}
export const moneyValidator: ValidatorFn = (c) => {
  try {
    moneyCents(String(c.value ?? ''));
    return null;
  } catch {
    return { money: true };
  }
};
export const giftRangeValidator: ValidatorFn = (control) => {
  try {
    const min = moneyCents(String(control.get('minGiftAmount')?.value ?? ''));
    const max = moneyCents(String(control.get('maxGiftAmount')?.value ?? ''));
    return min !== null && max !== null && max < min ? { giftRange: true } : null;
  } catch {
    return null;
  } // Cada campo informa seu próprio erro de formato.
};
export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const futureDate: ValidatorFn = (c) =>
  /^\d{4}-\d{2}-\d{2}$/.test(String(c.value)) && c.value >= localToday() ? null : { date: true };
const moneyText = (value: number | null | undefined) =>
  value == null ? '' : value.toFixed(2).replace('.', ',');
export function eventForm(group?: Group) {
  return new FormGroup(
    {
      name: new FormControl(group?.name ?? '', {
        nonNullable: true,
        validators: [notBlank, Validators.maxLength(100)],
      }),
      organizerName: new FormControl(group?.organizerName ?? '', {
        nonNullable: true,
        validators: [notBlank, Validators.maxLength(100)],
      }),
      description: new FormControl(group?.description ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(2000)],
      }),
      eventDate: new FormControl(group?.eventDate ?? '', {
        nonNullable: true,
        validators: [Validators.required, futureDate],
      }),
      location: new FormControl(group?.location ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(250)],
      }),
      address: new FormControl(group?.address ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(1000)],
      }),
      minGiftAmount: new FormControl(moneyText(group?.minGiftAmount), {
        nonNullable: true,
        validators: [moneyValidator],
      }),
      maxGiftAmount: new FormControl(moneyText(group?.maxGiftAmount), {
        nonNullable: true,
        validators: [moneyValidator],
      }),
    },
    { validators: [giftRangeValidator] },
  );
}
export type EventForm = ReturnType<typeof eventForm>;
export function groupInput(form: EventForm): GroupInput {
  const v = form.getRawValue();
  return {
    name: v.name,
    organizerName: v.organizerName,
    eventDate: v.eventDate,
    description: v.description.trim() || null,
    location: v.location.trim() || null,
    address: v.address.trim() || null,
    minGiftAmount: moneyValue(v.minGiftAmount),
    maxGiftAmount: moneyValue(v.maxGiftAmount),
  };
}
export function participantForm() {
  return new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(100)],
    }),
    giftSuggestions: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(2000)],
    }),
  });
}
export function participantInput(form: ReturnType<typeof participantForm>): ParticipantInput {
  return {
    name: form.controls.name.value,
    giftSuggestions: form.controls.giftSuggestions.value.trim() || null,
  };
}
