"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, Bluetooth, Package2, ReceiptText, Settings2, ShoppingBasket, ShoppingCart, TrendingUp, Users2, Wallet, WalletCards } from "lucide-react";
import { useMemo } from "react";
import { useAppState, useDashboardMetrics } from "@/providers/app-state-provider";
import { calculatePettyCash, currency, getTopProducts, groupSalesByDay, isLowStock } from "@/lib/utils";

function MetricCard({ title, value, detail, tone = "success" }: { title: string; value: string; detail: string; tone?: "success" | "warning" | "danger" | "default" }) {
  return (
    <article className="kpi-card">
      <p className="eyebrow">{title}</p>
      <div className="kpi-value">{value}</div>
      <p className="muted">{detail}</p>
      <div style={{ marginTop: 14 }}>
        <span className={`tag ${tone === "default" ? "" : tone}`}>{title}</span>
      </div>
    </article>
  );
}

export default function DashboardPage() {
  const metrics = useDashboardMetrics();
  const { sales, catalog, settings, cashEntries, users } = useAppState();

  const activeSales = useMemo(() => sales.filter((sale) => sale.status === "active"), [sales]);
  const chartSeries = useMemo(() => groupSalesByDay(activeSales), [activeSales]);
  const topProducts = useMemo(() => getTopProducts(activeSales), [activeSales]);
  const pettyCash = useMemo(() => calculatePettyCash(cashEntries), [cashEntries]);

  const maxChartValue = Math.max(...chartSeries.map((item) => item.total), 1);
  const paymentSummary = [
    { label: "Efectivo", value: metrics.cashTotal },
    { label: "Yape", value: metrics.yapeTotal },
    { label: "Plin", value: metrics.plinTotal },
    { label: "Tarjeta", value: metrics.cardTotal }
  ];

  const quickLinks = [
    { href: "/pos", label: "Abrir POS", detail: "Emitir una nota o pedido en segundos", icon: ShoppingCart },
    { href: "/products", label: "Gestionar productos", detail: "Editar stock, precio y categorias", icon: Package2 },
    { href: "/cash", label: "Caja chica", detail: "Controlar gastos y saldo disponible", icon: WalletCards },
    { href: "/purchases", label: "Compras", detail: "Registrar ingresos de mercaderia o abastecimiento", icon: ShoppingBasket },
    { href: "/expenses", label: "Gastos", detail: "Controlar salidas y pagos operativos", icon: Wallet },
    { href: "/reports", label: "Reportes", detail: "Ver analitica y exportaciones", icon: BarChart3 },
    { href: "/users", label: "Usuarios", detail: "Trabajadores, roles y permisos", icon: Users2 },
    { href: "/history", label: "Historial", detail: "Ver ventas y resumen imprimible del dia", icon: ReceiptText },
    { href: "/settings", label: "Configurar impresora", detail: "Bluetooth, ticket y modo oscuro", icon: Settings2 }
  ];

  return (
    <div className="dashboard-grid">
      <section className="section-header">
        <div>
          <p className="eyebrow">Dashboard principal</p>
          <h1>Resumen operativo de {settings.businessName}</h1>
          <p className="muted">Ventas y caja chica sincronizadas automaticamente con los pedidos del POS y los gastos registrados.</p>
        </div>
        <span className="chip subtle">
          <Bluetooth size={14} />
          {settings.printerName || "Impresora por configurar"}
        </span>
      </section>

      <section className="stat-grid three-columns">
        <MetricCard title="Ventas del dia" value={currency(metrics.salesToday, settings.currency)} detail="Pedidos emitidos hoy" tone="success" />
        <MetricCard title="Ventas de la semana" value={currency(metrics.salesWeek, settings.currency)} detail="Acumulado semanal POS" tone="success" />
        <MetricCard title="Ventas del mes" value={currency(metrics.salesMonth, settings.currency)} detail="Acumulado mensual POS" tone="success" />
      </section>

      <section className="stat-grid three-columns">
        <MetricCard
          title="Gastos caja del dia"
          value={currency(metrics.pettyCashSpentToday, settings.currency)}
          detail="Salidas registradas hoy"
          tone="warning"
        />
        <MetricCard
          title="Gastos caja semana"
          value={currency(metrics.pettyCashSpentWeek, settings.currency)}
          detail="Salidas registradas esta semana"
          tone="warning"
        />
        <MetricCard
          title="Gastos caja mes"
          value={currency(metrics.pettyCashSpentMonth, settings.currency)}
          detail="Salidas registradas este mes"
          tone="warning"
        />
      </section>

      <section className="stat-grid four-columns">
        <MetricCard
          title="Caja chica disponible"
          value={currency(metrics.pettyCashAvailable, settings.currency)}
          detail={`Inicial ${currency(pettyCash.initialAmount, settings.currency)}`}
          tone="default"
        />
        <MetricCard
          title="Usuarios activos"
          value={String(users.filter((user) => user.active).length)}
          detail="Trabajadores listos para operar"
          tone="default"
        />
        <MetricCard
          title="Bajo stock"
          value={String(catalog.filter((item) => isLowStock(item.stock)).length)}
          detail="Productos para reponer"
          tone="danger"
        />
        <MetricCard
          title="Productos vendidos"
          value={String(activeSales.flatMap((sale) => sale.lines).reduce((sum, line) => sum + line.quantity, 0))}
          detail="Unidades despachadas"
          tone="default"
        />
      </section>

      <section className="grid two-columns">
        <article className="surface-panel">
          <div className="section-header">
            <div>
              <p className="eyebrow">Ventas recientes</p>
              <h2>Ultimos 7 dias</h2>
            </div>
            <span className="chip subtle">
              <TrendingUp size={14} />
              {currency(metrics.salesWeek, settings.currency)}
            </span>
          </div>

          <div className="list-stack">
            {chartSeries.length ? (
              chartSeries.map((item) => (
                <div key={item.date}>
                  <div className="summary-row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                    <strong>{new Date(item.date).toLocaleDateString("es-PE", { day: "2-digit", month: "short" })}</strong>
                    <span className="muted">
                      {item.notes} notas · {currency(item.total, settings.currency)}
                    </span>
                  </div>
                  <div className="metric-bar">
                    <span style={{ width: `${Math.max((item.total / maxChartValue) * 100, 8)}%` }} />
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">Todavia no hay ventas registradas.</div>
            )}
          </div>
        </article>

        <article className="surface-panel">
          <div className="section-header">
            <div>
              <p className="eyebrow">Metodos de pago</p>
              <h2>Distribucion acumulada</h2>
            </div>
          </div>

          <div className="list-stack">
            {paymentSummary.map((item) => {
              const totalSales = Math.max(metrics.salesMonth, metrics.salesWeek, metrics.salesToday, 1);
              const ratio = item.value ? (item.value / totalSales) * 100 : 0;
              return (
                <div key={item.label}>
                  <div className="summary-row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                    <strong>{item.label}</strong>
                    <span className="muted">{currency(item.value, settings.currency)}</span>
                  </div>
                  <div className="metric-bar">
                    <span style={{ width: `${Math.max(ratio, item.value ? 8 : 0)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      <section className="grid two-columns">
        <article className="surface-panel">
          <div className="section-header">
            <div>
              <p className="eyebrow">Productos mas vendidos</p>
              <h2>Ranking del menu</h2>
            </div>
          </div>

          <div className="list-stack">
            {topProducts.length ? (
              topProducts.map((item, index) => (
                <div key={item.name} className="quick-action-card">
                  <div>
                    <strong>
                      {index + 1}. {item.name}
                    </strong>
                    <p className="muted">{item.quantity} unidades vendidas</p>
                  </div>
                  <span className="tag">{currency(item.total, settings.currency)}</span>
                </div>
              ))
            ) : (
              <div className="empty-state">Aun no hay suficientes ventas para generar ranking.</div>
            )}
          </div>
        </article>

        <article className="surface-panel">
          <div className="section-header">
            <div>
              <p className="eyebrow">Accesos rapidos</p>
              <h2>Operaciones frecuentes</h2>
            </div>
          </div>

          <div className="list-stack">
            {quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} className="quick-action-card">
                  <div className="inline-icon">
                    <Icon size={18} />
                    <div>
                      <strong>{item.label}</strong>
                      <p className="muted">{item.detail}</p>
                    </div>
                  </div>
                  <ArrowRight size={18} />
                </Link>
              );
            })}
          </div>
        </article>
      </section>
    </div>
  );
}
