import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { dateText, dateTimeText, money, PAY, STATUS } from '../format';
import type { Order } from '../types';
import { AuthForm } from '../components/AuthForm';

type Tab = 'orders' | 'docs' | 'pays';
const TABS: [Tab, string][] = [['orders', 'Заказы'], ['docs', 'Документы'], ['pays', 'Платежи']];

export function StatusBadge({ order }: { order: Order }) {
  const [text, cls] = STATUS[order.status];
  return <span className={`st ${cls}`}>{text}</span>;
}

export function Cabinet() {
  const { me, ready } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [tab, setTab] = useState<Tab>('orders');
  const [error, setError] = useState('');
  const [paying, setPaying] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!me) return;
    api.myOrders().then(setOrders).catch((e) => setError(e.message));
  }, [me]);
  useEffect(load, [load]);

  async function payAgain(o: Order) {
    setPaying(o.id); setError('');
    try {
      const res = await api.pay(o.id);
      if (res.redirectUrl) { window.location.href = res.redirectUrl; return; }
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка оплаты');
    } finally {
      setPaying(null);
    }
  }

  if (!ready) return <section className="band"><div className="wrap note">Загружаем…</div></section>;

  if (!me) {
    return (
      <section className="band soft">
        <div className="wrap" style={{ maxWidth: 520 }}>
          <h2 style={{ marginBottom: 20 }}>Личный кабинет</h2>
          <div className="panel"><AuthForm onDone={() => undefined} /></div>
        </div>
      </section>
    );
  }

  const docs = (orders ?? []).flatMap((o) => o.documents.map((d) => ({ o, d })));
  const pays = (orders ?? []).flatMap((o) => o.payments.map((p) => ({ o, p })));

  return (
    <section className="band soft" style={{ minHeight: '60vh' }}>
      <div className="wrap">
        <div className="head">
          <h2>Личный кабинет</h2>
          <div className="tabs">
            {TABS.map(([k, v]) => <button key={k} className="tab" aria-pressed={tab === k} onClick={() => setTab(k)}>{v}</button>)}
          </div>
        </div>
        {error && <div className="alert">{error}</div>}
        <div className="panel scroll">
          {orders === null ? <p className="note">Загружаем заказы…</p>
            : orders.length === 0 ? <p className="empty">Заказов пока нет. Выберите услугу на главной странице.</p>
            : tab === 'orders' ? (
              <table className="stack">
                <thead><tr><th>Заказ</th><th>Услуга</th><th>Специалист</th><th>Дата</th><th className="num">Сумма</th><th>Статус</th><th /></tr></thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td data-l="Заказ">№{o.number}</td>
                      <td data-l="Услуга">{o.serviceName}</td>
                      <td data-l="Специалист">{o.specialistName ?? 'Назначим свободного'}</td>
                      <td data-l="Дата">{o.startsAt ? dateTimeText(o.startsAt) : dateText(o.createdAt)}</td>
                      <td className="num" data-l="Сумма">{money(o.amount)}</td>
                      <td data-l="Статус"><StatusBadge order={o} /></td>
                      <td data-l="">
                        {o.status === 'pendingPayment' && (
                          <button className="btn small" disabled={paying === o.id} onClick={() => payAgain(o)}>Оплатить</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : tab === 'docs' ? (
              docs.length === 0 ? <p className="empty">Документы появятся после оплаты заказа.</p> : (
                <table className="stack">
                  <thead><tr><th>Документ</th><th>Заказ</th><th>Дата</th><th /></tr></thead>
                  <tbody>
                    {docs.map(({ o, d }) => (
                      <tr key={d.id}>
                        <td data-l="Документ">{d.title}</td>
                        <td data-l="Заказ">№{o.number}, {o.serviceName}</td>
                        <td data-l="Дата">{dateText(d.createdAt)}</td>
                        <td data-l=""><a className="btn ghost small" href={api.documentUrl(o.id, d.id)} target="_blank" rel="noreferrer">Открыть</a></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : (
              pays.length === 0 ? <p className="empty">Платежей пока нет.</p> : (
                <table className="stack">
                  <thead><tr><th>Заказ</th><th>Способ</th><th>Дата</th><th className="num">Сумма</th><th>Статус</th></tr></thead>
                  <tbody>
                    {pays.map(({ o, p }) => (
                      <tr key={p.id}>
                        <td data-l="Заказ">№{o.number}</td>
                        <td data-l="Способ">{PAY[p.method][0]}</td>
                        <td data-l="Дата">{dateText(p.completedAt ?? p.createdAt)}</td>
                        <td className="num" data-l="Сумма">{money(p.amount)}</td>
                        <td data-l="Статус">
                          <span className={`st ${p.status === 'succeeded' ? 'ok' : p.status === 'pending' ? 'wait' : 'off'}`}>
                            {{ succeeded: 'Оплачен', pending: 'Ожидает', failed: 'Не прошёл', refunded: 'Возвращён' }[p.status]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}
        </div>
      </div>
    </section>
  );
}
