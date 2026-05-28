import type {
  AppData,
  AppUser,
  AuditLog,
  CashEntry,
  ExpenseCategory,
  ExpenseRecord,
  ProductCategory,
  ProductItem,
  PurchaseRecord,
  SaleRecord
} from "@/lib/types";
import { hasSupabaseEnv, supabase } from "@/lib/supabase";
import { defaultRolePermissions, getProductCategoryList, NO_STOCK_LIMIT, shouldUseUnlimitedStockByDefault } from "@/lib/utils";

const FALLBACK_KEY = "typica-cafe-pos-local-v3";

const defaultSettings = {
  businessName: "Typica Cafe",
  logoUrl: "",
  address: "Av. Principal 123 - Lima",
  whatsapp: "",
  ruc: "",
  ticketMessage: "Gracias por tu compra. Te esperamos pronto.",
  printerName: "",
  printerWidth: "80mm" as const,
  primaryColor: "#2563eb",
  currency: "PEN",
  bluetoothServiceUuid: "0000ffe0-0000-1000-8000-00805f9b34fb",
  bluetoothCharacteristicUuid: "0000ffe1-0000-1000-8000-00805f9b34fb",
  notePrefix: "NV",
  darkMode: false,
  autoPrint: true
};

const seedUsers: AppUser[] = [
  {
    id: "user-admin",
    username: "admin",
    email: "admin@typica.local",
    password: "admin123",
    fullName: "Administrador General",
    role: "admin",
    active: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "user-cajero",
    username: "cajero1",
    email: "cajero@typica.local",
    password: "caja123",
    fullName: "Caja Principal",
    role: "cashier",
    active: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "user-mozo",
    username: "mozo1",
    email: "mozo@typica.local",
    password: "mozo123",
    fullName: "Mozo Salon",
    role: "waiter",
    active: true,
    createdAt: new Date().toISOString()
  }
];

const demoCategories: ExpenseCategory[] = [
  { id: "cat-insumos", name: "Insumos" },
  { id: "cat-servicios", name: "Servicios" },
  { id: "cat-transporte", name: "Transporte" },
  { id: "cat-limpieza", name: "Limpieza" }
];

const demoProductCategories: ProductCategory[] = [
  { id: "prod-cat-cafe", name: "Cafe" },
  { id: "prod-cat-te", name: "Te" },
  { id: "prod-cat-panaderia", name: "Panaderia" },
  { id: "prod-cat-postres", name: "Postres" },
  { id: "prod-cat-otros", name: "Otros" }
];

const demoCatalog: ProductItem[] = [
  {
    id: "prod-1",
    name: "Cafe Americano",
    description: "Cafe filtrado clasico",
    price: 7.5,
    category: "Cafe",
    stock: NO_STOCK_LIMIT,
    active: true
  },
  {
    id: "prod-2",
    name: "Cappuccino",
    description: "Espresso con leche cremosa",
    price: 11,
    category: "Cafe",
    stock: NO_STOCK_LIMIT,
    active: true
  },
  {
    id: "prod-3",
    name: "Croissant",
    description: "Horneado del dia",
    price: 8.5,
    category: "Panaderia",
    stock: 18,
    active: true
  },
  {
    id: "prod-4",
    name: "Cheesecake",
    description: "Porcion individual",
    price: 14,
    category: "Postres",
    stock: 12,
    active: true
  }
];

const demoSales: SaleRecord[] = [];
const demoCash: CashEntry[] = [
  {
    id: "cash-initial",
    type: "initial",
    createdAt: new Date().toISOString(),
    amount: 300,
    description: "Apertura de caja chica",
    category: "Configuracion inicial",
    userId: "user-admin",
    userName: "Administrador General"
  }
];
const demoPurchases: PurchaseRecord[] = [];
const demoExpenses: ExpenseRecord[] = [];
const demoAuditLogs: AuditLog[] = [];

const normalizeUsers = (users?: AppUser[]) =>
  (users ?? seedUsers).map((user) => ({
    ...user,
    username: user.username || user.email.split("@")[0],
    email: user.email,
    password: user.password ?? "",
    createdAt: user.createdAt ?? new Date().toISOString(),
    active: user.active ?? true
  }));

