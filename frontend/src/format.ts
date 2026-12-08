import type { Category, OrderStatus, PaymentMethod, Service } from './types';

export const CATEGORIES: Record<Category, string> = {
  law: 'Юристы',
  accounting: 'Бухгалтерия',
  business: 'Открыть и закрыть бизнес',
  documents: 'Документы',
};

export const money = (n: number) => `${Math.round(n).toLocaleString('ru-RU')} ₸`;
export const priceText = (s: Pick<Service, 'price' | 'priceFrom'>) => (s.priceFrom ? 'от ' : '') + money(s.price);

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const DAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
/** Время показываем по Казахстану (UTC+5), где бы ни находился клиент. */
const TZ = 'Asia/Almaty';

function parts(iso: string) {
  const d = new Date(iso);
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short',
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return { day: +get('day'), month: +get('month') - 1, hour: get('hour'), minute: get('minute') };
}

export const dateText = (iso: string) => {
  const p = parts(iso);
  return `${p.day} ${MONTHS[p.month]}`;
};
export const dateTimeText = (iso: string) => {
  const p = parts(iso);
  return `${p.day} ${MONTHS[p.month]}, ${p.hour}:${p.minute}`;
};
/** "2026-12-09" → "ср, 9 декабря" */
export const dayLabel = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return `${DAYS[date.getUTCDay()]}, ${d} ${MONTHS[m - 1]}`;
};

export const STATUS: Record<OrderStatus, [string, 'ok' | 'work' | 'wait' | 'off']> = {
  pendingPayment: ['Ожидает оплаты', 'wait'],
  awaitingInvoice: ['Ожидает оплаты по счёту', 'wait'],
  paid: ['Оплачен', 'ok'],
  inProgress: ['В работе', 'work'],
  completed: ['Готово', 'ok'],
  cancelled: ['Отменён', 'off'],
  refunded: ['Возврат', 'off'],
};

export const PAY: Record<PaymentMethod, [string, string]> = {
  kaspi: ['Kaspi', 'QR или переход в приложение'],
  card: ['Банковская карта', 'Visa, Mastercard'],
  invoice: ['Счёт для компании', 'Оплата по безналу'],
};
