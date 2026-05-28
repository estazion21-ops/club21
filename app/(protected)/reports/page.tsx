"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import type { ReportFilters } from "@/lib/types";
import { exportRowsToExcel, exportRowsToPdf } from "@/lib/export";
import { currency, saleMatchesFilters, shortDateTime } from "@/lib/utils";
import { useAppState } from "@/providers/app-state-provider";

export default function ReportsPage() {
  const { sales, expenses, purchases, cashEntries, expenseCategories, users } = useAppState();
  const [filters, setFilters] = useState<ReportFilters>({ range: "day", paymentMethod: "Todos", userId: "Todos", categoryId: "Todas" });

  const filteredSales = useMemo(() => sales.filter((sale) => saleMatchesFilters(sale, filters)), [sales, filters]);
  const filteredExpenses = useMemo(
    () =>
      expenses.filter((expense) => {
        if (!filters.categoryId || filters.categoryId === "Todas") {
          return true;
        }
        return expense.categoryId === filters.categoryId;
      }),
    [expenses, filters.categoryId]
  );

  const salesRows = filteredSales.map((sale) => ({
    nota: sale.noteNumber,
    fecha: shortDateTime(sale.createdAt),
    usuario: sale.userName,
    metodo: sale.paymentMethod,
    subtotal: sale.subtotal,
    descuento: sale.discount,
    total: sale.total,
    estado: sale.status
  }));

  return (
    <div className="grid">
      <section className="card" style={{ padding: 22 }}>
        <div className="section-header">
          <div>
            <h1>Reportes</h1>
            <p className="muted">Filtra por fecha, método de pago, usuario y categoría.</p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="secondary-button" type="button" onClick={() => exportRowsToPdf("Reporte General", salesRows, "reporte-general")}>
              <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                <Download size={16} />
                Exportar PDF
              </span>
            </button>
            <button className="primary-button" type="button" onClick={() => exportRowsToExcel(salesRows, "reporte-general")}>
              Exportar Excel
            </button>
          </div>
        </div>

        <div className="field-grid">
          <div className="field">
            <label>Rango</label>
            <select value={filters.range} onChange={(event) => setFilters((current) => ({ ...current, range: event.target.value as ReportFilters["range"] }))}>
              <option value="day">Día</option>
              <option value="week">Semana</option>
              <option value="month">Mes</option>
              <option value="custom">Rango de fechas</option>
            </select>
          </div>
          <div className="field">
            <label>Método de pago</label>
            <select
              value={filters.paymentMethod}
              onChange={(event) => setFilters((current) => ({ ...current, paymentMethod: event.target.value as ReportFilters["paymentMethod"] }))}
            >
              <option>Todos</option>
              <option>Efectivo</option>
              <option>Yape</option>
              <option>Tarjeta</option>
              <option>Pago mixto</option>
            </select>
          </div>
          <div className="field">
            <label>Usuario</label>
            <select value={filters.userId} onChange={(event) => setFilters((current) => ({ ...current, userId: event.target.value }))}>
              <option>Todos</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Categoría de gasto</label>
            <select value={filters.categoryId} onChange={(event) => setFilters((current) => ({ ...current, categoryId: event.target.value }))}>
              <option>Todas</option>
              {expenseCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          {filters.range === "custom" ? (
            <>
              <div className="field">
                <label>Desde</label>
                <input type="date" value={filters.startDate ?? ""} onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))} />
              </div>
              <div className="field">
                <label>Hasta</label>
                <input type="date" value={filters.endDate ?? ""} onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))} />
              </div>
            </>
          ) : null}
        </div>
      </section>

      <section className="grid three-columns">
        <div className="card" style={{ padding: 20 }}>
          <h2>Ventas</h2>
          <p className="muted">Reporte diario, semanal, mensual o por rango.</p>
          <div className="stat-value">{currency(filteredSales.reduce((sum, sale) => sum + sale.total, 0))}</div>
          <p className="muted">{filteredSales.length} registros</p>
        </div>
        <div className="card" style={{ padding: 20 }}>
          <h2>Gastos</h2>
          <p className="muted">Total filtrado por categoría.</p>
          <div className="stat-value">{currency(filteredExpenses.reduce((sum, expense) => sum + expense.amount, 0))}</div>
          <p className="muted">{filteredExpenses.length} registros</p>
        </div>
        <div className="card" style={{ padding: 20 }}>
          <h2>Ingresos vs egresos</h2>
          <p className="muted">Resumen consolidado.</p>
          <div className="stat-value">
            {currency(
              filteredSales.reduce((sum, sale) => sum + sale.total, 0) -
                filteredExpenses.reduce((sum, expense) => sum + expense.amount, 0) -
                purchases.reduce((sum, purchase) => sum + purchase.total, 0)
            )}
          </div>
          <p className="muted">{cashEntries.length} movimientos de caja chica</p>
        </div>
      </section>

      <section className="card" style={{ padding: 22 }}>
        <div className="section-header">
          <div>
            <h2>Detalle de ventas</h2>
            <p className="muted">Vista exportable de notas registradas.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nota</th>
                <th>Fecha</th>
                <th>Usuario</th>
                <th>Método</th>
                <th>Total</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.length ? (
                filteredSales.map((sale) => (
                  <tr key={sale.id}>
                    <td>{sale.noteNumber}</td>
                    <td>{shortDateTime(sale.createdAt)}</td>
                    <td>{sale.userName}</td>
                    <td>{sale.paymentMethod}</td>
                    <td>{currency(sale.total)}</td>
                    <td>{sale.status}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">No hay datos para los filtros seleccionados.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