const normalizeData = (raw?: Partial<AppData>): AppData => {
  const settings = {
    ...defaultSettings,
    ...(raw?.settings ?? {})
  };
  const normalizedCatalog =
      raw?.catalog?.map((item) => ({
        ...item,
        description: item.description ?? "",
        imageUrl: item.imageUrl ?? "",
        category: item.category ?? "Otros",
        stock: shouldUseUnlimitedStockByDefault(item.category, item.stock)
          ? NO_STOCK_LIMIT
          : Number.isFinite(item.stock)
            ? Number(item.stock)
            : NO_STOCK_LIMIT,
        active: item.active ?? true
      })) ?? demoCatalog;
  const baseProductCategories = raw?.productCategories ?? demoProductCategories;
  const normalizedProductCategories = getProductCategoryList(normalizedCatalog, baseProductCategories).map((name) => ({
    id:
      baseProductCategories.find((category) => category.name.toLowerCase() === name.toLowerCase())?.id ??
      `prod-cat-${name.toLowerCase().replace(/\s+/g, "-")}`,
    name
  }));

  return {
    users: normalizeUsers(raw?.users),
    rolePermissions: {
      ...defaultRolePermissions,
      ...(raw?.rolePermissions ?? {})
    },
    catalog: normalizedCatalog,
    productCategories: normalizedProductCategories,
    sales:
      raw?.sales?.map((sale) => ({
        ...sale,
        paymentBreakdown: {
          efectivo: sale.paymentBreakdown?.efectivo ?? 0,
          yape: sale.paymentBreakdown?.yape ?? 0,
          plin: sale.paymentBreakdown?.plin ?? 0,
          tarjeta: sale.paymentBreakdown?.tarjeta ?? 0
        }
      })) ?? demoSales,
    cashEntries:
      raw?.cashEntries?.map((entry) => ({
        ...entry,
        type: entry.type ?? "expense",
        description: entry.description ?? (entry as CashEntry & { reason?: string }).reason ?? "",
        category: entry.category ?? "General",
        userId: entry.userId ?? "user-admin",
        userName: entry.userName ?? (entry as CashEntry & { responsible?: string }).responsible ?? "Administrador General"
      })) ?? demoCash,
    purchases: raw?.purchases ?? demoPurchases,
    expenses: raw?.expenses ?? demoExpenses,
    expenseCategories: raw?.expenseCategories ?? demoCategories,
    settings,
    auditLogs: raw?.auditLogs ?? demoAuditLogs
  };
};

export const getFallbackData = (): AppData => {
  return normalizeData({
    users: seedUsers,
    rolePermissions: defaultRolePermissions,
    catalog: demoCatalog,
    productCategories: demoProductCategories,
    sales: demoSales,
    cashEntries: demoCash,
    purchases: demoPurchases,
    expenses: demoExpenses,
    expenseCategories: demoCategories,
    settings: defaultSettings,
    auditLogs: demoAuditLogs
  });
};

const readStoredFallbackData = (): AppData => {
  const seeded = getFallbackData();

  if (typeof window === "undefined") {
    return seeded;
  }

  const raw = localStorage.getItem(FALLBACK_KEY);
  if (raw) {
    try {
      return normalizeData(JSON.parse(raw) as Partial<AppData>);
    } catch {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(seeded));
      return seeded;
    }
  }

  localStorage.setItem(FALLBACK_KEY, JSON.stringify(seeded));
  return seeded;
};

export const saveFallbackData = (data: AppData) => {
  if (typeof window !== "undefined") {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
  }
};

