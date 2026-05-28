"use client";

import { AlertTriangle, RefreshCcw } from "lucide-react";

export function AppErrorState({
  title = "Ocurrio un problema al cargar la app",
  detail = "Puedes reintentar sin perder tu informacion local.",
  onRetry
}: {
  title?: string;
  detail?: string;
  onRetry?: () => void;
}) {
  return (
    <main className="boot-screen">
      <section className="boot-card error">
        <div className="boot-icon error" aria-hidden="true">
          <AlertTriangle size={24} />
        </div>
        <p className="eyebrow">Recuperacion segura</p>
        <h1>{title}</h1>
        <p className="muted">{detail}</p>
        {onRetry ? (
          <button className="primary-button" type="button" onClick={onRetry}>
            <span className="inline-icon">
              <RefreshCcw size={16} />
              Reintentar
            </span>
          </button>
        ) : null}
      </section>
    </main>
  );
}
