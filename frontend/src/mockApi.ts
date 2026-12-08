/**
 * Демо-режим без сервера (npm run demo / npm run build:demo).
 * Повторяет правила бэкенда: расписание, заказы, оплату, статусы и документы,
 * но хранит всё в браузере. Нужен, чтобы показать сайт заказчику без запуска API и базы.
 */
import { ApiError } from './errors';
import { renderDocument } from './documents';
import type {
  Category, CustomerType, Me, Order, OrderDocument, OrderStatus, PayResponse, PaymentMethod, Role, Service, SlotDay, Specialist,
} from './types';

const OFFSET_H = 5;
const TIMES = ['10:00', '11:30', '14:00', '15:30', '17:00'];
const DAYS_AHEAD = 6;

const SERVICES: Service[] = [
  ['law-consult', 'law', 'Консультация юриста', 'Видеозвонок 45 минут: разбор ситуации и план действий.', 'в день записи', 15000, false, true],
  ['law-contract', 'law', 'Составление договора', 'Договор поставки, услуг, аренды или займа под вашу сделку.', '1–2 рабочих дня', 25000],
  ['law-review', 'law', 'Проверка договора', 'Риски, спорные пункты и правки в режиме исправлений.', '1 рабочий день', 12000],
  ['law-claim', 'law', 'Претензия или исковое заявление', 'Подготовка документа и инструкция, куда его подать.', '3 рабочих дня', 35000],
  ['acc-consult', 'accounting', 'Консультация бухгалтера', 'Налоги, режим налогообложения, зарплата, ЭСФ. 45 минут.', 'в день записи', 12000, false, true],
  ['acc-910', 'accounting', 'Декларация ИП по форме 910', 'Расчёт налогов и сдача отчёта за полугодие.', '2 рабочих дня', 20000],
  ['acc-llp', 'accounting', 'Бухгалтерия ТОО под ключ', 'Первичка, отчётность, зарплата. Оплата помесячно.', 'ежемесячно', 60000, true],
  ['biz-ip', 'business', 'Регистрация ИП', 'Подача уведомления через eGov, выбор режима налогов.', '1 рабочий день', 10000],
  ['biz-llp', 'business', 'Регистрация ТОО', 'Устав, решение учредителя, регистрация и открытие счёта.', '3–5 рабочих дней', 45000],
  ['biz-close', 'business', 'Ликвидация ТОО', 'Полное сопровождение до снятия с учёта.', 'от 2 месяцев', 90000, true],
  ['doc-poa', 'documents', 'Доверенность или заявление', 'Типовой документ под вашу ситуацию.', 'в течение дня', 8000],
].map(([id, category, name, description, term, price, priceFrom = false, requiresSlot = false]) =>
  ({ id, category, name, description, term, price, priceFrom, requiresSlot }) as Service);

interface SpecRow extends Specialist { userId: string }
const SPECS: SpecRow[] = [
  ['s1', 'u-aigerim', 'Айгерим Сапарова', 'Юрист по договорам', 'law', 9, 'русский, казахский', 'АС', '#2338c4'],
  ['s2', 'u-daniyar', 'Данияр Ахметов', 'Юрист по судебным спорам', 'law', 12, 'русский, казахский', 'ДА', '#0d7a74'],
  ['s3', 'u-madina', 'Мадина Ким', 'Бухгалтер ИП и ТОО', 'accounting', 7, 'русский', 'МК', '#b2457a'],
  ['s4', 'u-erlan', 'Ерлан Жумабеков', 'Налоговый консультант', 'accounting', 15, 'русский, казахский, английский', 'ЕЖ', '#6a4fc9'],
].map(([id, userId, name, title, category, yearsExperience, languages, initials, color]) => ({
  id, userId, name, title, category, yearsExperience, languages, initials, color,
  consultationServiceId: category === 'law' ? 'law-consult' : 'acc-consult',
}) as SpecRow);

interface UserRow extends Me { password: string }
interface Db { users: UserRow[]; orders: Order[]; seq: number; session: string | null }
const KEY = 'kenes-demo-v1';

const nowIso = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

