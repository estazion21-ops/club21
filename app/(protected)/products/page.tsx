"use client";

import Link from "next/link";
import { Image as ImageIcon, PackagePlus, PencilLine, Tags, Trash2 } from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { ProductItem } from "@/lib/types";
import { currency, getProductCategoryList, getStockLabel, isLowStock, NO_STOCK_LIMIT } from "@/lib/utils";
import { useAppState } from "@/providers/app-state-provider";

type ProductFormState = {
  name: string;
  sku: string;
  description: string;
  imageUrl: string;
  price: number;
  category: string;
  stock: string;
  tracksStock: boolean;
  active: boolean;
};

const emptyProduct: ProductFormState = {
  name: "",
  sku: "",
  description: "",
  imageUrl: "",
  price: 0,
  category: "",
  stock: "",
  tracksStock: false,
  active: true
};

export default function ProductsPage() {
  const { catalog, productCategories, settings, addCatalogProduct, updateCatalogProduct, deleteCatalogProduct } = useAppState();
  const [form, setForm] = useState<ProductFormState>(emptyProduct);
  const [editingId, setEditingId] = useState<string | null>(null);
  const formCardRef = useRef<HTMLElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const categoryOptions = useMemo(() => getProductCategoryList(catalog, productCategories), [catalog, productCategories]);
  const defaultCategory = categoryOptions[0] ?? "Otros";

  useEffect(() => {
    if (!form.category) {
      setForm((current) => ({ ...current, category: defaultCategory }));
    }
  }, [defaultCategory, form.category]);

  const sortedCatalog = useMemo(
    () => [...catalog].sort((a, b) => a.category?.localeCompare(b.category || "") || a.name.localeCompare(b.name)),
    [catalog]
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const normalizedStock = form.tracksStock ? Math.max(0, Number(form.stock) || 0) : NO_STOCK_LIMIT;
    const payload = {
      name: form.name,
      sku: form.sku,
      description: form.description,
      imageUrl: form.imageUrl,
      price: form.price,
      category: form.category || defaultCategory,
      stock: normalizedStock,
      active: form.active
    };

    if (editingId) {
      await updateCatalogProduct({ id: editingId, ...payload });
      setEditingId(null);
    } else {
      await addCatalogProduct(payload);
    }

    setForm({ ...emptyProduct, category: defaultCategory });
  };

  const beginEdit = (product: ProductItem) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      sku: product.sku ?? "",
      description: product.description ?? "",
      imageUrl: product.imageUrl ?? "",
      price: product.price,
      category: product.category ?? defaultCategory,
      stock: product.stock >= 0 ? String(product.stock) : "",
      tracksStock: product.stock >= 0,
      active: product.active
    });

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        formCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        nameInputRef.current?.focus();
      });
    }
  };

  return (
    <div className="product-grid two-columns">
      <section className="surface-panel" ref={formCardRef}>
        <div className="section-header">
          <div>
            <p className="eyebrow">Gestion de productos</p>
            <h1>{editingId ? "Editar producto" : "Agregar producto"}</h1>
            <p className="muted">Catalogo para cafeteria con categorias administrables, precio y stock opcional.</p>
          </div>
          <Link className="ghost-button" href="/categories">
            <span className="inline-icon">
              <Tags size={16} />
              Administrar categorias
            </span>
          </Link>
        </div>

        <form className="grid" onSubmit={(event) => void handleSubmit(event)}>
          <div className="field-grid">
            <div className="field">
              <label>Nombre</label>
              <input
                ref={nameInputRef}
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label>SKU</label>
              <input value={form.sku} onChange={(event) => setForm((current) => ({ ...current, sku: event.target.value }))} />
            </div>
            <div className="field">
              <label>Categoria</label>
              <select value={form.category || defaultCategory} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}>
                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Precio</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(event) => setForm((current) => ({ ...current, price: Number(event.target.value) }))}
                required
              />
            </div>
            <div className="field">
              <label>Control de stock</label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.tracksStock}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      tracksStock: event.target.checked,
                      stock: event.target.checked ? current.stock || "0" : ""
                    }))
                  }
                />
                <span>Descontar stock automaticamente en cada venta</span>
              </label>
            </div>
            <div className="field">
              <label>Stock opcional</label>
              <input
                type="number"
                min="0"
                placeholder={form.tracksStock ? "Ejemplo: 20" : "Sin control de stock"}
                value={form.stock}
                onChange={(event) => setForm((current) => ({ ...current, stock: event.target.value }))}
                disabled={!form.tracksStock}
              />
            </div>
            <div className="field">
              <label>Imagen URL</label>
              <input value={form.imageUrl} onChange={(event) => setForm((current) => ({ ...current, imageUrl: event.target.value }))} />
            </div>
          </div>

          <div className="field">
            <label>Descripcion</label>
            <textarea value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
          </div>

          <div className="button-row">
            <button className="primary-button" type="submit">
              <span className="inline-icon">
                <PackagePlus size={16} />
                {editingId ? "Guardar cambios" : "Agregar producto"}
              </span>
            </button>

            {editingId ? (
              <button
                className="ghost-button"
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm({ ...emptyProduct, category: defaultCategory });
                }}
              >
                Cancelar edicion
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="surface-panel">
        <div className="section-header">
          <div>
            <p className="eyebrow">Catalogo</p>
            <h2>{catalog.length} productos registrados</h2>
            <p className="muted">Los productos sin stock cargado se pueden vender sin bloquear el POS.</p>
          </div>
          <span className="chip subtle">{settings.businessName}</span>
        </div>

        <div className="list-stack">
          {sortedCatalog.map((product) => (
            <article key={product.id} className="product-card">
              <div className="summary-row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <div className="inline-icon" style={{ alignItems: "flex-start" }}>
                  {product.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      style={{ width: 76, height: 76, objectFit: "cover", borderRadius: 18, border: "1px solid var(--border)" }}
                    />
                  ) : (
                    <div className="product-image-fallback" style={{ width: 76, aspectRatio: "1 / 1" }}>
                      <ImageIcon size={24} />
                    </div>
                  )}
                  <div>
                    <strong>{product.name}</strong>
                    <p className="muted">
                      {product.category} · {getStockLabel(product.stock)}
                    </p>
                    <p className="muted">{product.description || "Sin descripcion adicional"}</p>
                  </div>
                </div>
                <span className={`tag ${isLowStock(product.stock) ? "warning" : "success"}`}>{currency(product.price, settings.currency)}</span>
              </div>

              <div className="button-row" style={{ marginTop: 14, flexWrap: "wrap" }}>
                <button className="ghost-button" type="button" onClick={() => beginEdit(product)}>
                  <span className="inline-icon">
                    <PencilLine size={16} />
                    Editar
                  </span>
                </button>
                <button className="danger-button" type="button" onClick={() => void deleteCatalogProduct(product.id)}>
                  <span className="inline-icon">
                    <Trash2 size={16} />
                    Eliminar
                  </span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