export const loadAppData = async (): Promise<AppData> => {
  const fallbackData = readStoredFallbackData();

  if (!hasSupabaseEnv || !supabase) {
    return fallbackData;
  }

  try {
    const [users, catalog, sales, cashEntries, purchases, expenses, categories, productCategories, settings] = await Promise.all([
      supabase.from("app_users").select("*").order("full_name"),
      supabase.from("products").select("*").order("name"),
      supabase.from("sales").select("*").order("created_at", { ascending: false }),
      supabase.from("cash_entries").select("*").order("created_at", { ascending: false }),
      supabase.from("purchases").select("*").order("created_at", { ascending: false }),
      supabase.from("expenses").select("*").order("created_at", { ascending: false }),
      supabase.from("expense_categories").select("*").order("name"),
      supabase.from("product_categories").select("*").order("name"),
      supabase.from("business_settings").select("*").limit(1).maybeSingle()
    ]);

    if ([users, catalog, sales, cashEntries, purchases, expenses, categories, productCategories].some((query) => query.error)) {
      throw new Error("No se pudieron cargar los datos desde Supabase.");
    }

    return normalizeData({
      users: (users.data ?? []).map((item) => ({
        id: item.id,
        username: item.username ?? item.email?.split("@")[0] ?? "usuario",
        email: item.email,
        password: item.password ?? "",
        fullName: item.full_name,
        role: item.role,
        active: item.active,
        createdAt: item.created_at ?? new Date().toISOString(),
        updatedAt: item.updated_at ?? undefined
      })),
      rolePermissions: defaultRolePermissions,
      catalog: (catalog.data ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        sku: item.sku,
        description: item.description ?? "",
        imageUrl: item.image_url ?? "",
        price: item.price,
        category: item.category,
        stock: shouldUseUnlimitedStockByDefault(item.category, item.stock)
          ? NO_STOCK_LIMIT
          : Number.isFinite(item.stock)
            ? Number(item.stock)
            : NO_STOCK_LIMIT,
        active: item.active
      })),
      productCategories: (productCategories.data ?? []).length > 0
        ? (productCategories.data ?? []).map((item) => ({ id: item.id, name: item.name }))
        : fallbackData.productCategories,
      sales: (sales.data ?? []).map((item) => ({
        id: item.id,
        noteNumber: item.note_number,
        createdAt: item.created_at,
        userId: item.user_id,
        userName: item.user_name,
        paymentMethod: item.payment_method,
        lines: item.lines,
        subtotal: item.subtotal,
        discount: item.discount,
        total: item.total,
        status: item.status,
        voidReason: item.void_reason,
        paymentBreakdown: item.payment_breakdown
      })),
      cashEntries: (cashEntries.data ?? []).map((item) => ({
        id: item.id,
        type: item.type ?? "expense",
        createdAt: item.created_at,
        amount: item.amount,
        description: item.description ?? item.reason ?? "",
        category: item.category ?? "General",
        userId: item.user_id ?? "user-admin",
        userName: item.user_name ?? item.responsible ?? "Administrador General",
        receiptUrl: item.receipt_url ?? "",
        note: item.note ?? "",
        updatedAt: item.updated_at ?? undefined,
        updatedByUserId: item.updated_by_user_id ?? undefined,
        updatedByUserName: item.updated_by_user_name ?? undefined
      })),
      purchases: (purchases.data ?? []).map((item) => ({
        id: item.id,
        createdAt: item.created_at,
        product: item.product,
        supplier: item.supplier,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        total: item.total,
        receipt: item.receipt,
        notes: item.notes
      })),
      expenses: (expenses.data ?? []).map((item) => ({
        id: item.id,
        createdAt: item.created_at,
        categoryId: item.category_id,
        categoryName: item.category_name,
        description: item.description,
        amount: item.amount,
        cadence: item.cadence,
        paymentMethod: item.payment_method,
        responsible: item.responsible
      })),
      expenseCategories: (categories.data ?? []).map((item) => ({ id: item.id, name: item.name })),
      settings: settings.data
        ? {
            businessName: settings.data.business_name,
            logoUrl: settings.data.logo_url,
            address: settings.data.address,
            whatsapp: settings.data.whatsapp,
            ruc: settings.data.ruc,
            ticketMessage: settings.data.ticket_message,
            printerName: settings.data.printer_name,
            printerWidth: settings.data.printer_width,
            primaryColor: settings.data.primary_color,
            currency: settings.data.currency,
            bluetoothServiceUuid: settings.data.bluetooth_service_uuid,
            bluetoothCharacteristicUuid: settings.data.bluetooth_characteristic_uuid,
            notePrefix: settings.data.note_prefix ?? defaultSettings.notePrefix,
            darkMode: settings.data.dark_mode ?? defaultSettings.darkMode,
            autoPrint: settings.data.auto_print ?? defaultSettings.autoPrint
          }
        : fallbackData.settings,
      auditLogs: fallbackData.auditLogs
    });
  } catch {
    return fallbackData;
  }
};

export const saveRecord = async (table: string, payload: Record<string, unknown>) => {
  if (!hasSupabaseEnv || !supabase) {
    return;
  }

  const { error } = await supabase.from(table).upsert(payload);
  if (error) {
    throw new Error(error.message);
  }
};

export const deleteRecord = async (table: string, id: string) => {
  if (!hasSupabaseEnv || !supabase) {
    return;
  }

  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) {
    throw new Error(error.message);
  }
};
