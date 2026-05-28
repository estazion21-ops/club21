"use client";

import { FormEvent, useState } from "react";
import { useAppState } from "@/providers/app-state-provider";
import { currency, shortDateTime } from "@/lib/utils";

export default function PurchasesPage() {
  const { purchases, addPurchase } = useAppState();
  const [form, setForm] = useState({
    product: "",
    supplier: "",
    quantity: 1,
    unitPrice: 0,
    receipt: "",
    notes: ""
  });

  const total = form.quantity * form.unitPrice;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await addPurchase({
      createdAt: new Date().toISOString(),
      product: form.product,
      supplier: form.supplier,
      quantity: form.quantity,
      unitPrice: form.unitPrice,
      total,
      receipt: form.receipt,
      notes: form.notes
    });
    setForm({ product: "", supplier: "", quantity: 1, unitPrice: 0, receipt: "", notes: "" });
  };

  return (
    <div className="grid two-columns">
      <section className="card" style={{ padding: 22 }}>
        <div className="section-header">
          <div>
            <h1>Compras de productos</h1>
            <p className="muted">Cada compra queda reflejada como egreso operativo.</p>
          </div>
        </div>
        <form className="grid" onSubmit={handleSubmit}>
          <div className="field-grid">
            <div className="field">
              <label>Producto</label>
              <input value={form.product} onChange={(event) => setForm((current) => ({ ...current, product: event.target.value }))} required />
            </div>
            <div className="field">
              <label>Proveedor</label>
              <input value={form.supplier} onChange={(event) => setForm((current) => ({ ...current, supplier: event.target.value }))} required />
            </div>
            <div className="field">
              <label>Cantidad</label>
              <input
                type="number"
                min="1"
                value={form.quantity}
                onChange={(event) => setForm((current) => ({ ...current, quantity: Number(event.target.value) }))}
                required
              />
            </div>
            <div className="field">
              <label>Precio unitario</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.unitPrice}
                onChange={(event) => setForm((current) => ({ ...current, unitPrice: Number(event.target.value) }))}
                required
              />
            </div>
            <div className="field">
              <label>Comprobante</label>
              <input value={form.receipt} onChange={(event) => setForm((current) => ({ ...current, receipt: event.target.value }))} />
            </div>
            <div className="field">
              <label>Total</label>
              <input value={currency(total)} readOnly />
            </div>
          </div>
          <div className="field">
            <label>Observaciones</label>
            <textarea value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} />
          </div>
          <button className="primary-button" type="submit">
            Registrar compra
          </button>
        </form>
      </section>

      <section className="card" style={{ padding: 22 }}>
        <div className="section-header">
          <div>
            <h2>Historial de compras</h2>
            <p className="muted">Seguimiento de proveedores e insumos.</p>
          </div>
        </div>
        <div className="list-stack">
          {purchases.length ? (
            purchases.map((purchase) => (
              <div key={purchase.id} className="list-item">
                <div>
                  <strong>{purchase.product}</strong>
                  <div className="muted">
                    {purchase.supplier} • {shortDateTime(purchase.createdAt)}
                  </div>
                </div>
                <span className="tag warning-tag">{currency(purchase.total)}</span>
              </div>
            ))
          ) : (
            <div className="empty-state">Todavía no hay compras registradas.</div>
          )}
        </div>
      </section>
    </div>
  );
}