function grid() {
  const local = new Date(Date.now() + OFFSET_H * 3600e3);
  const out: { date: string; startsAt: string; time: string }[] = [];
  let y = local.getUTCFullYear(), m = local.getUTCMonth(), d = local.getUTCDate(), added = 0;
  while (added < DAYS_AHEAD) {
    d += 1;
    const day = new Date(Date.UTC(y, m, d));
    if (day.getUTCDay() === 0) continue;
    added++;
    y = day.getUTCFullYear(); m = day.getUTCMonth(); d = day.getUTCDate();
    const date = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    for (const t of TIMES) {
      const [hh, mm] = t.split(':').map(Number);
      out.push({ date, time: t, startsAt: new Date(Date.UTC(y, m, d, hh - OFFSET_H, mm)).toISOString() });
    }
  }
  return out;
}

function seed(): Db {
  const users: UserRow[] = [
    { id: 'u-admin', email: 'admin@kenes.local', password: 'Admin12345', name: 'Администратор', phone: '', role: 'admin' },
    { id: 'u-client', email: 'client@kenes.local', password: 'Client12345', name: 'Алия Нурланова', phone: '+77010000001', role: 'client' },
    ...SPECS.map((s) => ({ id: s.userId, email: `${s.userId.slice(2)}@kenes.local`, password: 'Specialist123', name: s.name, phone: '', role: 'specialist' as Role })),
  ];
  const db: Db = { users, orders: [], seq: 1001, session: null };
  const g = grid();
  const ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
  const mk = (svc: string, spec: string | null, startsAt: string | null, pay: PaymentMethod, type: CustomerType, status: OrderStatus, created: string, bin: string | null = null, comment: string | null = null) => {
    const o = build(db, 'u-client', svc, spec, startsAt, type, bin, pay, comment, created);
    if (status !== 'pendingPayment') {
      o.documents.push(doc('offer', 'Договор-оферта', created));
      if (pay === 'invoice') o.documents.push(doc('invoice', 'Счёт на оплату', created));
    }
    if (status === 'awaitingInvoice') o.payments.push({ id: uid(), method: pay, amount: o.amount, status: 'pending', createdAt: created, completedAt: null });
    if (['paid', 'inProgress', 'completed'].includes(status)) {
      o.paidAt = created;
      o.payments.push({ id: uid(), method: pay, amount: o.amount, status: 'succeeded', createdAt: created, completedAt: created });
      o.documents.push(doc('receipt', 'Чек об оплате', created));
    }
    if (status === 'completed') { o.completedAt = ago(1); o.documents.push(doc('act', 'Акт выполненных работ', ago(1))); }
    o.status = status;
    db.orders.push(o);
  };
  mk('acc-910', 's3', null, 'kaspi', 'company', 'completed', ago(20), '900101300123', 'Отчёт за первое полугодие');
  mk('biz-llp', null, null, 'invoice', 'company', 'awaitingInvoice', ago(2), '900101300123', 'Открываем ТОО на двух учредителей');
  mk('law-consult', 's1', g[1].startsAt, 'card', 'person', 'paid', ago(0.2), null, 'Вопрос по договору аренды');
  return db;
}

function doc(kind: OrderDocument['kind'], title: string, createdAt = nowIso()): OrderDocument {
  return { id: uid(), kind, title, createdAt };
}

function build(db: Db, clientId: string, serviceId: string, specialistId: string | null, startsAt: string | null,
  customerType: CustomerType, bin: string | null, paymentMethod: PaymentMethod, comment: string | null, createdAt = nowIso()): Order {
  const s = SERVICES.find((x) => x.id === serviceId)!;
  const c = db.users.find((u) => u.id === clientId)!;
  const sp = SPECS.find((x) => x.id === specialistId);
  return {
    id: uid(), number: db.seq++, serviceId, serviceName: s.name, specialistId: sp?.id ?? null, specialistName: sp?.name ?? null,
    startsAt, amount: s.price, customerType, bin, paymentMethod, status: 'pendingPayment', createdAt, paidAt: null, completedAt: null,
    clientName: c.name, clientEmail: c.email, clientPhone: c.phone, comment, documents: [], payments: [],
  };
}

let db: Db;
try { db = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? seed(); } catch { db = seed(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* браузер без хранилища: данные живут до перезагрузки */ } };

