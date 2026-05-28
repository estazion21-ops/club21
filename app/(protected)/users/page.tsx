"use client";

import { LockKeyhole, PencilLine, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import type { AppUser, PermissionKey, RolePermissions, UserRole } from "@/lib/types";
import { roleLabels } from "@/lib/utils";
import { useAppState } from "@/providers/app-state-provider";

const emptyUser = {
  fullName: "",
  username: "",
  email: "",
  password: "",
  role: "cashier" as UserRole,
  active: true
};

const permissionLabels: { key: PermissionKey; label: string }[] = [
  { key: "canAccessDashboard", label: "Acceso dashboard" },
  { key: "canUsePos", label: "Tomar pedidos / POS" },
  { key: "canViewHistory", label: "Ver historial" },
  { key: "canManageProducts", label: "Gestionar productos" },
  { key: "canManagePettyCash", label: "Registrar caja chica" },
  { key: "canConfigurePettyCash", label: "Configurar monto inicial" },
  { key: "canEditPettyCashEntries", label: "Editar / eliminar caja chica" },
  { key: "canManageUsers", label: "Gestionar usuarios" },
  { key: "canManageSettings", label: "Editar configuracion" },
  { key: "canViewReports", label: "Ver reportes" },
  { key: "canPrintTickets", label: "Imprimir tickets" }
];

export default function UsersPage() {
  const { users, rolePermissions, createUser, updateUser, deleteUser, updateRolePermissions, session } = useAppState();
  const [form, setForm] = useState(emptyUser);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [selectedRole, setSelectedRole] = useState<UserRole>("cashier");

  const activeCount = useMemo(() => users.filter((user) => user.active).length, [users]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (editingUser) {
      await updateUser({
        ...editingUser,
        ...form
      });
      setEditingUser(null);
    } else {
      await createUser(form);
    }
    setForm(emptyUser);
  };

  const beginEdit = (user: AppUser) => {
    setEditingUser(user);
    setForm({
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      password: user.password,
      role: user.role,
      active: user.active
    });
  };

  const togglePermission = async (role: UserRole, permissions: RolePermissions, permission: PermissionKey) => {
    await updateRolePermissions(role, {
      ...permissions,
      [permission]: !permissions[permission]
    });
  };

  return (
    <div className="grid">
      <section className="section-header">
        <div>
          <p className="eyebrow">Usuarios / Trabajadores</p>
          <h1>Control de acceso y roles</h1>
          <p className="muted">Crea trabajadores, define su rol y ajusta permisos para cada tipo de usuario.</p>
        </div>
        <span className="chip subtle">{activeCount} usuarios activos</span>
      </section>

      <div className="grid two-columns">
        <section className="surface-panel">
          <div className="section-header">
            <div>
              <p className="eyebrow">Nuevo usuario</p>
              <h2>{editingUser ? "Editar trabajador" : "Crear trabajador"}</h2>
              <p className="muted">Cada persona puede iniciar sesion con su propio usuario o correo.</p>
            </div>
          </div>

          <form className="grid" onSubmit={(event) => void handleSubmit(event)}>
            <div className="field-grid">
              <div className="field">
                <label>Nombre</label>
                <input value={form.fullName} onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))} required />
              </div>
              <div className="field">
                <label>Rol</label>
                <select value={form.role} onChange={(event) => setForm((current) => ({ ...current, role: event.target.value as UserRole }))}>
                  {Object.entries(roleLabels).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Usuario</label>
                <input value={form.username} onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))} required />
              </div>
              <div className="field">
                <label>Correo</label>
                <input type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} required />
              </div>
              <div className="field">
                <label>Contrasena</label>
                <div className="input-with-icon">
                  <LockKeyhole size={18} />
                  <input
                    type="text"
                    value={form.password}
                    onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="field">
                <label>Estado</label>
                <select value={String(form.active)} onChange={(event) => setForm((current) => ({ ...current, active: event.target.value === "true" }))}>
                  <option value="true">Activo</option>
                  <option value="false">Inactivo</option>
                </select>
              </div>
            </div>

            <div className="button-row">
              <button className="primary-button" type="submit">
                <span className="inline-icon">
                  <UserPlus size={16} />
                  {editingUser ? "Guardar usuario" : "Crear usuario"}
                </span>
              </button>
              {editingUser ? (
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => {
                    setEditingUser(null);
                    setForm(emptyUser);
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
              <p className="eyebrow">Trabajadores</p>
              <h2>Usuarios registrados</h2>
              <p className="muted">El administrador puede editar o desactivar accesos cuando sea necesario.</p>
            </div>
          </div>

          <div className="list-stack">
            {users.map((user) => (
              <article key={user.id} className="history-card">
                <div className="section-header">
                  <div>
                    <strong>{user.fullName}</strong>
                    <p className="muted">
                      {roleLabels[user.role]} · {user.username} · {user.email}
                    </p>
                  </div>
                  <div className="responsive-actions">
                    <span className={`tag ${user.active ? "success" : "danger"}`}>{user.active ? "Activo" : "Inactivo"}</span>
                    <button className="ghost-button" type="button" onClick={() => beginEdit(user)}>
                      <span className="inline-icon">
                        <PencilLine size={16} />
                        Editar
                      </span>
                    </button>
                    {user.id !== session?.id ? (
                      <button className="danger-button" type="button" onClick={() => void deleteUser(user.id)}>
                        <span className="inline-icon">
                          <Trash2 size={16} />
                          Eliminar
                        </span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section className="surface-panel">
        <div className="section-header">
          <div>
            <p className="eyebrow">Permisos por rol</p>
            <h2>Configuracion granular</h2>
            <p className="muted">El administrador define que puede hacer cada rol dentro del POS.</p>
          </div>
          <select value={selectedRole} onChange={(event) => setSelectedRole(event.target.value as UserRole)} style={{ maxWidth: 220 }}>
            {Object.entries(roleLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid three-columns">
          {permissionLabels.map((permission) => (
            <button
              key={permission.key}
              type="button"
              className={`payment-option ${rolePermissions[selectedRole][permission.key] ? "is-active" : ""}`}
              onClick={() => void togglePermission(selectedRole, rolePermissions[selectedRole], permission.key)}
            >
              <span className="inline-icon">
                <ShieldCheck size={16} />
                {permission.label}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
