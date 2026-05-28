import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek
} from "date-fns";
import type {
  CashEntry,
  DashboardMetrics,
  PermissionKey,
  ProductCategory,
  ProductItem,
  ReportFilters,
  RolePermissions,
  SaleLine,
  SaleRecord,
  UserRole
} from "@/lib/types";

export const NO_STOCK_LIMIT = -1;
const DEFAULT_NO_STOCK_CATEGORIES = new Set(["cafe", "te", "bebidas", "bebida", "infusiones"]);

export const currency = (value: number, currencyCode = "PEN") =>
  new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2
  }).format(value);

export const shortDate = (value: string) => format(parseISO(value), "dd/MM/yyyy");
export const shortDateTime = (value: string) => format(parseISO(value), "dd/MM/yyyy HH:mm");
export const inputDate = (value: string) => format(parseISO(value), "yyyy-MM-dd");

export const slugId = () => Math.random().toString(36).slice(2, 10);

export const normalizeText = (value: string) => value.trim().replace(/\s+/g, " ");

export const shouldUseUnlimitedStockByDefault = (category: string | null | undefined, stock: number | null | undefined) => {
  const normalizedCategory = normalizeText(category ?? "").toLowerCase();
  return Number.isFinite(stock) && Number(stock) <= 0 && DEFAULT_NO_STOCK_CATEGORIES.has(normalizedCategory);
};

export const roleLabels: Record<UserRole, string> = {
  admin: "Administrador",
  cashier: "Cajero",
  waiter: "Mozo",
  kitchen: "Cocina"
};

export const hasStockTracking = (stock: number | null | undefined) => Number.isFinite(stock) && Number(stock) >= 0;

export const isLowStock = (stock: number | null | undefined) => hasStockTracking(stock) && Number(stock) <= 5;

export const isOutOfStock = (stock: number | null | undefined) => hasStockTracking(stock) && Number(stock) <= 0;

export const getStockLabel = (stock: number | null | undefined) => (hasStockTracking(stock) ? `Stock ${stock}` : "Sin control de stock");

export const defaultRolePermissions: Record<UserRole, RolePermissions> = {
  admin: {
    canAccessDashboard: true,
    canUsePos: true,
    canViewHistory: true,
    canManageProducts: true,
    canManagePettyCash: true,
    canConfigurePettyCash: true,
    canEditPettyCashEntries: true,
    canManageUsers: true,
    canManageSettings: true,
    canViewReports: true,
    canPrintTickets: true
  },
  cashier: {
    canAccessDashboard: false,
    canUsePos: true,
    canViewHistory: true,
    canManageProducts: false,
    canManagePettyCash: true,
    canConfigurePettyCash: false,
    canEditPettyCashEntries: false,
    canManageUsers: false,
    canManageSettings: false,
    canViewReports: false,
    canPrintTickets: true
  },
  waiter: {
    canAccessDashboard: false,
    canUsePos: true,
    canViewHistory: true,
    canManageProducts: false,
    canManagePettyCash: false,
    canConfigurePettyCash: false,
    canEditPettyCashEntries: false,
    canManageUsers: false,
    canManageSettings: false,
    canViewReports: false,
    canPrintTickets: true
  },
  kitchen: {
    canAccessDashboard: false,
    canUsePos: true,
    canViewHistory: true,
    canManageProducts: false,
    canManagePettyCash: false,
    canConfigurePettyCash: false,
    canEditPettyCashEntries: false,
    canManageUsers: false,
    canManageSettings: false,
    canViewReports: false,
    canPrintTickets: false
  }
};

export const getDefaultRouteForPermissions = (permissions: RolePermissions) => {
  if (permissions.canAccessDashboard) {
    return "/dashboard";
  }
  if (permissions.canUsePos) {
    return "/pos";
  }
  if (permissions.canViewHistory) {
    return "/history";
  }
  return "/settings";
};

export const canUsePermission = (permissions: RolePermissions, permission: PermissionKey) => permissions[permission];

export const createNoteNumber = (sales: SaleRecord[], prefix = "NV") => {
  const maxValue = sales.reduce((currentMax, sale) => {
    const parts = sale.noteNumber.split("-");
    const numeric = Number(parts[parts.length - 1]);
    return Number.isFinite(numeric) ? Math.max(currentMax, numeric) : currentMax;
  }, 0);

  return `${prefix}-${String(maxValue + 1).padStart(6, "0")}`;
};

export const ensureSaleLine = (line: SaleLine): SaleLine => {
  const quantity = Math.max(1, Number(line.quantity) || 1);
  const unitPrice = Math.max(0, Number(line.unitPrice) || 0);
  return {
    ...line,
    productName: normalizeText(line.productName),
    note: normalizeText(line.note ?? ""),
    quantity,
    unitPrice,
    subtotal: Number((quantity * unitPrice).toFixed(2))
  };
};

export const getRangeInterval = (filters: ReportFilters) => {
  const now = new Date();

  if (filters.range === "custom" && filters.startDate && filters.endDate) {
    return {
      start: startOfDay(parseISO(filters.startDate)),
      end: endOfDay(parseISO(filters.endDate))
    };
  }

  if (filters.range === "week") {
    return {
      start: startOfWeek(now, { weekStartsOn: 1 }),
      end: endOfWeek(now, { weekStartsOn: 1 })
    };
  }

  if (filters.range === "month") {
    return {
      start: startOfMonth(now),
      end: endOfMonth(now)
    };
  }

  return {
    start: startOfDay(now),
    end: endOfDay(now)
  };
};

