"use client";

import { CalendarRange, Printer, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { printDailySalesSummary, printSaleTicket } from "@/lib/print";
import { currency, shortDateTime } from "@/lib/utils";
import { useAppState } from "@/providers/app-state-provider";

export default function HistoryPage() {
  const { sales, settings, addAlert, users } = useAppState();
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("");
  const [userFilter, setUserFilter] = useState("Todos");
  const [printingId, setPrintingId] = useState("");
  const [printingDailySummary, setPrintingDailySummary] = useState(false);

  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      const matchesQuery =
        !query ||
        sale.noteNumber.toLowerCase().includes(query.toLowerCase()) ||
        sale.lines.some((line) => line.productName.toLowerCase().includes(query.toLowerCase()) || (line.note ?? "").toLowerCase().includes(query.toLowerCase())) ||
        sale.userName.toLowerCase().includes(query.toLowerCase());
      const matchesDate = !date || sale.createdAt.slice(0, 10) === date;
      const matchesUser = userFilter === "Todos" || sale.userId === userFilter;
      return matchesQuery && matchesDate && matchesUser;
    });
  }, [sales, query, date, userFilter]);

  const todaySales = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return sales.filter((sale) => sale.status === "active" && sale.createdAt.slice(0, 10) === today);
  }, [sales]);

  const handleReprint = async (saleId: string) => {
    const sale = sales.find((item) => item.id === saleId);
    if (!sale) {
      return;
    }

    try {
      setPrintingId(saleId);
      const mode = await printSaleTicket(sale, settings, { preferBluetooth: true });
      addAlert("success", mode === "bluetooth" ? "Ticket reenviado a la impresora." : "Ticket abierto en la impresion del sistema.");
    } catch (error) {
      addAlert("error", error instanceof Error ? error.message : "No se pudo reimprimir.");
    } finally {
      setPrintingId("");
    }
  };

  const handlePrintDailySummary = async () => {
    if (!todaySales.length) {
      addAlert("error", "No hay ventas activas registradas para hoy.");
      return;
    }

    try {
      setPrintingDailySummary(true);
      const label = new Date().toLocaleDateString("es-PE", {
        day: "2-digit",
        month: "long",
        year: "numeric"
      });
      const mode = await printDailySalesSummary(todaySales, settings, { preferBluetooth: true, label });
      addAlert(
        "success",
        mode === "bluetooth" ? "Resumen de ventas del dia enviado a la impresora Bluetooth." : "Resumen del dia abierto para impresion o exportacion desde el celular."
      );
    } catch (error) {
      addAlert("error", error instanceof Error ? error.message : "No se pudo imprimir el resumen del dia.");
    } finally {
      setPrintingDailySummary(false);
    }
  };

  return (
    <div className="history-grid">
      <section className="section-header">
        <div>
          <p className="eyebrow">Historial de ventas</p>
          <h1>Notas emitidas</h1>
          <p className="muted">Busca por fecha, usuario o producto y genera un resumen termico completo de las ventas del dia.</p>
        </div>
        <div className="responsive-actions">
          <span className="chip subtle">{sales.length} notas registradas</span>
          <button className="secondary-button" type="button" onClick={() => void handlePrintDailySummary()} disabled={printingDailySummary}>
            <span className="inline-icon">
              <Printer size={16} />
              {printingDailySummary ? "Imprimiendo resumen..." : "Imprimir ventas del dia"}
            </span>
          </button>
        </div>
      </section>

      <section className="surface-panel history-filters">
        <div className="field-grid">
          <div className="field">
            <label>Buscar por numero, producto o nota</label>
            <div className="input-with-icon">
              <Search size={18} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="NV-000123, Cappuccino, sin azucar..." />
            </div>
          </div>
          <div className="field">
            <label>Filtrar por fecha</label>
            <div className="input-with-icon">
              <CalendarRange size={18} />
              <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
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
        </div>
      </section>

      <section className="surface-panel">
        <div className="summary-grid">
          <div className="summary-card">
            <span className="muted">Pedidos de hoy</span>
            <strong>{todaySales.length}</strong>
          </div>
          <div className="summary-card">
            <span className="muted">Total vendido hoy</span>
            <strong>{currency(todaySales.reduce((sum, sale) => sum + sale.total, 0), settings.currency)}</strong>
          </div>
          <div className="summary-card">
            <span className="muted">Productos hoy</span>
            <strong>{todaySales.flatMap((sale) => sale.lines).reduce((sum, line) => sum + line.quantity, 0)}</strong>
          </div>
        </div>
      </section>

      <section className="list-stack">
        {filteredSales.length ? (
          filteredSales.map((sale) => (
            <article key={sale.id} className="history-card">
              <div className="section-header">
                <div>
                  <strong>{sale.noteNumber}</strong>
                  <p className="muted">
                    {shortDateTime(sale.createdAt)} · Creado por {sale.userName}
                  </p>
                </div>
                <div className="responsive-actions">
                  <span className={`tag ${sale.status === "voided" ? "danger" : "success"}`}>
                    {sale.status === "voided" ? "Anulada" : currency(sale.total, settings.currency)}
                  </span>
                  <button className="ghost-button" type="button" onClick={() => void handleReprint(sale.id)} disabled={printingId === sale.id}>
                    <span className="inline-icon">
                      <Printer size={16} />
                      {printingId === sale.id ? "Imprimiendo..." : "Reimprimir ticket"}
                    </span>
                  </button>
                </div>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Cantidad</th>
                      <th>Precio</th>
                      <th>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sale.lines.map((line) => (
                      <tr key={line.id}>
                        <td>
                          {line.productName}
                          {line.note ? <div className="muted" style={{ marginTop: 6 }}>{line.note}</div> : null}
                        </td>
                        <td>{line.quantity}</td>
                        <td>{currency(line.unitPrice, settings.currency)}</td>
                        <td>{currency(line.subtotal, settings.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="summary-row" style={{ justifyContent: "space-between", marginTop: 14, flexWrap: "wrap" }}>
                <span className="muted">Pago: {sale.paymentMethod}</span>
                <strong>Total: {currency(sale.total, settings.currency)}</strong>
              </div>
            </article>
          ))
        ) : (
          <div className="empty-state">No encontramos notas con esos filtros.</div>
        )}
      </section>
    </div>
  );
}
