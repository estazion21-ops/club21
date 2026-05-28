"use client";

import { CalendarRange, PencilLine, ReceiptText, Search, Trash2, WalletCards } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import type { CashEntry } from "@/lib/types";
import { calculatePettyCash, currency, shortDateTime } from "@/lib/utils";
import { useAppState } from "@/providers/app-state-provider";

const emptyExpenseForm = {
  amount: 0,
  description: "",
  category: "General",
  receiptUrl: ""
};

export default function CashPage() {
  const { cashEntries, users, settings, setPettyCashInitialAmount, addCashExpense, updateCashEntry, deleteCashEntry, session, can } = useAppState();
  const [initialAmount, setInitialAmount] = useState(0);
  const [form, setForm] = useState(emptyExpenseForm);
  const [editingEntry, setEditingEntry] = useState<CashEntry | null>(null);
  const [dateFilter, setDateFilter] = useState("");
  const [userFilter, setUserFilter] = useState("Todos");
  const [categoryFilter, setCategoryFilter] = useState("Todas");
  const [query, setQuery] = useState("");

  const pettyCash = useMemo(() => calculatePettyCash(cashEntries), [cashEntries]);
  const expenseEntries = useMemo(
    () =>
      cashEntries
        .filter((entry) => entry.type === "expense")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [cashEntries]
  );

  const categories = useMemo(
    () => ["Todas", ...new Set(expenseEntries.map((entry) => entry.category))],
    [expenseEntries]
  );

  const filteredEntries = useMemo(
    () =>
      expenseEntries.filter((entry) => {
        const matchesDate = !dateFilter || entry.createdAt.slice(0, 10) === dateFilter;
        const matchesUser = userFilter === "Todos" || entry.userId === userFilter;
        const matchesCategory = categoryFilter === "Todas" || entry.category === categoryFilter;
        const matchesQuery =
          !query ||
          entry.description.toLowerCase().includes(query.toLowerCase()) ||
          entry.category.toLowerCase().includes(query.toLowerCase()) ||
          entry.userName.toLowerCase().includes(query.toLowerCase());
        return matchesDate && matchesUser && matchesCategory && matchesQuery;
      }),
    [expenseEntries, dateFilter, userFilter, categoryFilter, query]
  );

  useEffect(() => {
    setInitialAmount(pettyCash.initialAmount);
  }, [pettyCash.initialAmount]);

  const handleInitialSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await setPettyCashInitialAmount(initialAmount);
  };

  const handleExpenseSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (editingEntry) {
      await updateCashEntry({
        ...editingEntry,
        amount: form.amount,
        description: form.description,
        category: form.category,
        receiptUrl: form.receiptUrl
      });
      setEditingEntry(null);
    } else {
      await addCashExpense(form);
    }
    setForm(emptyExpenseForm);
  };

  const beginEdit = (entry: CashEntry) => {
    setEditingEntry(entry);
    setForm({
      amount: entry.amount,
      description: entry.description,
      category: entry.category,
      receiptUrl: entry.receiptUrl ?? ""
    });
  };

  return (
    <div className="grid">
      <section className="section-header">
        <div>
          <p className="eyebrow">Caja chica</p>
          <h1>Control operativo de gastos</h1>
          <p className="muted">Configura el fondo inicial, registra gastos y sigue el saldo disponible en tiempo real.</p>
        </div>
        <span className="chip subtle">
          <WalletCards size={14} />
          Registrado por {session?.fullName ?? "Usuario activo"}
        </span>
      </section>

      <section className="stat-grid three-columns">
        <article className="kpi-card">
          <p className="eyebrow">Monto inicial</p>
          <div className="kpi-value">{currency(pettyCash.initialAmount, settings.currency)}</div>
          <p className="muted">Configurado por administrador</p>
        </article>
        <article className="kpi-card">
          <p className="eyebrow">Total gastado</p>
          <div className="kpi-value">{currency(pettyCash.totalSpent, settings.currency)}</div>
          <p className="muted">{expenseEntries.length} gastos registrados</p>
        </article>
        <article className="kpi-card">
          <p className="eyebrow">Monto disponible</p>
          <div className="kpi-value">{currency(pettyCash.availableAmount, settings.currency)}</div>
          <p className="muted">Saldo actual de caja chica</p>
        </article>
      </section>

      <div className="grid two-columns">
        <section className="surface-panel">
          <div className="section-header">
            <div>
              <p className="eyebrow">Configuracion</p>
              <h2>Monto inicial</h2>
              <p className="muted">Solo un administrador puede actualizar la apertura de caja chica.</p>
            </div>
          </div>

          <form className="grid" onSubmit={(event) => void handleInitialSubmit(event)}>
            <div className="field">
              <label>Monto inicial</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={initialAmount}
                onChange={(event) => setInitialAmount(Number(event.target.value))}
                placeholder={String(pettyCash.initialAmount)}
                disabled={!can("canConfigurePettyCash")}
              />
            </div>
            <button className="primary-button" type="submit" disabled={!can("canConfigurePettyCash")}>
              Guardar monto inicial
            </button>
          </form>
        </section>

        <section className="surface-panel">
          <div className="section-header">
            <div>
              <p className="eyebrow">Registro de gasto</p>
              <h2>{editingEntry ? "Editar gasto" : "Nuevo gasto"}</h2>
              <p className="muted">Cada gasto descuenta automaticamente el monto disponible.</p>
            </div>
          </div>

          <form className="grid" onSubmit={(event) => void handleExpenseSubmit(event)}>
            <div className="field-grid">
              <div className="field">
                <label>Monto gastado</label>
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
                <label>Categoria</label>
                <input value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} required />
              </div>
            </div>
            <div className="field">
              <label>Motivo o descripcion</label>
              <textarea
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label>Comprobante opcional</label>
              <input
                value={form.receiptUrl}
                onChange={(event) => setForm((current) => ({ ...current, receiptUrl: event.target.value }))}
                placeholder="URL o referencia"
              />
            </div>

            <div className="button-row">
              <button className="primary-button" type="submit">
                {editingEntry ? "Guardar cambios" : "Registrar gasto"}
              </button>
              {editingEntry ? (
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => {
                    setEditingEntry(null);
                    setForm(emptyExpenseForm);
                  }}
                >
                  Cancelar
                </button>
              ) : null}
            </div>
          </form>
        </section>
      </div>

      <section className="surface-panel history-filters">
        <div className="field-grid">
          <div className="field">
            <label>Buscar</label>
            <div className="input-with-icon">
              <Search size={18} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Descripcion, categoria o usuario" />
            </div>
          </div>
          <div className="field">
            <label>Fecha</label>
            <div className="input-with-icon">
              <CalendarRange size={18} />
              <input type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} />
            </div>
          </div>
          <div className="field">
            <label>Usuario</label>
            <select value={userFilter} onChange={(event) => setUserFilter(event.target.value)}>
              <option value="Todos">Todos</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Categoria</label>
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="list-stack">
        {filteredEntries.length ? (
          filteredEntries.map((entry) => (
            <article key={entry.id} className="history-card">
              <div className="section-header">
                <div>
                  <strong>{entry.description}</strong>
                  <p className="muted">
                    {entry.userName} · {entry.category} · {shortDateTime(entry.createdAt)}
                  </p>
                </div>
                <div className="responsive-actions">
                  <span className="tag danger">{currency(entry.amount, settings.currency)}</span>
                  {entry.receiptUrl ? (
                    <a className="ghost-button" href={entry.receiptUrl} target="_blank" rel="noreferrer">
                      <span className="inline-icon">
                        <ReceiptText size={16} />
                        Comprobante
                      </span>
                    </a>
                  ) : null}
                  {can("canEditPettyCashEntries") ? (
                    <>
                      <button className="ghost-button" type="button" onClick={() => beginEdit(entry)}>
                        <span className="inline-icon">
                          <PencilLine size={16} />
                          Editar
                        </span>
                      </button>
                      <button className="danger-button" type="button" onClick={() => void deleteCashEntry(entry.id)}>
                        <span className="inline-icon">
                          <Trash2 size={16} />
                          Eliminar
                        </span>
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            </article>
          ))
        ) : (
          <div className="empty-state">No hay gastos que coincidan con los filtros actuales.</div>
        )}
      </section>
    </div>
  );
}
