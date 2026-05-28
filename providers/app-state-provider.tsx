"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type {
  AppData,
  AppUser,
  AuditLog,
  BusinessSettings,
  CashEntry,
  ExpenseCategory,
  ExpenseRecord,
  PaymentMethod,
  PermissionKey,
  ProductCategory,
  ProductItem,
  PurchaseRecord,
  RolePermissions,
  SaleLine,
  SaleRecord,
  UserRole
} from "@/lib/types";
import {
  canUsePermission,
  computeDashboardMetrics,
  createNoteNumber,
  defaultRolePermissions,
  ensureSaleLine,
  getDefaultRouteForPermissions,
  hasStockTracking,
  normalizeText,
  NO_STOCK_LIMIT,
  slugId
} from "@/lib/utils";
import { deleteRecord, getFallbackData, loadAppData, saveFallbackData, saveRecord } from "@/lib/storage";
import { hasSupabaseEnv, supabase } from "@/lib/supabase";

const SESSION_STORAGE_KEY = "typica-pos-session-user";
const noPermissions: RolePermissions = {
  canAccessDashboard: false,
  canUsePos: false,
  canViewHistory: false,
  canManageProducts: false,
  canManagePettyCash: false,
  canConfigurePettyCash: false,
  canEditPettyCashEntries: false,
  canManageUsers: false,
  canManageSettings: false,
  canViewReports: false,
  canPrintTickets: false
};

type SessionUser = AppUser;

