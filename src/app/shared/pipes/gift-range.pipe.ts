import { Pipe, PipeTransform } from '@angular/core';
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export function formatGiftRange(min: number | null, max: number | null): string {
  if (min === null && max === null) return 'Valor não definido';
  if (min === null) return `Até ${currency.format(max!)}`;
  if (max === null) return `A partir de ${currency.format(min)}`;
  return min === max
    ? currency.format(min)
    : `De ${currency.format(min)} a ${currency.format(max)}`;
}
@Pipe({ name: 'giftRange', standalone: true })
export class GiftRangePipe implements PipeTransform {
  transform(group: { minGiftAmount: number | null; maxGiftAmount: number | null }): string {
    return formatGiftRange(group.minGiftAmount, group.maxGiftAmount);
  }
}