export const saleMatchesFilters = (sale: SaleRecord, filters: ReportFilters) => {
  const interval = getRangeInterval(filters);
  const createdAt = parseISO(sale.createdAt);
  const matchesRange = isWithinInterval(createdAt, interval);
  const matchesPayment = !filters.paymentMethod || filters.paymentMethod === "Todos" || filters.paymentMethod === sale.paymentMethod;
  const matchesUser = !filters.userId || filters.userId === "Todos" || filters.userId === sale.userId;
  return matchesRange && matchesPayment && matchesUser;
};

export const calculatePettyCash = (cashEntries: CashEntry[]) => {
  const initialEntries = cashEntries.filter((entry) => entry.type === "initial");
  const latestInitial = initialEntries.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const initialAmount = latestInitial?.amount ?? 0;
  const totalSpent = cashEntries
    .filter((entry) => entry.type === "expense")
    .reduce((sum, entry) => sum + entry.amount, 0);

  return {
    initialAmount,
    totalSpent,
    availableAmount: Number((initialAmount - totalSpent).toFixed(2)),
    latestInitial
  };
};

export const calculatePettyCashSpentForInterval = (cashEntries: CashEntry[], interval: { start: Date; end: Date }) =>
  cashEntries
    .filter((entry) => entry.type === "expense" && isWithinInterval(parseISO(entry.createdAt), interval))
    .reduce((sum, entry) => sum + entry.amount, 0);

export const computeDashboardMetrics = ({
  sales,
  expenses,
  purchases,
  cashEntries
}: {
  sales: SaleRecord[];
  expenses: { amount: number; createdAt: string }[];
  purchases: { total: number; createdAt: string }[];
  cashEntries: CashEntry[];
}): DashboardMetrics => {
  const now = new Date();
  const day = { start: startOfDay(now), end: endOfDay(now) };
  const week = { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
  const month = { start: startOfMonth(now), end: endOfMonth(now) };

  const activeSales = sales.filter((sale) => sale.status === "active");
  const totalFor = (interval: { start: Date; end: Date }) =>
    activeSales
      .filter((sale) => isWithinInterval(parseISO(sale.createdAt), interval))
      .reduce((sum, sale) => sum + sale.total, 0);

  const expensesTotal = expenses.reduce((sum, item) => sum + item.amount, 0);
  const purchasesTotal = purchases.reduce((sum, item) => sum + item.total, 0);
  const pettyCash = calculatePettyCash(cashEntries);
  const pettyCashSpentToday = calculatePettyCashSpentForInterval(cashEntries, day);
  const pettyCashSpentWeek = calculatePettyCashSpentForInterval(cashEntries, week);
  const pettyCashSpentMonth = calculatePettyCashSpentForInterval(cashEntries, month);

  return {
    salesToday: totalFor(day),
    salesWeek: totalFor(week),
    salesMonth: totalFor(month),
    pettyCashSpentToday,
    pettyCashSpentWeek,
    pettyCashSpentMonth,
    cashTotal: activeSales.reduce((sum, sale) => sum + sale.paymentBreakdown.efectivo, 0),
    yapeTotal: activeSales.reduce((sum, sale) => sum + sale.paymentBreakdown.yape, 0),
    plinTotal: activeSales.reduce((sum, sale) => sum + (sale.paymentBreakdown.plin ?? 0), 0),
    cardTotal: activeSales.reduce((sum, sale) => sum + sale.paymentBreakdown.tarjeta, 0),
    expensesTotal,
    purchasesTotal,
    estimatedProfit: activeSales.reduce((sum, sale) => sum + sale.total, 0) - expensesTotal - purchasesTotal,
    pettyCashAvailable: pettyCash.availableAmount
  };
};

export const getTopProducts = (sales: SaleRecord[]) => {
  const map = new Map<string, { quantity: number; total: number }>();

  sales
    .filter((sale) => sale.status === "active")
    .flatMap((sale) => sale.lines)
    .forEach((line) => {
      const current = map.get(line.productName) ?? { quantity: 0, total: 0 };
      map.set(line.productName, {
        quantity: current.quantity + line.quantity,
        total: Number((current.total + line.subtotal).toFixed(2))
      });
    });

  return [...map.entries()]
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);
};

export const groupSalesByDay = (sales: SaleRecord[]) => {
  const activeSales = sales.filter((sale) => sale.status === "active");
  const recentDays: { date: string; total: number; notes: number }[] = [];

  activeSales
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .forEach((sale) => {
      const existing = recentDays.find((item) => isSameDay(parseISO(item.date), parseISO(sale.createdAt)));
      if (existing) {
        existing.total = Number((existing.total + sale.total).toFixed(2));
        existing.notes += 1;
        return;
      }
      recentDays.push({
        date: sale.createdAt,
        total: sale.total,
        notes: 1
      });
    });

  return recentDays.slice(-7);
};

export const getCategoryList = (catalog: ProductItem[]) => {
  return [...new Set(catalog.map((item) => item.category || "Otros"))];
};

export const getProductCategoryList = (catalog: ProductItem[], productCategories: ProductCategory[] = []) => {
  const merged = new Set<string>(["Otros"]);

  productCategories.forEach((category) => {
    const normalized = normalizeText(category.name || "");
    if (normalized) {
      merged.add(normalized);
    }
  });

  catalog.forEach((item) => {
    const normalized = normalizeText(item.category || "Otros");
    if (normalized) {
      merged.add(normalized);
    }
  });

  return [...merged].sort((a, b) => a.localeCompare(b));
};
