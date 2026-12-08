import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Modal } from './Modal';
import { AuthForm } from './AuthForm';
import { DEMO } from '../api';
import { resetDemo } from '../mockApi';

export function Logo() {
  return (
    <Link className="logo" to="/">
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="none" stroke="var(--blue)" strokeWidth="3" />
        <circle cx="20" cy="20" r="11" fill="none" stroke="var(--blue)" strokeWidth="1.5" strokeDasharray="2 2" />
        <path d="M14 20l4 4 8-9" fill="none" stroke="var(--blue)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Кеңес
    </Link>
  );
}

export function Header() {
  const { me, logout } = useAuth();
  const [login, setLogin] = useState(false);
  const nav = useNavigate();
  const staff = me?.role === 'admin' || me?.role === 'specialist';

  return (
    <header className="top">
      <div className="wrap">
        <Logo />
        <nav className="nav">
          <Link to="/#services">Услуги</Link>
          <Link to="/#people">Специалисты</Link>
          <Link to="/#how">Как это работает</Link>
          <NavLink to="/cabinet">Кабинет</NavLink>
          {staff && <NavLink to="/admin">Заказы клиентов</NavLink>}
        </nav>
        <div className="user">
          {me ? (
            <>
              <span className="note nw">{me.name}</span>
              <button className="btn ghost small" onClick={() => logout().then(() => nav('/'))}>Выйти</button>
            </>
          ) : (
            <button className="btn" onClick={() => setLogin(true)}>Войти</button>
          )}
        </div>
      </div>
      {login && (
        <Modal title="Вход" onClose={() => setLogin(false)}>
          <AuthForm onDone={() => { setLogin(false); nav('/cabinet'); }} />
        </Modal>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <div><Logo /><p className="note">Юридические и бухгалтерские услуги онлайн. Пример реквизитов: ТОО «Кеңес», БИН 000000000000.</p></div>
        <div><b>Контакты</b>+7 700 000 00 00<br />hello@kenes.example<br />Астана, пр. Примерный, 1</div>
        <div><b>Документы</b><Link to="/#faq">Договор-оферта</Link><br /><Link to="/#faq">Политика конфиденциальности</Link><br /><Link to="/#faq">Условия возврата</Link></div>
      </div>
    </footer>
  );
}

/** Прокрутка к якорю (#services) после перехода между страницами. */
export function ScrollToHash() {
  const { hash, pathname } = useLocation();
  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return; }
    const el = document.getElementById(hash.slice(1));
    if (el) el.scrollIntoView();
  }, [hash, pathname]);
  return null;
}

export function Page({ children }: { children: ReactNode }) {
  return (
    <>
      {DEMO && (
        <div className="demo">
          Демо-режим: оплата не проводится, данные хранятся только в этом браузере. Вход: клиент client@kenes.local / Client12345,
          администратор admin@kenes.local / Admin12345, специалист aigerim@kenes.local / Specialist123.{' '}
          <button className="link" style={{ color: 'inherit' }} onClick={() => { resetDemo(); window.location.reload(); }}>Сбросить демо</button>
        </div>
      )}
      <Header />
      <main>{children}</main>
      <Footer />
    </>
  );
}