const wait = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 150));
const fail = (status: number, field: string, msg: string): never => { throw new ApiError(status, msg, { [field]: msg }); };
const me = () => db.users.find((u) => u.id === db.session) ?? null;
const pub = (u: UserRow): Me => ({ id: u.id, email: u.email, name: u.name, phone: u.phone, role: u.role });
const needMe = () => me() ?? fail(401, 'auth', 'Нужно войти в аккаунт');
const isStaff = (u: UserRow) => u.role === 'admin' || u.role === 'specialist';
const canSee = (u: UserRow, o: Order) =>
  o.clientEmail === u.email || u.role === 'admin' || (u.role === 'specialist' && SPECS.find((s) => s.id === o.specialistId)?.userId === u.id);

const BLOCKING: OrderStatus[] = ['awaitingInvoice', 'paid', 'inProgress', 'completed', 'pendingPayment'];
const busy = (specId: string, startsAt: string) =>
  db.orders.some((o) => o.specialistId === specId && o.startsAt === startsAt && BLOCKING.includes(o.status));
const candidates = (cat: Category, spec?: string | null) => SPECS.filter((s) => s.category === cat && (!spec || s.id === spec));

function find(id: string) { return db.orders.find((o) => o.id === id) ?? fail(404, 'id', 'Заказ не найден'); }
function addDoc(o: Order, kind: OrderDocument['kind'], title: string) { if (!o.documents.some((d) => d.kind === kind)) o.documents.push(doc(kind, title)); }
function markPaid(o: Order) {
  const p = [...o.payments].reverse().find((x) => x.status === 'pending');
  if (p) { p.status = 'succeeded'; p.completedAt = nowIso(); }
  o.status = 'paid'; o.paidAt = nowIso();
  addDoc(o, 'receipt', 'Чек об оплате');
}

