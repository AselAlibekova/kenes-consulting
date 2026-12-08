import type {
  Category, CustomerType, Me, Order, OrderStatus, PayResponse, PaymentMethod, Service, SlotDay, Specialist,
} from './types';

import { ApiError } from './errors';
import { mockApi } from './mockApi';

export { ApiError };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      credentials: 'include',
      headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
      ...init,
    });
  } catch {
    throw new ApiError(0, 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз');
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries((data?.errors ?? {}) as Record<string, string[]>)) {
      fields[k.charAt(0).toLowerCase() + k.slice(1)] = v[0];
    }
    const message = data?.title && res.status < 500 ? data.title
      : res.status === 401 ? 'Нужно войти в аккаунт'
      : 'Что-то пошло не так. Попробуйте ещё раз';
    throw new ApiError(res.status, Object.values(fields)[0] ?? message, fields);
  }
  return data as T;
}

/** Значения enum в строке запроса отправляем как в C# (PascalCase). */
const pascal = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

const realApi = {
  services: (category?: Category) => request<Service[]>(`/services${category ? `?category=${pascal(category)}` : ''}`),
  specialists: () => request<Specialist[]>('/specialists'),
  slots: (serviceId: string, specialistId?: string) =>
    request<SlotDay[]>(`/slots?serviceId=${encodeURIComponent(serviceId)}${specialistId ? `&specialistId=${specialistId}` : ''}`),

  me: () => request<Me>('/auth/me'),
  login: (email: string, password: string) => post<Me>('/auth/login', { email, password }),
  register: (body: { name: string; email: string; phone: string; password: string }) => post<Me>('/auth/register', body),
  logout: () => post<void>('/auth/logout'),

  myOrders: () => request<Order[]>('/orders'),
  createOrder: (body: {
    serviceId: string; specialistId: string | null; startsAt: string | null;
    customerType: CustomerType; bin: string | null; paymentMethod: PaymentMethod; comment: string | null;
  }) => post<Order>('/orders', body),
  pay: (orderId: string) => post<PayResponse>(`/orders/${orderId}/pay`),
  documentUrl: (orderId: string, docId: string) => `/api/orders/${orderId}/documents/${docId}`,

  adminOrders: (status?: OrderStatus) => request<Order[]>(`/admin/orders${status ? `?status=${pascal(status)}` : ''}`),
  setStatus: (orderId: string, status: OrderStatus) => post<Order>(`/admin/orders/${orderId}/status`, { status }),
  confirmPayment: (orderId: string) => post<Order>(`/admin/orders/${orderId}/confirm-payment`),
};

export type Api = typeof realApi & {
  /** Только в демо-режиме: документ без сервера. */
  documentHtml?: (orderId: string, docId: string) => Promise<string>;
};

/** Демо-режим (VITE_DEMO=1) работает без сервера: см. mockApi.ts. */
export const DEMO = import.meta.env.VITE_DEMO === '1';
export const api: Api = DEMO ? mockApi : realApi;
