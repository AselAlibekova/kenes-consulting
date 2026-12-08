import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { dayLabel, PAY, priceText } from '../format';
import type { CustomerType, Order, PaymentMethod, Service, SlotDay, Specialist } from '../types';
import { AuthForm } from './AuthForm';
import { Modal } from './Modal';
import { Stamp } from './HeroScene';

type Step = 'when' | 'who' | 'pay' | 'done';
const STEPS: Step[] = ['when', 'who', 'pay', 'done'];

/**
 * Оформление заказа: время и специалист → вход и данные заказчика → оплата → готово.
 * Заказ создаётся на сервере только на шаге оплаты, чтобы не держать время зря.
 */
export function OrderModal({ service, specialists, presetSpecialist, onClose }: {
  service: Service;
  specialists: Specialist[];
  presetSpecialist?: string;
  onClose: () => void;
}) {
  const { me } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState<Step>('when');
  const [spec, setSpec] = useState(presetSpecialist ?? '');
  const [days, setDays] = useState<SlotDay[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [type, setType] = useState<CustomerType>('person');
  const [bin, setBin] = useState('');
  const [comment, setComment] = useState('');
  const [pay, setPay] = useState<PaymentMethod>('kaspi');
  const [err, setErr] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [reload, setReload] = useState(0);

  const ownSpecialists = specialists.filter((s) => s.category === service.category);

  useEffect(() => {
    if (!service.requiresSlot) return;
    setDays(null);
    api.slots(service.id, spec || undefined)
      .then((d) => {
        setDays(d);
        setDay((cur) => cur && d.some((x) => x.date === cur) ? cur : d[0]?.date ?? null);
      })
      .catch((e) => setGeneral(e.message));
  }, [service, spec, reload]);

  // Если выбранное время стало недоступно (сменили специалиста), сбрасываем его.
  useEffect(() => {
    if (!days || !startsAt) return;
    const ok = days.some((d) => d.slots.some((s) => s.startsAt === startsAt && s.available));
    if (!ok) setStartsAt(null);
  }, [days, startsAt]);

  useEffect(() => { if (type === 'person' && pay === 'invoice') setPay('kaspi'); }, [type, pay]);

  function next() {
    setErr({}); setGeneral('');
    if (step === 'when') {
      if (service.requiresSlot && !startsAt) { setErr({ startsAt: 'Выберите день и свободное время' }); return; }
      setStep('who');
    } else if (step === 'who') {
      if (type === 'company' && !/^\d{12}$/.test(bin)) { setErr({ bin: 'БИН или ИИН — 12 цифр' }); return; }
      setStep('pay');
    }
  }

  async function submit() {
    setBusy(true); setErr({}); setGeneral('');
    try {
      const created = order ?? await api.createOrder({
        serviceId: service.id,
        specialistId: spec || null,
        startsAt,
        customerType: type,
        bin: type === 'company' ? bin : null,
        paymentMethod: pay,
        comment: comment.trim() || null,
      });
      setOrder(created);
      const res = await api.pay(created.id);
      if (res.redirectUrl) { window.location.href = res.redirectUrl; return; }
      setOrder(res.order);
      setStep('done');
    } catch (e) {
      if (e instanceof ApiError) {
        setErr(e.fields);
        setGeneral(e.message);
        if (e.fields.startsAt) { setOrder(null); setStep('when'); setReload((r) => r + 1); }
      } else setGeneral('Что-то пошло не так. Попробуйте ещё раз');
    } finally {
      setBusy(false);
    }
  }

  const idx = STEPS.indexOf(step);
  const slotsOfDay = days?.find((d) => d.date === day)?.slots ?? [];

  return (
    <Modal title={service.name} onClose={onClose}>
      <div className="prog">{STEPS.map((s, i) => <i key={s} className={i <= idx ? 'on' : ''} />)}</div>
      <div className="sum"><span>{service.term}</span><b className="nw">{priceText(service)}</b></div>
      {general && step !== 'done' && <div className="alert">{general}</div>}

      {step === 'when' && (
        <>
          <div className="f">
            <label htmlFor="o-spec">Специалист</label>
            <select id="o-spec" value={spec} onChange={(e) => setSpec(e.target.value)}>
              <option value="">Любой свободный</option>
              {ownSpecialists.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.title.toLowerCase()}</option>)}
            </select>
          </div>
          {service.requiresSlot && (
            <>
              <div className="f">
                <span className="lbl">День</span>
                <div className="opts">
                  {days === null ? <span className="note">Загружаем расписание…</span> : days.map((d) => (
                    <button key={d.date} type="button" className="opt" aria-pressed={day === d.date}
                      disabled={!d.slots.some((s) => s.available)} onClick={() => { setDay(d.date); setStartsAt(null); }}>
                      {dayLabel(d.date)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="f">
                <span className="lbl">Время, по Астане</span>
                <div className="opts">
                  {slotsOfDay.map((s) => (
                    <button key={s.startsAt} type="button" className="opt" aria-pressed={startsAt === s.startsAt}
                      disabled={!s.available} onClick={() => setStartsAt(s.startsAt)}>{s.time}</button>
                  ))}
                </div>
                {err.startsAt && <div className="err">{err.startsAt}</div>}
              </div>
            </>
          )}
          <div className="f">
            <label htmlFor="o-comment">Кратко опишите задачу</label>
            <textarea id="o-comment" rows={3} value={comment} onChange={(e) => setComment(e.target.value)}
              placeholder="Например: нужно проверить договор аренды офиса перед подписанием" />
          </div>
        </>
      )}

      {step === 'who' && (me ? (
        <>
          <p>Заказ оформляется на <b>{me.name}</b>, {me.email}. Туда придут договор и чек.</p>
          <div className="f">
            <span className="lbl">Кто заказывает</span>
            <div className="opts">
              <button type="button" className="opt" aria-pressed={type === 'person'} onClick={() => setType('person')}>Частное лицо</button>
              <button type="button" className="opt" aria-pressed={type === 'company'} onClick={() => setType('company')}>ИП или ТОО</button>
            </div>
          </div>
          {type === 'company' && (
            <div className="f">
              <label htmlFor="o-bin">БИН или ИИН</label>
              <input id="o-bin" inputMode="numeric" maxLength={12} value={bin} aria-invalid={!!err.bin}
                onChange={(e) => setBin(e.target.value.replace(/\D/g, ''))} />
              {err.bin && <div className="err">{err.bin}</div>}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="note">Создайте аккаунт или войдите: в кабинете будут заказы, документы и чеки.</p>
          <AuthForm startWith="register" onDone={() => { /* остаёмся на шаге, форма сменится на данные заказчика */ }} />
        </>
      ))}

      {step === 'pay' && (
        <>
          <div className="f">
            <span className="lbl">Способ оплаты</span>
            <div className="opts pays">
              {(Object.keys(PAY) as PaymentMethod[]).filter((k) => k !== 'invoice' || type === 'company').map((k) => (
                <button key={k} type="button" className="opt" aria-pressed={pay === k} onClick={() => setPay(k)}>
                  {PAY[k][0]}<small>{PAY[k][1]}</small>
                </button>
              ))}
            </div>
          </div>
          <p className="note">
            {pay === 'invoice'
              ? 'Счёт появится в личном кабинете. Работа начнётся после поступления оплаты.'
              : 'Нажимая «Оплатить», вы принимаете договор-оферту.'}
          </p>
        </>
      )}

      {step === 'done' && order && (
        <div className="done">
          <Stamp />
          <h3>{order.status === 'awaitingInvoice' ? 'Заказ создан' : 'Оплачено'}</h3>
          <p>Заказ №{order.number} в личном кабинете. {order.status === 'awaitingInvoice'
            ? 'Счёт на оплату уже там.' : 'Договор-оферта и чек уже там.'}</p>
        </div>
      )}

      <div className="act">
        {step === 'done' || step === 'when'
          ? <button type="button" className="btn ghost" onClick={onClose}>{step === 'done' ? 'Закрыть' : 'Отмена'}</button>
          : <button type="button" className="btn ghost" onClick={() => setStep(STEPS[idx - 1])}>Назад</button>}
        {step === 'when' && <button type="button" className="btn" onClick={next}>Далее</button>}
        {step === 'who' && me && <button type="button" className="btn" onClick={next}>К оплате</button>}
        {step === 'pay' && (
          <button type="button" className="btn" disabled={busy} onClick={submit}>
            {busy ? 'Оплачиваем…' : pay === 'invoice' ? 'Получить счёт' : `Оплатить ${priceText(service)}`}
          </button>
        )}
        {step === 'done' && <button type="button" className="btn" onClick={() => { onClose(); nav('/cabinet'); }}>Открыть кабинет</button>}
      </div>
    </Modal>
  );
}
