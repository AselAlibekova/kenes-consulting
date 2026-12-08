import type { Order, OrderDocument } from './types';
import { dateTimeText, money, PAY } from './format';

const e = (s: string | null | undefined) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Печатная форма документа для демо-режима (на сервере то же делает DocumentRenderer.cs). */
export function renderDocument(o: Order, d: OrderDocument): string {
  const text: Record<OrderDocument['kind'], string> = {
    offer: 'Оплачивая заказ, Заказчик принимает условия публичной оферты Исполнителя. Исполнитель оказывает услугу в указанный срок. Если услуга не оказана, деньги возвращаются тем же способом, которым была проведена оплата.',
    invoice: `Оплатите счёт в течение 3 рабочих дней. В назначении платежа укажите: «Оплата по заказу №${o.number}». Работа начнётся после поступления денег.`,
    receipt: `Оплата получена ${o.paidAt ? dateTimeText(o.paidAt) : ''}. Способ оплаты: ${PAY[o.paymentMethod][0]}.`,
    act: `Услуга оказана в полном объёме ${o.completedAt ? dateTimeText(o.completedAt) : ''}. Заказчик претензий по объёму, качеству и срокам не имеет.`,
  };
  const row = (k: string, v: string) => `<tr><th>${k}</th><td>${v}</td></tr>`;
  return `
    <div class="docp">
      <h3>${e(d.title)} к заказу №${o.number}</h3>
      <p class="note">от ${dateTimeText(d.createdAt)}</p>
      <table>
        ${row('Исполнитель', 'ТОО «Кеңес», БИН 000000000000, Астана')}
        ${row('Заказчик', `${e(o.clientName)}${o.bin ? `, БИН/ИИН ${e(o.bin)}` : ''}<br>${e(o.clientEmail)}, ${e(o.clientPhone)}`)}
        ${row('Услуга', e(o.serviceName))}
        ${o.specialistName ? row('Специалист', e(o.specialistName)) : ''}
        ${o.startsAt ? row('Время', dateTimeText(o.startsAt)) : ''}
        ${row('Сумма', `<b>${money(o.amount)}</b>, без НДС`)}
      </table>
      <p>${text[d.kind]}</p>
      <div class="seal">КЕҢЕС</div>
    </div>`;
}
