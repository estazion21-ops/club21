import Link from "next/link";

export default function NotFound() {
  return (
    <main className="boot-screen">
      <section className="boot-card">
        <p className="eyebrow">Ruta no encontrada</p>
        <h1>Esta pantalla no existe o ya no esta disponible</h1>
        <p className="muted">Vuelve al inicio para recuperar la navegacion del POS sin perder informacion local.</p>
        <Link href="/" className="primary-button">
          Ir al inicio
        </Link>
      </section>
    </main>
  );
}
