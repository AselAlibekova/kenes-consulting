export type Category = 'law' | 'accounting' | 'business' | 'documents';
export type Role = 'client' | 'specialist' | 'admin';
export type CustomerType = 'person' | 'company';
export type PaymentMethod = 'kaspi' | 'card' | 'invoice';
export type OrderStatus =
  | 'pendingPayment' | 'awaitingInvoice' | 'paid' | 'inProgress' | 'completed' | 'cancelled' | 'refunded';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'refunded';
export type DocumentKind = 'offer' | 'invoice' | 'receipt' | 'act';

export interface Service {
  id: string;
  category: Category;
  name: string;
  description: string;
  term: string;
  price: number;
  priceFrom: boolean;
  requiresSlot: boolean;
}

export interface Specialist {
  id: string;
  name: string;
  title: string;
  category: Category;
  yearsExperience: number;
  languages: string;
  initials: string;
  color: string;
  consultationServiceId: string | null;
}

export interface Slot { startsAt: string; time: string; available: boolean }
export interface SlotDay { date: string; slots: Slot[] }

export interface Me { id: string; email: string; name: string; phone: string; role: Role }

export interface OrderDocument { id: string; kind: DocumentKind; title: string; createdAt: string }
export interface Payment {
  id: string; method: PaymentMethod; amount: number; status: PaymentStatus; createdAt: string; completedAt: string | null;
}

export interface Order {
  id: string;
  number: number;
  serviceId: string;
  serviceName: string;
  specialistId: string | null;
  specialistName: string | null;
  startsAt: string | null;
  amount: number;
  customerType: CustomerType;
  bin: string | null;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  createdAt: string;
  paidAt: string | null;
  completedAt: string | null;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  comment: string | null;
  documents: OrderDocument[];
  payments: Payment[];
}

export interface PayResponse { order: Order; redirectUrl: string | null }
