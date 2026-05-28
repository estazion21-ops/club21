"use client";

import { FormEvent, useState } from "react";
import { Bluetooth, Coffee, LockKeyhole, ReceiptText, Smartphone, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/providers/app-state-provider";

export function LoginScreen() {
  const router = useRouter();
  const { login, loading, isCloudMode } = useAppState();
  const [identifier, setIdentifier] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const targetRoute = await login(identifier, password);
      router.push(targetRoute);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesion.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-shell">
      <section className="auth-showcase">
        <div className="auth-badge">
          <Coffee size={16} />
          Typica Cafe POS
        </div>
        <h1>Notas de venta, pedidos y caja chica en una sola PWA.</h1>
        <p>
          Flujo rapido para administrador, cajero, mozo o cocina: iniciar sesion, tomar pedido, confirmar, imprimir y revisar
          historial desde celular, tablet o laptop.
        </p>

        <div className="auth-feature-grid">
          <article className="feature-tile">
            <ReceiptText size={18} />
            <strong>Pedidos por trabajador</strong>
            <span>Cada pedido queda asociado al usuario que lo registro.</span>
          </article>
          <article className="feature-tile">
            <Bluetooth size={18} />
            <strong>Ticket Bluetooth</strong>
            <span>Listo para impresoras termicas desde Android o navegador compatible.</span>
          </article>
          <article className="feature-tile">
            <Smartphone size={18} />
            <strong>Modo movil</strong>
            <span>Botones, tarjetas y formularios optimizados para pantalla tactil.</span>
          </article>
        </div>
      </section>

      <section className="auth-panel card">
        <div className="section-header">
          <div>
            <p className="eyebrow">Acceso</p>
            <h2>Entrar al sistema</h2>
            <p className="muted">{isCloudMode ? "Sincronizacion con Supabase activa" : "Usuarios locales listos para demo y operacion PWA"}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid" style={{ gap: 16 }}>
          <div className="field">
            <label htmlFor="identifier">Usuario o correo</label>
            <div className="input-with-icon">
              <UserRound size={18} />
              <input id="identifier" value={identifier} onChange={(event) => setIdentifier(event.target.value)} required />
            </div>
          </div>

          <div className="field">
            <label htmlFor="password">Contrasena</label>
            <div className="input-with-icon">
              <LockKeyhole size={18} />
              <input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </div>
          </div>

          {error ? <div className="toast-card error">{error}</div> : null}

          <button className="primary-button full-width" type="submit" disabled={submitting}>
            {submitting ? "Ingresando..." : "Entrar al sistema"}
          </button>

          {loading ? <div className="muted">La sincronizacion inicial sigue en segundo plano. Ya puedes iniciar sesion.</div> : null}

          {!isCloudMode ? (
            <div className="hint-card" style={{ textAlign: "left" }}>
              <strong>Accesos demo:</strong>
              <br />
              Admin: <strong>admin</strong> / <strong>admin123</strong>
              <br />
              Cajero: <strong>cajero1</strong> / <strong>caja123</strong>
              <br />
              Mozo: <strong>mozo1</strong> / <strong>mozo123</strong>
            </div>
          ) : null}
        </form>
      </section>
    </main>
  );
}
