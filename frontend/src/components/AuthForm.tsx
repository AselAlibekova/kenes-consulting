import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import type { Me } from '../types';

/** Вход или регистрация. Используется в шапке и при оформлении заказа. */
export function AuthForm({ onDone, startWith = 'login', submitText }: {
  onDone: (me: Me) => void;
  startWith?: 'login' | 'register';
  submitText?: string;
}) {
  const { setMe } = useAuth();
  const [mode, setMode] = useState(startWith);
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr({}); setGeneral('');
    try {
      const me = mode === 'login' ? await api.login(f.email, f.password) : await api.register(f);
      setMe(me);
      onDone(me);
    } catch (ex) {
      if (ex instanceof ApiError && Object.keys(ex.fields).length) setErr(ex.fields);
      else setGeneral(ex instanceof Error ? ex.message : 'Ошибка');
    } finally {
      setBusy(false);
    }
  }

  const field = (k: keyof typeof f, label: string, type = 'text', auto?: string, placeholder?: string) => (
    <div className="f">
      <label htmlFor={`a-${k}`}>{label}</label>
      <input id={`a-${k}`} type={type} value={f[k]} onChange={set(k)} autoComplete={auto} placeholder={placeholder}
        aria-invalid={!!err[k]} />
      {err[k] && <div className="err">{err[k]}</div>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate>
      {general && <div className="alert">{general}</div>}
      {mode === 'register' && field('name', 'Имя', 'text', 'name')}
      {field('email', 'Электронная почта', 'email', 'email')}
      {mode === 'register' && field('phone', 'Телефон', 'tel', 'tel', '+7 700 000 00 00')}
      {field('password', 'Пароль', 'password', mode === 'login' ? 'current-password' : 'new-password',
        mode === 'register' ? 'Не меньше 8 символов' : undefined)}
      <div className="act">
        <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr({}); }}>
          {mode === 'login' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
        </button>
        <button className="btn" disabled={busy}>
          {submitText ?? (mode === 'login' ? 'Войти' : 'Зарегистрироваться')}
        </button>
      </div>
    </form>
  );
}
