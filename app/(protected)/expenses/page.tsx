"use client";

import { FormEvent, useState } from "react";
import type { PaymentMethod } from "@/lib/types";
import { useAppState } from "@/providers/app-state-provider";
import { currency, shortDateTime } from "@/lib/utils";

export default function ExpensesPage() {
  const { expenses, expenseCategories, addExpense } = useAppState();
  const [form, setForm] = useState({
    categoryId: expenseCategories[0]?.id ?? "",
    description: "",
    amount: 0,
    cadence: "diario" as "diario" | "semanal" | "mensual",
    paymentMethod: "Efectivo" as PaymentMethod,
    responsible: ""
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const category = expenseCategories.find((item) => item.id === form.categoryId);
    await addExpense({
      createdAt: new Date().toISOString(),
      categoryId: form.categoryId,
      categoryName: category?.name ?? "Sin categoría",
      description: form.description,
      amount: form.amount,
      cadence: form.cadence,
      paymentMethod: form.paymentMethod,
      responsible: form.responsible
    });
    setForm((current) => ({ ...current, description: "", amount: 0, responsible: "" }));
  };

  return (
    <div className="grid two-columns">
      <section className="card" style={{ padding: 22 }}>
        <div className="section-header">
          <div>
            <h1>Gastos</h1>
            <p className="muted">Control de gastos diarios, semanales y mensuales.</p>
          </div>
        </div>

        <form className="grid" onSubmit={handleSubmit}>
          <div className="field-grid">
            <div className="field">
              <label>Categoría</label>
              <select value={form.categoryId} onChange={(event) => setForm((current) => ({ ...current, categoryId: event.target.value }))}>
                {expenseCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Frecuencia</label>
              <select value={form.cadence} onChange={(event) => setForm((current) => ({ ...current, cadence: event.target.value as typeof form.cadence }))}>
                <option value="diario">Diario</option>
                <option value="semanal">Semanal</option>
                <option value="mensual">Mensual</option>
              </select>
            </div>
            <div className="field">
              <label>Monto</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(event) => setForm((current) => ({ ...current, amount: Number(event.target.value) }))}
                required
              />
            </div>
            <div className="field">
              <label>Método de pago</label>
              <select
                value={form.paymentMethod}
                onChange={(event) => setForm((current) => ({ ...current, paymentMethod: event.target.value as PaymentMethod }))}
              >
                <option>Efectivo</option>
                <option>Yape</option>
                <option>Tarjeta</option>
                <option>Pago mixto</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label>Descripción</label>
            <input value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} required />
          </div>
          <div className="field">
            <label>Responsable</label>
            <input value={form.responsible} onChange={(event) => setForm((current) => ({ ...current, responsible: event.target.value }))} required />
          </div>
          <button className="primary-button" type="submit">
            Registrar gasto
          </button>
        </form>
      </section>

      <section className="card" style={{ padding: 22 }}>
        <div className="section-header">
          <div>
            <h2>Últimos gastos</h2>
            <p className="muted">Listado rápido para seguimiento operativo.</p>
          </div>
        </div>
        <div className="list-stack">
          {expenses.length ? (
            expenses.map((expense) => (
              <div key={expense.id} className="list-item">
                <div>
                  <strong>{expense.description}</strong>
                  <div className="muted">
                    {expense.categoryName} • {expense.cadence} • {shortDateTime(expense.createdAt)}
                  </div>
                </div>
                <span className="tag danger-tag">{currency(expense.amount)}</span>
              </div>
            ))
          ) : (
            <div className="empty-state">Aún no registraste gastos.</div>
          )}
        </div>
      </section>
    </div>
  );
}
