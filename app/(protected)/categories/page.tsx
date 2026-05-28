"use client";

import { FormEvent, useMemo, useState } from "react";
import { PencilLine, Tags, Trash2 } from "lucide-react";
import type { ProductCategory } from "@/lib/types";
import { useAppState } from "@/providers/app-state-provider";

export default function CategoriesPage() {
  const { productCategories, catalog, addProductCategory, updateProductCategory, deleteProductCategory } = useAppState();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<ProductCategory | null>(null);

  const categoriesWithUsage = useMemo(
    () =>
      [...productCategories]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((category) => ({
          ...category,
          usage: catalog.filter((product) => (product.category || "Otros").toLowerCase() === category.name.toLowerCase()).length
        })),
    [catalog, productCategories]
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (editing) {
      await updateProductCategory({ ...editing, name });
      setEditing(null);
    } else {
      await addProductCategory(name);
    }
    setName("");
  };

  return (
    <div className="product-grid two-columns">
      <section className="surface-panel">
        <div className="section-header">
          <div>
            <p className="eyebrow">Categorias de productos</p>
            <h1>{editing ? "Editar categoria" : "Nueva categoria"}</h1>
            <p className="muted">Organiza el catalogo del POS con categorias rapidas para caja y pedidos.</p>
          </div>
          <span className="chip subtle">{productCategories.length} categorias</span>
        </div>

        <form className="grid" onSubmit={(event) => void handleSubmit(event)}>
          <div className="field">
            <label>Nombre de la categoria</label>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Cafe, Te, Sandwiches..." required />
          </div>

          <div className="button-row">
            <button className="primary-button" type="submit">
              <span className="inline-icon">
                <Tags size={16} />
                {editing ? "Guardar categoria" : "Crear categoria"}
              </span>
            </button>

            {editing ? (
              <button
                className="ghost-button"
                type="button"
                onClick={() => {
                  setEditing(null);
                  setName("");
                }}
              >
                Cancelar
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="surface-panel">
        <div className="section-header">
          <div>
            <p className="eyebrow">Listado</p>
            <h2>Categorias disponibles</h2>
            <p className="muted">Si eliminas una categoria, los productos asociados pasan automaticamente a Otros.</p>
          </div>
        </div>

        <div className="list-stack">
          {categoriesWithUsage.map((category) => (
            <article key={category.id} className="product-card">
              <div className="summary-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <strong>{category.name}</strong>
                  <p className="muted">{category.usage} productos asociados</p>
                </div>
                <span className="chip subtle">{category.usage ? "En uso" : "Libre"}</span>
              </div>

              <div className="button-row" style={{ marginTop: 14, flexWrap: "wrap" }}>
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => {
                    setEditing(category);
                    setName(category.name);
                  }}
                >
                  <span className="inline-icon">
                    <PencilLine size={16} />
                    Editar
                  </span>
                </button>
                <button className="danger-button" type="button" onClick={() => void deleteProductCategory(category.id)}>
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