export const mockApi = {
  services: async (category?: Category) => wait(SERVICES.filter((s) => !category || s.category === category)),
  specialists: async () => wait(SPECS.map(({ userId: _u, ...s }) => s)),
  slots: async (serviceId: string, specialistId?: string): Promise<SlotDay[]> => {
    const s = SERVICES.find((x) => x.id === serviceId) ?? fail(404, 'serviceId', 'Услуга не найдена');
    if (!s.requiresSlot) return wait([]);
    const c = candidates(s.category, specialistId);
    const days = new Map<string, SlotDay>();
    for (const g of grid()) {
      if (!days.has(g.date)) days.set(g.date, { date: g.date, slots: [] });
      days.get(g.date)!.slots.push({ startsAt: g.startsAt, time: g.time, available: c.some((x) => !busy(x.id, g.startsAt)) });
    }
    return wait([...days.values()]);
  },

  me: async () => { const u = me(); if (!u) throw new ApiError(401, 'Нужно войти'); return wait(pub(u)); },
  login: async (email: string, password: string) => {
    const u = db.users.find((x) => x.email === email.trim().toLowerCase() && x.password === password)
      ?? fail(400, 'password', 'Неверная почта или пароль');
    db.session = u.id; save(); return wait(pub(u));
  },
  register: async (b: { name: string; email: string; phone: string; password: string }) => {
    const email = b.email.trim().toLowerCase(), digits = b.phone.replace(/\D/g, '');
    const errs: Record<string, string> = {};
    if (!b.name.trim()) errs.name = 'Укажите имя';
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = 'Нужна почта: туда придут договор и чек';
    else if (db.users.some((u) => u.email === email)) errs.email = 'Эта почта уже зарегистрирована. Войдите';
    if (digits.length !== 11) errs.phone = 'Номер в формате +7 700 000 00 00';
    if (b.password.length < 8) errs.password = 'Пароль — не меньше 8 символов';
    if (Object.keys(errs).length) throw new ApiError(400, Object.values(errs)[0], errs);
    const u: UserRow = { id: uid(), email, password: b.password, name: b.name.trim(), phone: '+' + digits, role: 'client' };
    db.users.push(u); db.session = u.id; save(); return wait(pub(u));
  },
  logout: async () => { db.session = null; save(); },

  myOrders: async () => { const u = needMe(); return wait(db.orders.filter((o) => o.clientEmail === u.email).reverse()); },
  createOrder: async (b: { serviceId: string; specialistId: string | null; startsAt: string | null; customerType: CustomerType; bin: string | null; paymentMethod: PaymentMethod; comment: string | null }) => {
    const u = needMe();
    const s = SERVICES.find((x) => x.id === b.serviceId) ?? fail(400, 'serviceId', 'Услуга не найдена');
    if (b.customerType === 'company' && !/^\d{12}$/.test(b.bin ?? '')) fail(400, 'bin', 'БИН или ИИН — 12 цифр');
    if (b.paymentMethod === 'invoice' && b.customerType !== 'company') fail(400, 'paymentMethod', 'Оплата по счёту доступна только ИП и компаниям');
    let spec = b.specialistId;
    if (s.requiresSlot) {
      if (!b.startsAt || !grid().some((g) => g.startsAt === b.startsAt)) fail(400, 'startsAt', 'Выберите день и время из расписания');
      spec = candidates(s.category, spec).find((c) => !busy(c.id, b.startsAt!))?.id ?? fail(409, 'startsAt', 'Это время уже заняли. Выберите другое');
    }
    const o = build(db, u.id, s.id, spec, s.requiresSlot ? b.startsAt : null, b.customerType, b.customerType === 'company' ? b.bin : null, b.paymentMethod, b.comment);
    db.orders.push(o); save(); return wait(o);
  },
  pay: async (orderId: string): Promise<PayResponse> => {
    const u = needMe(), o = find(orderId);
    if (o.clientEmail !== u.email) fail(404, 'id', 'Заказ не найден');
    if (o.status !== 'pendingPayment') fail(409, 'status', 'Этот заказ уже оплачен или отменён');
    o.payments.push({ id: uid(), method: o.paymentMethod, amount: o.amount, status: 'pending', createdAt: nowIso(), completedAt: null });
    addDoc(o, 'offer', 'Договор-оферта');
    if (o.paymentMethod === 'invoice') { o.status = 'awaitingInvoice'; addDoc(o, 'invoice', 'Счёт на оплату'); } else markPaid(o);
    save(); return wait({ order: o, redirectUrl: null });
  },
  documentUrl: (orderId: string, docId: string) => `#doc-${orderId}-${docId}`,
  documentHtml: async (orderId: string, docId: string) => {
    const u = needMe(), o = find(orderId);
    const d = (canSee(u, o) ? o.documents.find((x) => x.id === docId) : undefined) ?? fail(404, 'id', 'Документ не найден');
    return renderDocument(o, d);
  },

  adminOrders: async (status?: OrderStatus) => {
    const u = needMe(); if (!isStaff(u)) fail(403, 'auth', 'Нет доступа');
    return wait(db.orders.filter((o) => canSee(u, o) && (!status || o.status === status)).reverse());
  },
  setStatus: async (orderId: string, to: OrderStatus) => {
    const u = needMe(), o = find(orderId);
    if (!isStaff(u) || !canSee(u, o)) fail(404, 'id', 'Заказ не найден');
    const admin = u.role === 'admin', from = o.status;
    const ok = (from === 'paid' && to === 'inProgress')
      || ((from === 'paid' || from === 'inProgress') && to === 'completed')
      || (admin && (from === 'pendingPayment' || from === 'awaitingInvoice') && to === 'cancelled')
      || (admin && (from === 'paid' || from === 'inProgress') && to === 'refunded');
    if (!ok) fail(409, 'status', 'Нельзя перевести заказ в этот статус');
    if (to === 'completed') { o.completedAt = nowIso(); addDoc(o, 'act', 'Акт выполненных работ'); }
    if (to === 'refunded') o.payments.forEach((p) => { if (p.status === 'succeeded') p.status = 'refunded'; });
    o.status = to; save(); return wait(o);
  },
  confirmPayment: async (orderId: string) => {
    const u = needMe(), o = find(orderId);
    if (u.role !== 'admin') fail(403, 'auth', 'Нет доступа');
    if (o.status !== 'awaitingInvoice' && o.status !== 'pendingPayment') fail(409, 'status', 'Заказ не ожидает оплаты');
    markPaid(o); save(); return wait(o);
  },
};

export const resetDemo = () => { db = seed(); save(); };
