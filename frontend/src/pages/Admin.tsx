import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { dateText, dateTimeText, money, PAY, STATUS } from '../format';
import type { Order, OrderStatus } from '../types';
import { StatusBadge } from './Cabinet';
import { Confirm, DocumentLink } from '../components/DocumentLink';

const FILTERS: (OrderStatus | 'all')[] = ['all', 'pendingPayment', 'awaitingInvoice', 'paid', 'inProgress', 'completed', 'cancelled', 'refunded'];

/** Заказы клиентов: администратор видит все, специалист — назначенные ему. */
export function Admin() {
  const { me, ready } = useAuth();
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ text: string; go: () => void } | null>(null);
  const isAdmin = me?.role === 'admin';
  const staff = isAdmin || me?.role === 'specialist';

  const load = useCallback(() => {
    if (!staff) return;
    setOrders(null);
    api.adminOrders(filter === 'all' ? undefined : filter).then(setOrders).catch((e) => setError(e.message));
  }, [staff, filter]);
  useEffect(load, [load]);

  function run(o: Order, action: () => Promise<Order>, confirmText?: string) {
    if (confirmText) { setAsk({ text: confirmText, go: () => { setAsk(null); exec(o, action); } }); return; }
    exec(o, action);
  }

  async function exec(o: Order, action: () => Promise<Order>) {
    setBusy(o.id); setError('');
    try {
      const updated = await action();
      setOrders((list) => list?.map((x) => (x.id === updated.id ? updated : x)) ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка');
    } finally {
      setBusy(null);
    }
  }

  if (!ready) return null;
  if (!staff) {
    return <section className="band"><div className="wrap"><h2>Нет доступа</h2><p className="note">Раздел для администраторов и специалистов.</p></div></section>;
  }

  return (
    <section className="band soft" style={{ minHeight: '60vh' }}>
      <div className="wrap">
        <div className="head">
          <h2>{isAdmin ? 'Все заказы' : 'Мои клиенты'}</h2>
          <div className="tabs">
            {FILTERS.map((f) => (
              <button key={f} className="tab" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f === 'all' ? 'Все' : STATUS[f][0]}
              </button>
            ))}
          </div>
        </div>
        {error && <div className="alert">{error}</div>}
        <div className="panel scroll">
          {orders === null ? <p className="note">Загружаем…</p> : orders.length === 0 ? <p className="empty">Заказов с таким статусом нет.</p> : (
            <table className="stack">
              <thead>
                <tr><th>Заказ</th><th>Клиент</th><th>Услуга</th><th>Когда</th><th className="num">Сумма</th><th>Статус</th><th>Действия</th></tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td data-l="Заказ">№{o.number}<div className="note">{dateText(o.createdAt)}</div></td>
                    <td data-l="Клиент">
                      {o.clientName}
                      <div className="note">{o.clientPhone || o.clientEmail}{o.bin ? `, БИН ${o.bin}` : ''}</div>
                    </td>
                    <td data-l="Услуга">
                      {o.serviceName}
                      <div className="note">{o.specialistName ?? 'Специалист не назначен'}</div>
                      {o.comment && <div className="note">«{o.comment}»</div>}
                    </td>
                    <td data-l="Когда">{o.startsAt ? dateTimeText(o.startsAt) : '—'}</td>
                    <td className="num" data-l="Сумма">{money(o.amount)}<div className="note">{PAY[o.paymentMethod][0]}</div></td>
                    <td data-l="Статус"><StatusBadge order={o} /></td>
                    <td data-l="Действия">
                      <div className="acts">
                        {o.status === 'paid' && (
                          <button className="btn small" disabled={busy === o.id} onClick={() => run(o, () => api.setStatus(o.id, 'inProgress'))}>Взять в работу</button>
                        )}
                        {(o.status === 'paid' || o.status === 'inProgress') && (
                          <button className="btn small" disabled={busy === o.id} onClick={() => run(o, () => api.setStatus(o.id, 'completed'))}>Готово</button>
                        )}
                        {isAdmin && o.status === 'awaitingInvoice' && (
                          <button className="btn small" disabled={busy === o.id}
                            onClick={() => run(o, () => api.confirmPayment(o.id), `Подтвердить, что оплата по заказу №${o.number} поступила?`)}>
                            Оплата поступила
                          </button>
                        )}
                        {isAdmin && (o.status === 'pendingPayment' || o.status === 'awaitingInvoice') && (
                          <button className="btn ghost small" disabled={busy === o.id}
                            onClick={() => run(o, () => api.setStatus(o.id, 'cancelled'), `Отменить заказ №${o.number}?`)}>Отменить</button>
                        )}
                        {isAdmin && (o.status === 'paid' || o.status === 'inProgress') && (
                          <button className="btn ghost small" disabled={busy === o.id}
                            onClick={() => run(o, () => api.setStatus(o.id, 'refunded'), `Вернуть клиенту ${money(o.amount)} по заказу №${o.number}? Это действие нельзя отменить.`)}>
                            Вернуть деньги
                          </button>
                        )}
                        {o.documents.map((d) => (
                          <DocumentLink key={d.id} order={o} doc={d} label={d.title} />
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {ask && <Confirm text={ask.text} onYes={ask.go} onNo={() => setAsk(null)} />}
    </section>
  );
}
