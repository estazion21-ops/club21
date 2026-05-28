"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bluetooth,
  LayoutDashboard,
  LogOut,
  Menu,
  MoonStar,
  Package2,
  Tags,
  ReceiptText,
  Settings2,
  ShoppingBasket,
  SunMedium,
  Users2,
  WalletCards,
  Wallet,
  X
} from "lucide-react";
import { useMemo, useState } from "react";
import type { PermissionKey } from "@/lib/types";
import { roleLabels } from "@/lib/utils";
import { useAppState } from "@/providers/app-state-provider";

const navItems: { href: string; label: string; icon: typeof LayoutDashboard; permission: PermissionKey }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "canAccessDashboard" },
  { href: "/pos", label: "Pedidos / POS", icon: ReceiptText, permission: "canUsePos" },
  { href: "/products", label: "Productos", icon: Package2, permission: "canManageProducts" },
  { href: "/categories", label: "Categorias", icon: Tags, permission: "canManageProducts" },
  { href: "/cash", label: "Caja chica", icon: WalletCards, permission: "canManagePettyCash" },
  { href: "/purchases", label: "Compras", icon: ShoppingBasket, permission: "canManageProducts" },
  { href: "/expenses", label: "Gastos", icon: Wallet, permission: "canManagePettyCash" },
  { href: "/history", label: "Historial", icon: ReceiptText, permission: "canViewHistory" },
  { href: "/reports", label: "Reportes", icon: BarChart3, permission: "canViewReports" },
  { href: "/users", label: "Usuarios", icon: Users2, permission: "canManageUsers" },
  { href: "/settings", label: "Configuracion", icon: Settings2, permission: "canManageSettings" }
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, logout, alerts, isCloudMode, settings, can } = useAppState();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const businessInitials = useMemo(
    () =>
      settings.businessName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join(""),
    [settings.businessName]
  );

  const visibleNavItems = navItems.filter((item) => can(item.permission));

  return (
    <div className="app-frame">
      <div className={`app-sidebar-backdrop ${sidebarOpen ? "is-open" : ""}`} onClick={() => setSidebarOpen(false)} aria-hidden={!sidebarOpen} />

      <aside className={`app-sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="brand-panel">
          <div className="brand-mark">{businessInitials || "TC"}</div>
          <div>
            <p className="eyebrow">Typica Cafe POS</p>
            <h1>{settings.businessName}</h1>
          </div>
        </div>

        <div className="sidebar-summary">
          <span className="chip">
            <Bluetooth size={14} />
            {settings.printerName ? "Impresora configurada" : "Sin impresora enlazada"}
          </span>
          <span className="chip subtle">{isCloudMode ? "Modo nube" : "Modo local"}</span>
          <span className="chip subtle">
            {settings.darkMode ? <MoonStar size={14} /> : <SunMedium size={14} />}
            {settings.darkMode ? "Modo oscuro" : "Modo claro"}
          </span>
        </div>

        <nav className="sidebar-nav">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sidebar-link ${active ? "is-active" : ""}`}
                onClick={() => setSidebarOpen(false)}
              >
                <span className="sidebar-link-main">
                  <Icon size={18} />
                  {item.label}
                </span>
                {active ? <span className="sidebar-badge">Actual</span> : null}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="user-card">
            <div className="user-avatar">{(session?.fullName ?? "CA").slice(0, 2).toUpperCase()}</div>
            <div>
              <strong>{session?.fullName ?? "Caja principal"}</strong>
              <p>{session ? roleLabels[session.role] : "Administrador"}</p>
            </div>
          </div>

          <button
            className="ghost-button full-width"
            type="button"
            onClick={async () => {
              await logout();
              router.push("/");
            }}
          >
            <span className="inline-icon">
              <LogOut size={16} />
              Cerrar sesion
            </span>
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button className="icon-button mobile-only" type="button" onClick={() => setSidebarOpen((current) => !current)} aria-label="Abrir menu">
            {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          <div>
            <p className="eyebrow">POS Premium</p>
            <strong>{settings.businessName}</strong>
          </div>

          <div className="topbar-actions">
            <span className="chip subtle">{settings.currency === "PEN" ? "Moneda S/" : settings.currency}</span>
            <span className="chip">{settings.printerWidth === "58mm" ? "Ticket 58 mm" : "Ticket 80 mm"}</span>
          </div>
        </header>

        {alerts.length ? (
          <div className="alert-stack">
            {alerts.map((alert) => (
              <div key={alert.id} className={`toast-card ${alert.tone === "success" ? "success" : "error"}`}>
                {alert.message}
              </div>
            ))}
          </div>
        ) : null}

        <main className="page-shell">{children}</main>
      </div>
    </div>
  );
}
