"use client";

import { Bluetooth, Minus, PackagePlus, Plus, Printer, ReceiptText, Search, ShoppingCart, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { connectThermalPrinter, getConnectedPrinterName, isBluetoothPrintingAvailable, printSaleTicket } from "@/lib/print";
import type { PaymentMethod, ProductItem, SaleLine, SaleRecord } from "@/lib/types";
import { createNoteNumber, currency, getProductCategoryList, getStockLabel, isLowStock, isOutOfStock, slugId } from "@/lib/utils";
import { useAppState } from "@/providers/app-state-provider";

const paymentMethods: PaymentMethod[] = ["Efectivo", "Yape", "Plin", "Tarjeta"];

const buildLineFromProduct = (product: ProductItem): SaleLine => ({
  id: slugId(),
  productId: product.id,
  productName: product.name,
  quantity: 1,
  unitPrice: product.price,
  subtotal: product.price
});

const playSuccessSound = () => {
  if (typeof window === "undefined") {
    return;
  }

  const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) {
    return;
  }

  const audio = new AudioContextClass();
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(880, audio.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(1320, audio.currentTime + 0.12);
  gain.gain.setValueAtTime(0.001, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.18, audio.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.22);

  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 0.24);
};

export default function PosPage() {
  const { catalog, productCategories, sales, settings, createSale, addAlert, session, can } = useAppState();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todos");
  const [cart, setCart] = useState<SaleLine[]>([]);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Efectivo");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [lastSale, setLastSale] = useState<SaleRecord | null>(sales[0] ?? null);
  const [connectedPrinter, setConnectedPrinter] = useState(getConnectedPrinterName());
  const [freeProduct, setFreeProduct] = useState({
    name: "",
    price: 0,
    quantity: 1,
    note: ""
  });

  const categories = useMemo(() => ["Todos", ...getProductCategoryList(catalog, productCategories)], [catalog, productCategories]);
  const filteredCatalog = useMemo(
    () =>
      catalog.filter((product) => {
        const matchesCategory = selectedCategory === "Todos" || (product.category || "Otros") === selectedCategory;
        const matchesSearch =
          !search ||
          product.name.toLowerCase().includes(search.toLowerCase()) ||
          (product.category || "").toLowerCase().includes(search.toLowerCase());
        return product.active && matchesCategory && matchesSearch;
      }),
    [catalog, search, selectedCategory]
  );

  const subtotal = useMemo(() => cart.reduce((sum, line) => sum + line.subtotal, 0), [cart]);
  const total = Math.max(subtotal - discount, 0);
  const nextNoteNumber = useMemo(() => createNoteNumber(sales, settings.notePrefix), [sales, settings.notePrefix]);
  const canPrint = can("canPrintTickets");

  const paymentBreakdown = useMemo(
    () => ({
      efectivo: paymentMethod === "Efectivo" ? total : 0,
      yape: paymentMethod === "Yape" ? total : 0,
      plin: paymentMethod === "Plin" ? total : 0,
      tarjeta: paymentMethod === "Tarjeta" ? total : 0
    }),
    [paymentMethod, total]
  );

  const addToCart = (product: ProductItem) => {
    setCart((current) => {
      const existing = current.find((line) => line.productId === product.id && !line.note);
      if (!existing) {
        return [...current, buildLineFromProduct(product)];
      }

      return current.map((line) =>
        line.id === existing.id
          ? {
              ...line,
              quantity: line.quantity + 1,
              subtotal: Number(((line.quantity + 1) * line.unitPrice).toFixed(2))
            }
          : line
      );
    });
  };

  const addFreeProductToCart = () => {
    const name = freeProduct.name.trim();
    const quantity = Math.max(1, Number(freeProduct.quantity) || 1);
    const unitPrice = Math.max(0, Number(freeProduct.price) || 0);

    if (!name) {
      addAlert("error", "Ingresa un nombre para el producto libre.");
      return;
    }

    setCart((current) => [
      ...current,
      {
        id: slugId(),
        productName: name,
        note: freeProduct.note.trim(),
        quantity,
        unitPrice,
        subtotal: Number((quantity * unitPrice).toFixed(2))
      }
    ]);

    setFreeProduct({ name: "", price: 0, quantity: 1, note: "" });
    addAlert("success", "Producto libre agregado al pedido.");
  };

  const updateQuantity = (lineId: string, delta: number) => {
    setCart((current) =>
      current
        .map((line) => {
          if (line.id !== lineId) {
            return line;
          }
          const quantity = Math.max(0, line.quantity + delta);
          return {
            ...line,
            quantity,
            subtotal: Number((quantity * line.unitPrice).toFixed(2))
          };
        })
        .filter((line) => line.quantity > 0)
    );
  };

  const removeLine = (lineId: string) => {
    setCart((current) => current.filter((line) => line.id !== lineId));
  };

  const connectPrinter = async () => {
    try {
      setBusyLabel("Conectando impresora Bluetooth...");
      const name = await connectThermalPrinter(settings);
      setConnectedPrinter(name);
      addAlert("success", `Impresora conectada: ${name}.`);
    } catch (error) {
      addAlert("error", error instanceof Error ? error.message : "No se pudo conectar la impresora.");
    } finally {
      setBusyLabel("");
    }
  };

  const handlePrint = async (sale: SaleRecord | null) => {
    if (!sale) {
      addAlert("error", "No hay una nota reciente para imprimir.");
      return;
    }

    try {
      setBusyLabel("Imprimiendo ticket...");
      const mode = await printSaleTicket(sale, settings, { preferBluetooth: true });
      addAlert("success", mode === "bluetooth" ? "Ticket enviado a la impresora Bluetooth." : "Ticket abierto para impresion del sistema.");
    } catch (error) {
      addAlert("error", error instanceof Error ? error.message : "No se pudo imprimir el ticket.");
    } finally {
      setBusyLabel("");
    }
  };

  const emitSale = async () => {
    try {
      setConfirmOpen(false);
      setBusyLabel("Emitiendo nota de venta...");
      const sale = await createSale({ lines: cart, paymentMethod, discount, paymentBreakdown });
      setLastSale(sale);
      setCart([]);
      setDiscount(0);
      setPaymentMethod("Efectivo");
      playSuccessSound();
      if (settings.autoPrint) {
        await handlePrint(sale);
      }
    } catch (error) {
      addAlert("error", error instanceof Error ? error.message : "No se pudo emitir la nota.");
      setBusyLabel("");
    } finally {
      setBusyLabel("");
    }
  };

  return (
    <>
      <div className="page-shell">
        <section className="section-header">
          <div>
            <p className="eyebrow">Punto de venta</p>
            <h1>Emision rapida de notas de venta</h1>
            <p className="muted">Selecciona productos o agrega un producto libre, define el pago y emite el ticket termico.</p>
          </div>
          <div className="responsive-actions">
            {canPrint ? (
              <>
                <button className="secondary-button" type="button" onClick={connectPrinter}>
                  <span className="inline-icon">
                    <Bluetooth size={16} />
                    Conectar impresora
                  </span>
                </button>
                <button className="ghost-button" type="button" onClick={() => void handlePrint(lastSale)}>
                  <span className="inline-icon">
                    <Printer size={16} />
                    Imprimir Ticket
                  </span>
                </button>
              </>
            ) : null}
          </div>
        </section>

        <section className="surface-panel mobile-order-banner">
          <div>
            <p className="eyebrow">Pedido actual</p>
            <strong>{nextNoteNumber}</strong>
            <p className="muted">Registrado por {session?.fullName ?? "Usuario activo"}</p>
          </div>
          <div className="responsive-actions">
            <span className="chip subtle">{cart.length} items</span>
            <span className="chip subtle">{currency(total, settings.currency)}</span>
          </div>
        </section>

        <div className="pos-layout">
          <section className="grid">
            <article className="surface-panel catalog-toolbar">
              <div className="field">
                <label>Buscar productos</label>
                <div className="input-with-icon">
                  <Search size={18} />
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cafe, postre, sandwich..." />
                </div>
              </div>

              <div className="responsive-actions">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    className={`payment-option ${selectedCategory === category ? "is-active" : ""}`}
                    onClick={() => setSelectedCategory(category)}
                  >
                    <span>{category}</span>
                  </button>
                ))}
              </div>
            </article>

            <article className="surface-panel">
              <div className="section-header">
                <div>
                  <p className="eyebrow">Producto libre</p>
                  <h2>Agregar item manual</h2>
                  <p className="muted">Ideal para extras, promociones o productos temporales sin crear ficha previa.</p>
                </div>
                <button className="ghost-button" type="button" onClick={addFreeProductToCart}>
                  <span className="inline-icon">
                    <PackagePlus size={16} />
                    Agregar al pedido
                  </span>
                </button>
              </div>

              <div className="field-grid">
                <div className="field">
                  <label>Nombre del producto</label>
                  <input value={freeProduct.name} onChange={(event) => setFreeProduct((current) => ({ ...current, name: event.target.value }))} />
                </div>
                <div className="field">
                  <label>Precio manual</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={freeProduct.price}
                    onChange={(event) => setFreeProduct((current) => ({ ...current, price: Number(event.target.value) }))}
                  />
                </div>
                <div className="field">
                  <label>Cantidad</label>
                  <input
                    type="number"
                    min="1"
                    value={freeProduct.quantity}
                    onChange={(event) => setFreeProduct((current) => ({ ...current, quantity: Number(event.target.value) }))}
                  />
                </div>
                <div className="field">
                  <label>Nota opcional</label>
                  <input value={freeProduct.note} onChange={(event) => setFreeProduct((current) => ({ ...current, note: event.target.value }))} />
                </div>
              </div>
            </article>

            <div className="catalog-grid">
              {filteredCatalog.length ? (
                filteredCatalog.map((product) => (
                  <article key={product.id} className="product-tile">
                    {product.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={product.imageUrl} alt={product.name} />
                    ) : (
                      <div className="product-image-fallback">{product.category || "Cafe"}</div>
                    )}

                    <div className="grid" style={{ gap: 8 }}>
                      <div className="summary-row" style={{ justifyContent: "space-between" }}>
                        <strong>{product.name}</strong>
                        <span className={`tag ${isLowStock(product.stock) ? "warning" : ""}`}>{getStockLabel(product.stock)}</span>
                      </div>
                      <p className="muted">{product.description || product.category || "Producto de cafeteria"}</p>
                      <div className="summary-row" style={{ justifyContent: "space-between" }}>
                        <strong>{currency(product.price, settings.currency)}</strong>
                        <button className="primary-button" type="button" onClick={() => addToCart(product)} disabled={isOutOfStock(product.stock)}>
                          Agregar
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              ) : (
                <div className="empty-state">No hay productos que coincidan con tu busqueda.</div>
              )}
            </div>
          </section>

          <aside className="grid" id="checkout-panel">
            <article className="ticket-preview sticky-checkout">
              <div className="ticket-preview-header">
                <div>
                  <p className="eyebrow">Carrito de compra</p>
                  <h2>Total actual</h2>
                </div>
                <span className="chip subtle">
                  <ShoppingCart size={14} />
                  {cart.length} items
                </span>
              </div>

              <div className="cart-list">
                {cart.length ? (
                  cart.map((line) => (
                    <div key={line.id} className="cart-row">
                      <div>
                        <strong>{line.productName}</strong>
                        {line.note ? <p className="muted">{line.note}</p> : null}
                        <p className="muted">{currency(line.unitPrice, settings.currency)} c/u</p>
                      </div>
                      <div className="grid" style={{ justifyItems: "end", gap: 10 }}>
                        <div className="quantity-stepper">
                          <button type="button" onClick={() => updateQuantity(line.id, -1)} aria-label="Reducir cantidad">
                            <Minus size={16} />
                          </button>
                          <strong>{line.quantity}</strong>
                          <button type="button" onClick={() => updateQuantity(line.id, 1)} aria-label="Aumentar cantidad">
                            <Plus size={16} />
                          </button>
                        </div>
                        <div className="inline-icon">
                          <strong>{currency(line.subtotal, settings.currency)}</strong>
                          <button className="icon-button" type="button" onClick={() => removeLine(line.id)} aria-label="Quitar item">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="empty-state">El carrito esta vacio. Agrega productos desde el catalogo o usa producto libre.</div>
                )}
              </div>

              <div className="field">
                <label>Descuento</label>
                <input type="number" min="0" step="0.01" value={discount} onChange={(event) => setDiscount(Number(event.target.value))} />
              </div>

              <div className="payment-selector">
                {paymentMethods.map((method) => (
                  <button
                    key={method}
                    type="button"
                    className={`payment-option ${paymentMethod === method ? "is-active" : ""}`}
                    onClick={() => setPaymentMethod(method)}
                  >
                    <strong>{method}</strong>
                    <span className="muted">{paymentMethod === method ? currency(total, settings.currency) : "Seleccionar"}</span>
                  </button>
                ))}
              </div>

              <div className="summary-grid">
                <div className="summary-card">
                  <span className="muted">Subtotal</span>
                  <strong>{currency(subtotal, settings.currency)}</strong>
                </div>
                <div className="summary-card">
                  <span className="muted">Descuento</span>
                  <strong>{currency(discount, settings.currency)}</strong>
                </div>
                <div className="summary-card">
                  <span className="muted">Total</span>
                  <strong>{currency(total, settings.currency)}</strong>
                </div>
              </div>

              <button className="primary-button full-width" type="button" onClick={() => setConfirmOpen(true)} disabled={!cart.length}>
                <span className="inline-icon">
                  <ReceiptText size={18} />
                  Emitir Nota
                </span>
              </button>
            </article>

            <article className="ticket-preview">
              <div className="ticket-preview-header">
                <div>
                  <p className="eyebrow">Vista previa</p>
                  <h2>Ticket termico</h2>
                </div>
                <span className="chip subtle">{settings.printerWidth}</span>
              </div>

              <div className="ticket-paper">
                <p style={{ textAlign: "center", margin: 0 }}>
                  <strong>{settings.businessName}</strong>
                </p>
                {settings.address ? <p style={{ textAlign: "center", margin: "6px 0 0" }}>{settings.address}</p> : null}
                {settings.ruc ? <p style={{ textAlign: "center", margin: "6px 0 0" }}>RUC {settings.ruc}</p> : null}
                <hr />
                <div className="ticket-line">
                  <span>Nota</span>
                  <span>{nextNoteNumber}</span>
                </div>
                <div className="ticket-line">
                  <span>Fecha</span>
                  <span>{new Date().toLocaleString("es-PE")}</span>
                </div>
                <div className="ticket-line">
                  <span>Pago</span>
                  <span>{paymentMethod}</span>
                </div>
                <div className="ticket-line">
                  <span>Usuario</span>
                  <span>{session?.fullName ?? "Usuario activo"}</span>
                </div>
                <hr />
                {cart.length ? (
                  cart.map((line) => (
                    <div key={line.id} style={{ marginBottom: 10 }}>
                      <div>{line.productName}</div>
                      {line.note ? <div className="muted" style={{ fontSize: ".8rem" }}>{line.note}</div> : null}
                      <div className="ticket-line">
                        <span>
                          {line.quantity} x {currency(line.unitPrice, settings.currency)}
                        </span>
                        <span>{currency(line.subtotal, settings.currency)}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p style={{ textAlign: "center", margin: 0 }}>Sin productos agregados</p>
                )}
                <hr />
                <div className="ticket-line">
                  <strong>Total</strong>
                  <strong>{currency(total, settings.currency)}</strong>
                </div>
              </div>

              <div className="hint-card">
                {connectedPrinter
                  ? `Impresora enlazada: ${connectedPrinter}`
                  : isBluetoothPrintingAvailable()
                    ? "Chrome en Android permite conectar una impresora termica por Bluetooth."
                    : "Si Web Bluetooth no esta disponible, el ticket se abrira en la impresion del sistema."}
              </div>
            </article>
          </aside>
        </div>
      </div>

      {confirmOpen ? (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3>Confirmar emision de la nota</h3>
            <p>
              Se emitira la nota <strong>{nextNoteNumber}</strong> por <strong>{currency(total, settings.currency)}</strong> usando{" "}
              <strong>{paymentMethod}</strong>.
              {settings.autoPrint ? " El ticket se imprimira automaticamente despues de guardar." : ""}
            </p>
            <div className="modal-actions">
              <button className="ghost-button" type="button" onClick={() => setConfirmOpen(false)}>
                Cancelar
              </button>
              <button className="primary-button" type="button" onClick={() => void emitSale()}>
                Emitir ahora
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {busyLabel ? (
        <div className="loader-overlay" aria-live="polite">
          <div className="loader-card">
            <div className="loader-ring" />
            <strong>{busyLabel}</strong>
            <p className="muted" style={{ marginBottom: 0 }}>
              Espera un momento mientras completamos la operacion.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
