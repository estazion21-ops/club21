"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppBootScreen } from "@/components/layout/app-boot-screen";
import { AppShell } from "@/components/layout/app-shell";
import type { PermissionKey } from "@/lib/types";
import { useAppState } from "@/providers/app-state-provider";

const routePermissions: Record<string, PermissionKey> = {
  "/dashboard": "canAccessDashboard",
  "/pos": "canUsePos",
  "/products": "canManageProducts",
  "/categories": "canManageProducts",
  "/cash": "canManagePettyCash",
  "/purchases": "canManageProducts",
  "/expenses": "canManagePettyCash",
  "/history": "canViewHistory",
  "/settings": "canManageSettings",
  "/reports": "canViewReports",
  "/users": "canManageUsers"
};

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { authReady, session, can, getDefaultRoute } = useAppState();
  const requiredPermission = routePermissions[pathname];

  useEffect(() => {
    if (!authReady) {
      return;
    }

    if (!session) {
      router.replace("/");
      return;
    }

    if (requiredPermission && !can(requiredPermission)) {
      router.replace(getDefaultRoute());
    }
  }, [authReady, can, getDefaultRoute, requiredPermission, router, session]);

  if (!authReady) {
    return <AppBootScreen />;
  }

  if (!session) {
    return <AppBootScreen title="Cerrando acceso protegido" detail="Redirigiendo al inicio de sesion..." />;
  }

  if (requiredPermission && !can(requiredPermission)) {
    return <AppBootScreen title="Reubicando tu acceso" detail="Tu rol no tiene permiso para esta seccion." />;
  }

  return <AppShell>{children}</AppShell>;
}
