import { ValidatorFn } from '@angular/forms';
export function normalizePhone(value: string): string | null {
  const raw = value.trim();
  if (!raw || !/^\+?[\d\s().-]+$/.test(raw)) return null;
  const international = raw.startsWith('+') || raw.startsWith('00');
  let digits = raw.replace(/\D/g, '');
  if (raw.startsWith('00')) digits = digits.slice(2);
  if (!international && (digits.length === 10 || digits.length === 11)) digits = '55' + digits;
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  if (digits.startsWith('55') && !/^55[1-9]\d(?:9\d{8}|[2-5]\d{7})$/.test(digits)) return null;
  return digits;
}
export const optionalPhone: ValidatorFn = (c) =>
  !String(c.value ?? '').trim() || normalizePhone(String(c.value)) ? null : { phone: true };
export function whatsappLink(number: string, message: string): string {
  const normalized = normalizePhone('+' + number);
  if (!normalized) throw new Error('Número de WhatsApp inválido.');
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
export function individualMessage(groupName: string, link: string): string {
  return `🎄 Operação Noel — Meu Amigo Secreto\n\nMinha participação no grupo ${groupName} está confirmada!\n\n🎁 Meu acesso individual:\n\n${link}\n\n🔒 Este link é pessoal e secreto. Não compartilhar.`;
}
