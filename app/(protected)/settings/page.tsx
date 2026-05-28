"use client";

import { Bluetooth, MoonStar, ReceiptText, Store, SunMedium } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { connectThermalPrinter } from "@/lib/print";
import { useAppState } from "@/providers/app-state-provider";

export default function SettingsPage() {
  const { settings, saveSettings, addAlert } = useAppState();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [printerState, setPrinterState] = useState("");

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true);
      await saveSettings(form);
    } finally {
      setSaving(false);
    }
  };

  const handleConnectPrinter = async () => {
    try {
      setPrinterState("Conectando impresora...");
      const printerName = await connectThermalPrinter(form);
      setForm((current) => ({ ...current, printerName }));
      setPrinterState(`Conectada: ${printerName}`);
      addAlert("success", `Impresora vinculada: ${printerName}.`);
    } catch (error) {
      setPrinterState("");
      addAlert("error", error instanceof Error ? error.message : "No se pudo conectar la impresora.");
    }
  };

  return (
    <div className="grid two-columns">
      <section className="surface-panel">
        <div className="section-header">
          <div>
            <p className="eyebrow">Configuracion general</p>
            <h1>Personaliza el negocio</h1>
            <p className="muted">Nombre comercial, direccion, logo, moneda y experiencia visual del sistema.</p>
          </div>
        </div>

        <form className="grid" onSubmit={(event) => void handleSubmit(event)}>
          <div className="field-grid">
            <div className="field">
              <label>Nombre del negocio</label>
              <input value={form.businessName} onChange={(event) => setForm((current) => ({ ...current, businessName: event.target.value }))} />
            </div>
            <div className="field">
              <label>Logo URL</label>
              <input value={form.logoUrl} onChange={(event) => setForm((current) => ({ ...current, logoUrl: event.target.value }))} />
            </div>
            <div className="field">
              <label>Direccion</label>
              <input value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} />
            </div>
            <div className="field">
              <label>RUC opcional</label>
              <input value={form.ruc} onChange={(event) => setForm((current) => ({ ...current, ruc: event.target.value }))} />
            </div>
            <div className="field">
              <label>Moneda</label>
              <input value={form.currency} onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value }))} />
            </div>
            <div className="field">
              <label>Prefijo de notas</label>
              <input value={form.notePrefix} onChange={(event) => setForm((current) => ({ ...current, notePrefix: event.target.value.toUpperCase() }))} />
            </div>
            <div className="field">
              <label>Color principal</label>
              <input value={form.primaryColor} onChange={(event) => setForm((current) => ({ ...current, primaryColor: event.target.value }))} />
            </div>
            <div className="field">
              <label>Ancho del ticket</label>
              <select
                value={form.printerWidth}
                onChange={(event) => setForm((current) => ({ ...current, printerWidth: event.target.value as "58mm" | "80mm" }))}
              >
                <option value="58mm">58 mm</option>
                <option value="80mm">80 mm</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label>Mensaje final del ticket</label>
            <textarea value={form.ticketMessage} onChange={(event) => setForm((current) => ({ ...current, ticketMessage: event.target.value }))} />
          </div>

          <div className="field-grid">
            <button
              type="button"
              className={`payment-option ${!form.darkMode ? "is-active" : ""}`}
              onClick={() => setForm((current) => ({ ...current, darkMode: false }))}
            >
              <span className="inline-icon">
                <SunMedium size={16} />
                Modo claro
              </span>
            </button>

            <button
              type="button"
              className={`payment-option ${form.darkMode ? "is-active" : ""}`}
              onClick={() => setForm((current) => ({ ...current, darkMode: true }))}
            >
              <span className="inline-icon">
                <MoonStar size={16} />
                Modo oscuro
              </span>
            </button>
          </div>

          <div className="field-grid">
            <button
              type="button"
              className={`payment-option ${form.autoPrint ? "is-active" : ""}`}
              onClick={() => setForm((current) => ({ ...current, autoPrint: !current.autoPrint }))}
            >
              <span className="inline-icon">
                <ReceiptText size={16} />
                {form.autoPrint ? "Impresion automatica activada" : "Activar impresion automatica"}
              </span>
            </button>

            <div className="payment-option">
              <span className="inline-icon">
                <Store size={16} />
                Sistema preparado para backend futuro
              </span>
            </div>
          </div>

          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? "Guardando..." : "Guardar configuracion"}
          </button>
        </form>
      </section>

      <section className="grid">
        <article className="surface-panel">
          <div className="section-header">
            <div>
              <p className="eyebrow">Impresora Bluetooth</p>
              <h2>Conexion y parametros</h2>
              <p className="muted">Compatible con Android mediante Web Bluetooth en Chrome o PWA instalada.</p>
            </div>
          </div>

          <div className="grid">
            <div className="field">
              <label>Nombre detectado</label>
              <input value={form.printerName} onChange={(event) => setForm((current) => ({ ...current, printerName: event.target.value }))} />
            </div>
            <div className="field">
              <label>Bluetooth Service UUID</label>
              <input
                value={form.bluetoothServiceUuid}
                onChange={(event) => setForm((current) => ({ ...current, bluetoothServiceUuid: event.target.value }))}
              />
            </div>
            <div className="field">
              <label>Bluetooth Characteristic UUID</label>
              <input
                value={form.bluetoothCharacteristicUuid}
                onChange={(event) => setForm((current) => ({ ...current, bluetoothCharacteristicUuid: event.target.value }))}
              />
            </div>

            <div className="button-row">
              <button className="secondary-button" type="button" onClick={() => void handleConnectPrinter()}>
                <span className="inline-icon">
                  <Bluetooth size={16} />
                  Conectar impresora
                </span>
              </button>
            </div>

            <div className="hint-card">
              {printerState || "Tip: muchos modelos termicos usan FFE0 como servicio y FFE1 como caracteristica."}
            </div>
          </div>
        </article>

        <article className="surface-panel">
          <div className="section-header">
            <div>
              <p className="eyebrow">Vista del negocio</p>
              <h2>Preview rapido</h2>
            </div>
          </div>

          <div className="ticket-paper">
            <p style={{ textAlign: "center", margin: 0 }}>
              <strong>{form.businessName}</strong>
            </p>
            {form.address ? <p style={{ textAlign: "center", margin: "6px 0 0" }}>{form.address}</p> : null}
            {form.ruc ? <p style={{ textAlign: "center", margin: "6px 0 0" }}>RUC {form.ruc}</p> : null}
            <hr />
            <div className="ticket-line">
              <span>Formato</span>
              <span>{form.printerWidth}</span>
            </div>
            <div className="ticket-line">
              <span>Moneda</span>
              <span>{form.currency}</span>
            </div>
            <div className="ticket-line">
              <span>Prefijo</span>
              <span>{form.notePrefix}</span>
            </div>
            <hr />
            <p style={{ textAlign: "center", marginBottom: 0 }}>{form.ticketMessage}</p>
          </div>
        </article>
      </section>
    </div>
  );
}
