"use client";

import { LoaderCircle } from "lucide-react";

export function AppBootScreen({
  title = "Preparando Typica Cafe",
  detail = "Cargando datos, permisos y configuracion local..."
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <main className="boot-screen">
      <section className="boot-card">
        <div className="boot-icon" aria-hidden="true">
          <LoaderCircle size={24} />
        </div>
        <p className="eyebrow">Typica Cafe POS</p>
        <h1>{title}</h1>
        <p className="muted">{detail}</p>
      </section>
    </main>
  );
}
