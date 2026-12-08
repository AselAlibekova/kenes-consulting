import { useState } from 'react';
import { api } from '../api';
import type { Order, OrderDocument } from '../types';
import { Modal } from './Modal';

/** Ссылка на документ: открывается в новой вкладке с сервера, а в демо-режиме — в окне. */
export function DocumentLink({ order, doc, label }: { order: Order; doc: OrderDocument; label?: string }) {
  const [html, setHtml] = useState<string | null>(null);

  if (!api.documentHtml) {
    return <a className="btn ghost small" href={api.documentUrl(order.id, doc.id)} target="_blank" rel="noreferrer">{label ?? 'Открыть'}</a>;
  }
  return (
    <>
      <button className="btn ghost small" onClick={() => api.documentHtml!(order.id, doc.id).then(setHtml)}>{label ?? 'Открыть'}</button>
      {html && (
        <Modal onClose={() => setHtml(null)}>
          <div dangerouslySetInnerHTML={{ __html: html }} />
          <div className="act"><span className="note">На сайте документ открывается отдельной страницей и сохраняется в PDF</span>
            <button className="btn" onClick={() => setHtml(null)}>Закрыть</button></div>
        </Modal>
      )}
    </>
  );
}

/** Окно подтверждения вместо системного confirm(). */
export function Confirm({ text, onYes, onNo }: { text: string; onYes: () => void; onNo: () => void }) {
  return (
    <Modal title="Подтвердите действие" onClose={onNo}>
      <p>{text}</p>
      <div className="act">
        <button className="btn ghost" onClick={onNo}>Отмена</button>
        <button className="btn" onClick={onYes}>Да, подтверждаю</button>
      </div>
    </Modal>
  );
}