interface AppStateContextValue extends AppData {
  authReady: boolean;
  loading: boolean;
  isCloudMode: boolean;
  session: SessionUser | null;
  sessionPermissions: RolePermissions;
  alerts: { id: string; tone: "success" | "error"; message: string }[];
  login: (identifier: string, password: string) => Promise<string>;
  logout: () => Promise<void>;
  addAlert: (tone: "success" | "error", message: string) => void;
  can: (permission: PermissionKey) => boolean;
  getDefaultRoute: () => string;
  createSale: (input: {
    lines: SaleLine[];
    paymentMethod: PaymentMethod;
    discount: number;
    paymentBreakdown: SaleRecord["paymentBreakdown"];
  }) => Promise<SaleRecord>;
  voidSale: (saleId: string, reason: string) => Promise<void>;
  setPettyCashInitialAmount: (amount: number) => Promise<void>;
  addCashExpense: (entry: { amount: number; description: string; category: string; receiptUrl?: string }) => Promise<void>;
  updateCashEntry: (entry: CashEntry) => Promise<void>;
  deleteCashEntry: (entryId: string) => Promise<void>;
  addPurchase: (purchase: Omit<PurchaseRecord, "id">) => Promise<void>;
  addExpense: (expense: Omit<ExpenseRecord, "id">) => Promise<void>;
  saveSettings: (settings: BusinessSettings) => Promise<void>;
  addCategory: (name: string) => Promise<void>;
  addProductCategory: (name: string) => Promise<void>;
  updateProductCategory: (category: ProductCategory) => Promise<void>;
  deleteProductCategory: (categoryId: string) => Promise<void>;
  addCatalogProduct: (product: Omit<ProductItem, "id">) => Promise<void>;
  updateCatalogProduct: (product: ProductItem) => Promise<void>;
  deleteCatalogProduct: (productId: string) => Promise<void>;
  createUser: (user: Omit<AppUser, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  updateUser: (user: AppUser) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;
  updateRolePermissions: (role: UserRole, permissions: RolePermissions) => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(getFallbackData);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<SessionUser | null>(null);
  const [alerts, setAlerts] = useState<AppStateContextValue["alerts"]>([]);

  const addAlert = (tone: "success" | "error", message: string) => {
    const id = slugId();
    setAlerts((current) => [...current, { id, tone, message }]);
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        setAlerts((current) => current.filter((item) => item.id !== id));
      }, 3600);
    }
  };

  const persist = async (next: AppData) => {
    setData(next);
    saveFallbackData(next);
  };

  const syncRecordSafely = async (table: string, payload: Record<string, unknown>, localMessage?: string) => {
    try {
      await saveRecord(table, payload);
    } catch (error) {
      addAlert("error", localMessage ?? (error instanceof Error ? error.message : "Se guardo solo en el dispositivo."));
    }
  };

  const syncRecordQuietly = async (table: string, payload: Record<string, unknown>) => {
    try {
      await saveRecord(table, payload);
    } catch {
      // Keep local-first behavior when optional cloud tables are not present.
    }
  };

  const deleteRecordQuietly = async (table: string, id: string) => {
    try {
      await deleteRecord(table, id);
    } catch {
      // Keep local-first behavior when optional cloud tables are not present.
    }
  };

  const persistSessionUser = (user: SessionUser | null) => {
    if (typeof window === "undefined") {
      return;
    }

    if (!user) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }

    localStorage.setItem(SESSION_STORAGE_KEY, user.id);
  };

  const appendAudit = async (currentData: AppData, log: Omit<AuditLog, "id" | "createdAt">) => {
    const auditEntry: AuditLog = {
      id: slugId(),
      createdAt: new Date().toISOString(),
      ...log
    };
    await persist({ ...currentData, auditLogs: [auditEntry, ...currentData.auditLogs] });
    return auditEntry;
  };

  const currentUser = session;
  const sessionPermissions = session ? data.rolePermissions[session.role] ?? defaultRolePermissions.admin : noPermissions;

  const can = (permission: PermissionKey) => canUsePermission(sessionPermissions, permission);

  const assertPermission = (permission: PermissionKey, message: string) => {
    if (!can(permission)) {
      throw new Error(message);
    }
  };

  useEffect(() => {
    let mounted = true;
    let cleanup: (() => void) | undefined;

    const boot = async () => {
      try {
        if (hasSupabaseEnv && supabase) {
          const { data: auth } = await supabase.auth.getSession();
          if (!mounted) {
            return;
          }

          const sessionUser = auth.session?.user;
          if (sessionUser) {
            const loaded = await loadAppData();
            if (!mounted) {
              return;
            }

            setData(loaded);
            const existing = loaded.users.find((user) => user.email === sessionUser.email);
            if (existing) {
              setSession(existing);
              persistSessionUser(existing);
            }
          }

          const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
            if (!mounted) {
              return;
            }

            const user = nextSession?.user;
            if (!user) {
              setSession(null);
              persistSessionUser(null);
              return;
            }

            const refreshed = await loadAppData();
            if (!mounted) {
              return;
            }

            setData(refreshed);
            const existing = refreshed.users.find((item) => item.email === user.email);
            if (existing) {
              setSession(existing);
              persistSessionUser(existing);
            }
          });

          cleanup = () => listener.subscription.unsubscribe();
        } else {
          const loaded = await loadAppData();
          if (!mounted) {
            return;
          }

          setData(loaded);

          const localSessionId = typeof window !== "undefined" ? localStorage.getItem(SESSION_STORAGE_KEY) : null;
          if (localSessionId) {
            const localUser = loaded.users.find((user) => user.id === localSessionId && user.active);
            if (localUser) {
              setSession(localUser);
            }
          }
        }
      } catch (error) {
        if (mounted) {
          addAlert("error", error instanceof Error ? error.message : "No se pudo cargar la informacion.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
          setAuthReady(true);
        }
      }
    };

    void boot();

    return () => {
      mounted = false;
      cleanup?.();
    };
  }, []);

  const login = async (identifier: string, password: string) => {
    const normalizedIdentifier = identifier.trim().toLowerCase();

    if (hasSupabaseEnv && supabase) {
      const { error, data: auth } = await supabase.auth.signInWithPassword({ email: identifier, password });
      if (error) {
        throw new Error(error.message);
      }

      const loaded = await loadAppData();
      setData(loaded);

      const existing = loaded.users.find((user) => user.email === (auth.user.email ?? ""));
      if (existing) {
        setSession(existing);
        persistSessionUser(existing);
        addAlert("success", `Bienvenido, ${existing.fullName}.`);
        return getDefaultRouteForPermissions(loaded.rolePermissions[existing.role] ?? defaultRolePermissions.admin);
      }

      throw new Error("El usuario existe en Auth, pero no esta registrado en la tabla app_users.");
    }

    const localUser = data.users.find(
      (user) =>
        user.active &&
        (user.email.toLowerCase() === normalizedIdentifier || user.username.toLowerCase() === normalizedIdentifier) &&
        user.password === password
    );

    if (localUser) {
      setSession(localUser);
      persistSessionUser(localUser);
      addAlert("success", `Bienvenido, ${localUser.fullName}.`);
      return getDefaultRouteForPermissions(data.rolePermissions[localUser.role] ?? defaultRolePermissions.admin);
    }

    throw new Error("Credenciales invalidas. Usa un usuario activo configurado en el sistema.");
  };

  const logout = async () => {
    if (hasSupabaseEnv && supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    persistSessionUser(null);
  };

  const recordAudit = async (currentData: AppData, action: Omit<AuditLog, "id" | "createdAt">) => {
    return appendAudit(currentData, action);
  };

  const createSale: AppStateContextValue["createSale"] = async ({ lines, paymentMethod, discount, paymentBreakdown }) => {
    assertPermission("canUsePos", "Tu rol no tiene permiso para registrar pedidos o ventas.");

    const actor = currentUser;
    if (!actor) {
      throw new Error("No hay una sesion activa.");
    }

    const cleanLines = lines
      .map(ensureSaleLine)
      .filter((line) => line.productName && line.quantity > 0 && line.unitPrice >= 0);

    if (!cleanLines.length) {
      throw new Error("Agrega al menos un producto antes de emitir la nota.");
    }

    const subtotal = Number(cleanLines.reduce((sum, line) => sum + line.subtotal, 0).toFixed(2));
    const safeDiscount = Math.max(0, Number(discount) || 0);
    const total = Number(Math.max(subtotal - safeDiscount, 0).toFixed(2));

    const sale: SaleRecord = {
      id: slugId(),
      noteNumber: createNoteNumber(data.sales, data.settings.notePrefix),
      createdAt: new Date().toISOString(),
      userId: actor.id,
      userName: actor.fullName,
      paymentMethod,
      lines: cleanLines,
      subtotal,
      discount: safeDiscount,
      total,
      status: "active",
      paymentBreakdown
    };

    const nextCatalog = data.catalog.map((item) => {
      const matchingLines = cleanLines.filter((line) => line.productId === item.id || line.productName === item.name);
      if (!matchingLines.length) {
        return item;
      }

      const quantitySold = matchingLines.reduce((sum, line) => sum + line.quantity, 0);
      return {
        ...item,
        stock: hasStockTracking(item.stock) ? Math.max(0, item.stock - quantitySold) : NO_STOCK_LIMIT
      };
    });

    const next = { ...data, sales: [sale, ...data.sales], catalog: nextCatalog };
    await persist(next);

    await syncRecordSafely(
      "sales",
      {
        id: sale.id,
        note_number: sale.noteNumber,
        created_at: sale.createdAt,
        user_id: sale.userId,
        user_name: sale.userName,
        payment_method: sale.paymentMethod,
        lines: sale.lines,
        subtotal: sale.subtotal,
        discount: sale.discount,
        total: sale.total,
        status: sale.status,
        payment_breakdown: sale.paymentBreakdown
      },
      "La nota se guardo localmente, pero no se sincronizo con la nube."
    );

    await recordAudit(next, {
      action: "sale_created",
      entityType: "sale",
      entityId: sale.id,
      description: `${actor.fullName} creo la nota ${sale.noteNumber}.`,
      userId: actor.id,
      userName: actor.fullName
    });

    addAlert("success", `Nota ${sale.noteNumber} emitida correctamente.`);
    return sale;
  };

  const voidSale: AppStateContextValue["voidSale"] = async (saleId, reason) => {
    const target = data.sales.find((sale) => sale.id === saleId);
    const actor = currentUser;
    if (!target || !actor) {
      return;
    }

    const normalizedReason = normalizeText(reason) || "Anulacion manual";
    const nextSales: SaleRecord[] = data.sales.map((sale) =>
      sale.id === saleId ? { ...sale, status: "voided" as const, voidReason: normalizedReason } : sale
    );

    const next = { ...data, sales: nextSales };
    await persist(next);
    await syncRecordSafely(
      "sales",
      {
        id: target.id,
        note_number: target.noteNumber,
        created_at: target.createdAt,
        user_id: target.userId,
        user_name: target.userName,
        payment_method: target.paymentMethod,
        lines: target.lines,
        subtotal: target.subtotal,
        discount: target.discount,
        total: target.total,
        status: "voided",
        void_reason: normalizedReason,
        payment_breakdown: target.paymentBreakdown
      },
      "La anulacion quedo guardada solo de forma local."
    );
    await recordAudit(next, {
      action: "sale_voided",
      entityType: "sale",
      entityId: target.id,
      description: `${actor.fullName} anulo la nota ${target.noteNumber}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", `Nota ${target.noteNumber} anulada.`);
  };

  const setPettyCashInitialAmount: AppStateContextValue["setPettyCashInitialAmount"] = async (amount) => {
    assertPermission("canConfigurePettyCash", "Tu rol no puede configurar el monto inicial de caja chica.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const sanitizedAmount = Math.max(0, Number(amount) || 0);
    const latestInitial = data.cashEntries
      .filter((entry) => entry.type === "initial")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

    const initialEntry: CashEntry = latestInitial
      ? {
          ...latestInitial,
          amount: sanitizedAmount,
          createdAt: new Date().toISOString(),
          description: "Apertura de caja chica",
          category: "Configuracion inicial",
          userId: actor.id,
          userName: actor.fullName,
          updatedAt: new Date().toISOString(),
          updatedByUserId: actor.id,
          updatedByUserName: actor.fullName
        }
      : {
          id: slugId(),
          type: "initial",
          createdAt: new Date().toISOString(),
          amount: sanitizedAmount,
          description: "Apertura de caja chica",
          category: "Configuracion inicial",
          userId: actor.id,
          userName: actor.fullName
        };

    const nextEntries = latestInitial
      ? data.cashEntries.map((entry) => (entry.id === latestInitial.id ? initialEntry : entry))
      : [initialEntry, ...data.cashEntries];

    const next = { ...data, cashEntries: nextEntries };
    await persist(next);
    await syncRecordSafely(
      "cash_entries",
      {
        id: initialEntry.id,
        type: initialEntry.type,
        created_at: initialEntry.createdAt,
        amount: initialEntry.amount,
        description: initialEntry.description,
        category: initialEntry.category,
        user_id: initialEntry.userId,
        user_name: initialEntry.userName,
        updated_at: initialEntry.updatedAt,
        updated_by_user_id: initialEntry.updatedByUserId,
        updated_by_user_name: initialEntry.updatedByUserName
      },
      "El monto inicial quedo guardado solo en el dispositivo."
    );
    await recordAudit(next, {
      action: "petty_cash_configured",
      entityType: "cash",
      entityId: initialEntry.id,
      description: `${actor.fullName} actualizo el monto inicial de caja chica a ${sanitizedAmount}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Monto inicial de caja chica actualizado.");
  };

  const addCashExpense: AppStateContextValue["addCashExpense"] = async ({ amount, description, category, receiptUrl }) => {
    assertPermission("canManagePettyCash", "Tu rol no puede registrar gastos de caja chica.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const entry: CashEntry = {
      id: slugId(),
      type: "expense",
      createdAt: new Date().toISOString(),
      amount: Math.max(0, Number(amount) || 0),
      description: normalizeText(description),
      category: normalizeText(category) || "General",
      userId: actor.id,
      userName: actor.fullName,
      receiptUrl: receiptUrl?.trim() || ""
    };

    const next = { ...data, cashEntries: [entry, ...data.cashEntries] };
    await persist(next);
    await syncRecordSafely(
      "cash_entries",
      {
        id: entry.id,
        type: entry.type,
        created_at: entry.createdAt,
        amount: entry.amount,
        description: entry.description,
        category: entry.category,
        user_id: entry.userId,
        user_name: entry.userName,
        receipt_url: entry.receiptUrl
      },
      "El gasto de caja chica se guardo solo en este dispositivo."
    );
    await recordAudit(next, {
      action: "petty_cash_expense_created",
      entityType: "cash",
      entityId: entry.id,
      description: `${actor.fullName} registro un gasto de caja chica.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Gasto de caja chica registrado.");
  };

  const updateCashEntry: AppStateContextValue["updateCashEntry"] = async (entry) => {
    assertPermission("canEditPettyCashEntries", "Solo un administrador puede editar gastos de caja chica.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const nextEntry = {
      ...entry,
      description: normalizeText(entry.description),
      category: normalizeText(entry.category),
      updatedAt: new Date().toISOString(),
      updatedByUserId: actor.id,
      updatedByUserName: actor.fullName
    };
    const next = {
      ...data,
      cashEntries: data.cashEntries.map((item) => (item.id === entry.id ? nextEntry : item))
    };
    await persist(next);
    await syncRecordSafely("cash_entries", {
      id: nextEntry.id,
      type: nextEntry.type,
      created_at: nextEntry.createdAt,
      amount: nextEntry.amount,
      description: nextEntry.description,
      category: nextEntry.category,
      user_id: nextEntry.userId,
      user_name: nextEntry.userName,
      receipt_url: nextEntry.receiptUrl,
      updated_at: nextEntry.updatedAt,
      updated_by_user_id: nextEntry.updatedByUserId,
      updated_by_user_name: nextEntry.updatedByUserName
    });
    await recordAudit(next, {
      action: "petty_cash_expense_updated",
      entityType: "cash",
      entityId: nextEntry.id,
      description: `${actor.fullName} edito un movimiento de caja chica.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Movimiento de caja chica actualizado.");
  };

  const deleteCashEntry: AppStateContextValue["deleteCashEntry"] = async (entryId) => {
    assertPermission("canEditPettyCashEntries", "Solo un administrador puede eliminar gastos de caja chica.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const target = data.cashEntries.find((entry) => entry.id === entryId);
    if (!target) {
      return;
    }

    const next = {
      ...data,
      cashEntries: data.cashEntries.filter((entry) => entry.id !== entryId)
    };
    await persist(next);
    await recordAudit(next, {
      action: "petty_cash_expense_deleted",
      entityType: "cash",
      entityId: entryId,
      description: `${actor.fullName} elimino un movimiento de caja chica.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", `Movimiento "${target.description}" eliminado.`);
  };

  const addPurchase: AppStateContextValue["addPurchase"] = async (purchase) => {
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const nextPurchase = { ...purchase, id: slugId() };
    const next = { ...data, purchases: [nextPurchase, ...data.purchases] };
    await persist(next);
    await syncRecordSafely("purchases", {
      id: nextPurchase.id,
      created_at: nextPurchase.createdAt,
      product: nextPurchase.product,
      supplier: nextPurchase.supplier,
      quantity: nextPurchase.quantity,
      unit_price: nextPurchase.unitPrice,
      total: nextPurchase.total,
      receipt: nextPurchase.receipt,
      notes: nextPurchase.notes
    });
    await recordAudit(next, {
      action: "purchase_created",
      entityType: "purchase",
      entityId: nextPurchase.id,
      description: `${actor.fullName} registro una compra.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Compra registrada.");
  };

  const addExpense: AppStateContextValue["addExpense"] = async (expense) => {
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const nextExpense = { ...expense, id: slugId() };
    const next = { ...data, expenses: [nextExpense, ...data.expenses] };
    await persist(next);
    await syncRecordSafely("expenses", {
      id: nextExpense.id,
      created_at: nextExpense.createdAt,
      category_id: nextExpense.categoryId,
      category_name: nextExpense.categoryName,
      description: nextExpense.description,
      amount: nextExpense.amount,
      cadence: nextExpense.cadence,
      payment_method: nextExpense.paymentMethod,
      responsible: nextExpense.responsible
    });
    await recordAudit(next, {
      action: "expense_created",
      entityType: "expense",
      entityId: nextExpense.id,
      description: `${actor.fullName} registro un gasto general.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Gasto registrado correctamente.");
  };

  const saveSettings: AppStateContextValue["saveSettings"] = async (settings) => {
    assertPermission("canManageSettings", "Tu rol no puede modificar la configuracion del sistema.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const next = { ...data, settings };
    await persist(next);
    await syncRecordSafely(
      "business_settings",
      {
        id: "main",
        business_name: settings.businessName,
        logo_url: settings.logoUrl,
        address: settings.address,
        whatsapp: settings.whatsapp,
        ruc: settings.ruc,
        ticket_message: settings.ticketMessage,
        printer_name: settings.printerName,
        printer_width: settings.printerWidth,
        primary_color: settings.primaryColor,
        currency: settings.currency,
        bluetooth_service_uuid: settings.bluetoothServiceUuid,
        bluetooth_characteristic_uuid: settings.bluetoothCharacteristicUuid,
        note_prefix: settings.notePrefix,
        dark_mode: settings.darkMode,
        auto_print: settings.autoPrint
      },
      "Configuracion guardada localmente. La sincronizacion en nube requiere columnas compatibles."
    );
    await recordAudit(next, {
      action: "settings_updated",
      entityType: "settings",
      entityId: "main",
      description: `${actor.fullName} actualizo la configuracion del negocio.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Configuracion actualizada.");
  };

  const addCategory = async (name: string) => {
    const normalizedName = normalizeText(name);
    if (!normalizedName) {
      return;
    }

    const category = { id: slugId(), name: normalizedName };
    const next = { ...data, expenseCategories: [...data.expenseCategories, category] };
    await persist(next);
    await syncRecordSafely("expense_categories", { id: category.id, name: category.name });
    addAlert("success", "Categoria agregada.");
  };

  const addProductCategory: AppStateContextValue["addProductCategory"] = async (name) => {
    assertPermission("canManageProducts", "Tu rol no puede crear categorias de productos.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const normalizedName = normalizeText(name);
    if (!normalizedName) {
      throw new Error("Ingresa un nombre valido para la categoria.");
    }

    if (data.productCategories.some((category) => category.name.toLowerCase() === normalizedName.toLowerCase())) {
      throw new Error("Ya existe una categoria con ese nombre.");
    }

    const nextCategory: ProductCategory = { id: slugId(), name: normalizedName };
    const next = { ...data, productCategories: [...data.productCategories, nextCategory] };
    await persist(next);
    await syncRecordQuietly("product_categories", { id: nextCategory.id, name: nextCategory.name });
    await recordAudit(next, {
      action: "product_category_created",
      entityType: "product",
      entityId: nextCategory.id,
      description: `${actor.fullName} creo la categoria ${nextCategory.name}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Categoria de producto agregada.");
  };

  const updateProductCategory: AppStateContextValue["updateProductCategory"] = async (category) => {
    assertPermission("canManageProducts", "Tu rol no puede editar categorias de productos.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const normalizedName = normalizeText(category.name);
    if (!normalizedName) {
      throw new Error("La categoria no puede quedar vacia.");
    }

    if (
      data.productCategories.some(
        (item) => item.id !== category.id && item.name.toLowerCase() === normalizedName.toLowerCase()
      )
    ) {
      throw new Error("Otra categoria ya usa ese nombre.");
    }

    const previous = data.productCategories.find((item) => item.id === category.id);
    if (!previous) {
      return;
    }

    const nextCategories = data.productCategories.map((item) =>
      item.id === category.id ? { ...item, name: normalizedName } : item
    );
    const nextCatalog = data.catalog.map((item) =>
      item.category?.toLowerCase() === previous.name.toLowerCase() ? { ...item, category: normalizedName } : item
    );
    const next = { ...data, productCategories: nextCategories, catalog: nextCatalog };
    await persist(next);
    await syncRecordQuietly("product_categories", { id: category.id, name: normalizedName });
    await recordAudit(next, {
      action: "product_category_updated",
      entityType: "product",
      entityId: category.id,
      description: `${actor.fullName} actualizo la categoria ${previous.name} a ${normalizedName}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Categoria de producto actualizada.");
  };

  const deleteProductCategory: AppStateContextValue["deleteProductCategory"] = async (categoryId) => {
    assertPermission("canManageProducts", "Tu rol no puede eliminar categorias de productos.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const target = data.productCategories.find((item) => item.id === categoryId);
    if (!target) {
      return;
    }

    if (target.name.toLowerCase() === "otros") {
      throw new Error('La categoria "Otros" debe permanecer disponible.');
    }

    const nextCategories = data.productCategories.filter((item) => item.id !== categoryId);
    const nextCatalog = data.catalog.map((item) =>
      item.category?.toLowerCase() === target.name.toLowerCase() ? { ...item, category: "Otros" } : item
    );
    const next = { ...data, productCategories: nextCategories, catalog: nextCatalog };
    await persist(next);
    await deleteRecordQuietly("product_categories", categoryId);
    await recordAudit(next, {
      action: "product_category_deleted",
      entityType: "product",
      entityId: categoryId,
      description: `${actor.fullName} elimino la categoria ${target.name}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Categoria eliminada. Los productos asociados pasaron a Otros.");
  };

  const addCatalogProduct = async (product: Omit<ProductItem, "id">) => {
    assertPermission("canManageProducts", "Tu rol no puede crear productos.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const nextProduct = {
      ...product,
      id: slugId(),
      name: normalizeText(product.name),
      description: normalizeText(product.description ?? ""),
      category: normalizeText(product.category ?? "Otros"),
      imageUrl: product.imageUrl ?? "",
      stock: Number.isFinite(product.stock) && Number(product.stock) >= 0 ? Number(product.stock) : NO_STOCK_LIMIT
    };
    const nextProductCategories = data.productCategories.some(
      (category) => category.name.toLowerCase() === nextProduct.category.toLowerCase()
    )
      ? data.productCategories
      : [...data.productCategories, { id: slugId(), name: nextProduct.category }];
    const next = { ...data, catalog: [...data.catalog, nextProduct], productCategories: nextProductCategories };
    await persist(next);
    await syncRecordSafely("products", {
      id: nextProduct.id,
      name: nextProduct.name,
      sku: nextProduct.sku,
      price: nextProduct.price,
      category: nextProduct.category,
      active: nextProduct.active,
      stock: nextProduct.stock,
      image_url: nextProduct.imageUrl,
      description: nextProduct.description
    });
    await syncRecordQuietly("product_categories", {
      id: nextProductCategories.find((category) => category.name.toLowerCase() === nextProduct.category.toLowerCase())?.id ?? slugId(),
      name: nextProduct.category
    });
    await recordAudit(next, {
      action: "product_created",
      entityType: "product",
      entityId: nextProduct.id,
      description: `${actor.fullName} creo el producto ${nextProduct.name}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Producto agregado al catalogo.");
  };

  const updateCatalogProduct = async (product: ProductItem) => {
    assertPermission("canManageProducts", "Tu rol no puede editar productos.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const nextProduct = {
      ...product,
      name: normalizeText(product.name),
      description: normalizeText(product.description ?? ""),
      category: normalizeText(product.category ?? "Otros"),
      imageUrl: product.imageUrl ?? "",
      stock: Number.isFinite(product.stock) && Number(product.stock) >= 0 ? Number(product.stock) : NO_STOCK_LIMIT
    };
    const nextProductCategories = data.productCategories.some(
      (category) => category.name.toLowerCase() === nextProduct.category.toLowerCase()
    )
      ? data.productCategories
      : [...data.productCategories, { id: slugId(), name: nextProduct.category }];

    const next = {
      ...data,
      catalog: data.catalog.map((item) => (item.id === nextProduct.id ? nextProduct : item)),
      productCategories: nextProductCategories
    };

    await persist(next);
    await syncRecordSafely("products", {
      id: nextProduct.id,
      name: nextProduct.name,
      sku: nextProduct.sku,
      price: nextProduct.price,
      category: nextProduct.category,
      active: nextProduct.active,
      stock: nextProduct.stock,
      image_url: nextProduct.imageUrl,
      description: nextProduct.description
    });
    await syncRecordQuietly("product_categories", {
      id: nextProductCategories.find((category) => category.name.toLowerCase() === nextProduct.category.toLowerCase())?.id ?? slugId(),
      name: nextProduct.category
    });
    await recordAudit(next, {
      action: "product_updated",
      entityType: "product",
      entityId: nextProduct.id,
      description: `${actor.fullName} actualizo el producto ${nextProduct.name}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Producto actualizado.");
  };

  const deleteCatalogProduct = async (productId: string) => {
    assertPermission("canManageProducts", "Tu rol no puede eliminar productos.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const target = data.catalog.find((product) => product.id === productId);
    if (!target) {
      return;
    }

    const next = {
      ...data,
      catalog: data.catalog.filter((product) => product.id !== productId)
    };

    await persist(next);
    await recordAudit(next, {
      action: "product_deleted",
      entityType: "product",
      entityId: productId,
      description: `${actor.fullName} elimino el producto ${target.name}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", `Producto ${target.name} eliminado del catalogo.`);
  };

  const createUser: AppStateContextValue["createUser"] = async (user) => {
    assertPermission("canManageUsers", "Solo un administrador puede crear usuarios.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    if (
      data.users.some(
        (item) =>
          item.username.toLowerCase() === user.username.trim().toLowerCase() || item.email.toLowerCase() === user.email.trim().toLowerCase()
      )
    ) {
      throw new Error("Ya existe un usuario con ese correo o nombre de acceso.");
    }

    const nextUser: AppUser = {
      ...user,
      id: slugId(),
      fullName: normalizeText(user.fullName),
      username: normalizeText(user.username).toLowerCase(),
      email: user.email.trim().toLowerCase(),
      password: user.password,
      createdAt: new Date().toISOString()
    };

    const next = { ...data, users: [...data.users, nextUser] };
    await persist(next);
    await syncRecordSafely("app_users", {
      id: nextUser.id,
      username: nextUser.username,
      email: nextUser.email,
      password: nextUser.password,
      full_name: nextUser.fullName,
      role: nextUser.role,
      active: nextUser.active,
      created_at: nextUser.createdAt
    });
    await recordAudit(next, {
      action: "user_created",
      entityType: "user",
      entityId: nextUser.id,
      description: `${actor.fullName} creo el usuario ${nextUser.fullName}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Usuario creado.");
  };

  const updateUser: AppStateContextValue["updateUser"] = async (user) => {
    assertPermission("canManageUsers", "Solo un administrador puede editar usuarios.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    if (
      data.users.some(
        (item) =>
          item.id !== user.id &&
          (item.username.toLowerCase() === user.username.trim().toLowerCase() || item.email.toLowerCase() === user.email.trim().toLowerCase())
      )
    ) {
      throw new Error("Otro usuario ya utiliza ese correo o nombre de acceso.");
    }

    const nextUser = {
      ...user,
      fullName: normalizeText(user.fullName),
      username: normalizeText(user.username).toLowerCase(),
      email: user.email.trim().toLowerCase(),
      updatedAt: new Date().toISOString()
    };

    const next = {
      ...data,
      users: data.users.map((item) => (item.id === nextUser.id ? nextUser : item))
    };
    await persist(next);
    if (session?.id === nextUser.id) {
      setSession(nextUser);
      persistSessionUser(nextUser);
    }
    await syncRecordSafely("app_users", {
      id: nextUser.id,
      username: nextUser.username,
      email: nextUser.email,
      password: nextUser.password,
      full_name: nextUser.fullName,
      role: nextUser.role,
      active: nextUser.active,
      created_at: nextUser.createdAt,
      updated_at: nextUser.updatedAt
    });
    await recordAudit(next, {
      action: "user_updated",
      entityType: "user",
      entityId: nextUser.id,
      description: `${actor.fullName} actualizo el usuario ${nextUser.fullName}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Usuario actualizado.");
  };

  const deleteUser: AppStateContextValue["deleteUser"] = async (userId) => {
    assertPermission("canManageUsers", "Solo un administrador puede eliminar usuarios.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const target = data.users.find((user) => user.id === userId);
    if (!target) {
      return;
    }
    if (target.id === actor.id) {
      throw new Error("No puedes eliminar tu propia cuenta activa.");
    }

    const next = { ...data, users: data.users.filter((user) => user.id !== userId) };
    await persist(next);
    await recordAudit(next, {
      action: "user_deleted",
      entityType: "user",
      entityId: userId,
      description: `${actor.fullName} elimino el usuario ${target.fullName}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Usuario eliminado.");
  };

  const updateRolePermissions: AppStateContextValue["updateRolePermissions"] = async (role, permissions) => {
    assertPermission("canManageUsers", "Solo un administrador puede cambiar permisos por rol.");
    const actor = currentUser;
    if (!actor) {
      return;
    }

    const next = {
      ...data,
      rolePermissions: {
        ...data.rolePermissions,
        [role]: permissions
      }
    };
    await persist(next);
    await recordAudit(next, {
      action: "role_permissions_updated",
      entityType: "settings",
      entityId: role,
      description: `${actor.fullName} actualizo permisos del rol ${role}.`,
      userId: actor.id,
      userName: actor.fullName
    });
    addAlert("success", "Permisos por rol actualizados.");
  };

  const getDefaultRoute = () => (session ? getDefaultRouteForPermissions(sessionPermissions) : "/");

  const value = useMemo<AppStateContextValue>(
    () => ({
      ...data,
      authReady,
      loading,
      session,
      sessionPermissions,
      alerts,
      isCloudMode: hasSupabaseEnv,
      login,
      logout,
      addAlert,
      can,
      getDefaultRoute,
      createSale,
      voidSale,
      setPettyCashInitialAmount,
      addCashExpense,
      updateCashEntry,
      deleteCashEntry,
      addPurchase,
      addExpense,
      saveSettings,
      addCategory,
      addProductCategory,
      updateProductCategory,
      deleteProductCategory,
      addCatalogProduct,
      updateCatalogProduct,
      deleteCatalogProduct,
      createUser,
      updateUser,
      deleteUser,
      updateRolePermissions
    }),
    [data, authReady, loading, session, alerts]
  );

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    document.documentElement.style.setProperty("--primary", data.settings.primaryColor || "#2563eb");
    document.documentElement.dataset.theme = data.settings.darkMode ? "dark" : "light";
  }, [data.settings.primaryColor, data.settings.darkMode]);

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export const useAppState = () => {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState debe usarse dentro de AppStateProvider");
  }
  return ctx;
};

export const useDashboardMetrics = () => {
  const { sales, expenses, purchases, cashEntries } = useAppState();
  return computeDashboardMetrics({ sales, expenses, purchases, cashEntries });
};
