"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoginScreen } from "@/components/auth/login-screen";
import { AppBootScreen } from "@/components/layout/app-boot-screen";
import { useAppState } from "@/providers/app-state-provider";

export default function HomePage() {
  const router = useRouter();
  const { authReady, session, getDefaultRoute } = useAppState();

  useEffect(() => {
    if (authReady && session) {
      router.replace(getDefaultRoute());
    }
  }, [authReady, getDefaultRoute, router, session]);

  if (session) {
    return <AppBootScreen title="Abriendo tu espacio de trabajo" detail="Redirigiendo a tu panel principal..." />;
  }

  return authReady ? <LoginScreen /> : <AppBootScreen />;
}
