import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { CATEGORIES, money, priceText } from '../format';
import type { Category, Service, Specialist } from '../types';
import { HeroScene } from '../components/HeroScene';
import { OrderModal } from '../components/OrderModal';

const QUICK = ['Регистрация ТОО', 'Декларация ИП', 'Проверка договора', 'Консультация юриста'];

export function Home() {
  const [services, setServices] = useState<Service[] | null>(null);
  const [people, setPeople] = useState<Specialist[]>([]);
  const [error, setError] = useState('');
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [query, setQuery] = useState('');
  const [ordering, setOrdering] = useState<{ service: Service; specialist?: string } | null>(null);

  useEffect(() => {
    Promise.all([api.services(), api.specialists()])
      .then(([s, p]) => { setServices(s); setPeople(p); })
      .catch((e) => setError(e.message));
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (services ?? []).filter((s) =>
      (cat === 'all' || s.category === cat) && (!q || `${s.name} ${s.description}`.toLowerCase().includes(q)));
  }, [services, cat, query]);

  const byId = (id: string | null) => services?.find((s) => s.id === id);
  const consult = byId('law-consult') ?? services?.find((s) => s.requiresSlot);

  function search(q: string) {
    setQuery(q); setCat('all');
    document.getElementById('services')?.scrollIntoView();
  }

  return (
    <>
      <section className="band hero">
        <div className="wrap">
          <div>
            <h1>Юрист и бухгалтер онлайн с оплатой прямо на сайте</h1>
            <p>Выберите услугу, запишитесь к специалисту на удобное время и оплатите через Kaspi или картой. Договор, акт и чек появятся в личном кабинете.</p>
            <form className="srch" onSubmit={(e) => { e.preventDefault(); search(query); }}>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Например: регистрация ТОО" aria-label="Поиск услуги" />
              <button className="btn">Найти</button>
            </form>
            <div className="chips">{QUICK.map((q) => <button key={q} className="chip" onClick={() => search(q)}>{q}</button>)}</div>
            <div className="facts">
              <span><b>Фиксированная цена</b>известна до оплаты</span>
              <span><b>Возврат денег</b>если услуга не оказана</span>
              <span><b>Документы</b>для ИП и ТОО</span>
            </div>
          </div>
          <HeroScene />
        </div>
      </section>

      <section className="band" id="services">
        <div className="wrap">
          <div className="head">
            <h2>Услуги</h2>
            <div className="tabs">
              {(['all', ...Object.keys(CATEGORIES)] as (Category | 'all')[]).map((k) => (
                <button key={k} className="tab" aria-pressed={cat === k} onClick={() => setCat(k)}>
                  {k === 'all' ? 'Все' : CATEGORIES[k]}
                </button>
              ))}
            </div>
          </div>
          {error && <div className="alert">Не удалось загрузить услуги: {error}</div>}
          <div className="grid">
            {services === null && !error && [0, 1, 2].map((i) => <div key={i} className="skeleton" />)}
            {list.map((s) => (
              <article key={s.id} className="svc">
                <span className="cat">{CATEGORIES[s.category]}</span>
                <h3>{s.name}</h3>
                <p>{s.description}</p>
                <div className="row">
                  <div><div className="price">{priceText(s)}</div><div className="term">{s.term}</div></div>
                  <button className="btn" onClick={() => setOrdering({ service: s })}>Заказать</button>
                </div>
              </article>
            ))}
            {services !== null && list.length === 0 && (
              <div className="empty">
                По запросу «{query}» ничего не нашлось. Попробуйте другое слово
                {consult && <> или <button className="link" onClick={() => setOrdering({ service: consult })}>запишитесь на консультацию</button></>}.
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="band people" id="people">
        <div className="wrap">
          <div className="head"><h2>Специалисты</h2></div>
          <div className="grid">
            {people.map((p) => {
              const svc = byId(p.consultationServiceId);
              return (
                <article key={p.id} className="pc">
                  <div className="av" style={{ background: p.color }}>{p.initials}</div>
                  <div>
                    <h3>{p.name}</h3>
                    <div className="role">{p.title}</div>
                    <ul>
                      <li>Опыт: {p.yearsExperience} лет</li>
                      <li>Языки: {p.languages}</li>
                      {svc && <li>Консультация: <span className="nw">{money(svc.price)}</span></li>}
                    </ul>
                    {svc && <button className="btn ghost" onClick={() => setOrdering({ service: svc, specialist: p.id })}>Записаться</button>}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="band" id="how">
        <div className="wrap">
          <h2 style={{ marginBottom: 32 }}>Как это работает</h2>
          <ol className="steps">
            <li><h3>Выберите услугу</h3><p>Цена и срок указаны заранее. Можно выбрать конкретного специалиста.</p></li>
            <li><h3>Запишитесь и оплатите</h3><p>Kaspi, банковская карта или счёт для компании. Деньги возвращаются, если услуга не оказана.</p></li>
            <li><h3>Получите результат</h3><p>Видеозвонок, переписка или готовые документы.</p></li>
            <li><h3>Закрывающие документы</h3><p>Договор-оферта, акт выполненных работ и чек сохраняются в кабинете.</p></li>
          </ol>
        </div>
      </section>

      <section className="band soft" id="faq">
        <div className="wrap faq">
          <h2>Частые вопросы</h2>
          <div>
            <details open><summary>Как проходит оплата?</summary><p>Оплата проходит на сайте через Kaspi или банковской картой. Компании могут получить счёт: работа начинается после поступления денег.</p></details>
            <details><summary>Что если услугу не оказали?</summary><p>Если специалист не вышел на связь или не выполнил работу в срок, деньги возвращаются тем же способом, которым вы платили.</p></details>
            <details><summary>Какие документы я получу?</summary><p>Договор-оферту при оплате, а после оказания услуги — акт выполненных работ и чек. Для ТОО выставляем счёт-фактуру.</p></details>
            <details><summary>Можно ли выбрать специалиста?</summary><p>Да. Запишитесь из карточки специалиста или выберите его при оформлении заказа. Если не выбирать, назначим свободного.</p></details>
          </div>
        </div>
      </section>

      <section className="band cta">
        <div className="wrap">
          <h2>Не знаете, какая услуга нужна? Начните с консультации</h2>
          {consult && <button className="btn" onClick={() => setOrdering({ service: consult })}>Записаться на консультацию</button>}
        </div>
      </section>

      {ordering && (
        <OrderModal service={ordering.service} specialists={people} presetSpecialist={ordering.specialist}
          onClose={() => setOrdering(null)} />
      )}
    </>
  );
}
