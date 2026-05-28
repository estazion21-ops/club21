export type PaymentMethod = "Efectivo" | "Yape" | "Plin" | "Tarjeta" | "Pago mixto";

export type UserRole = "admin" | "cashier" | "waiter" | "kitchen";

export type PermissionKey =
  | "canAccessDashboard"
  | "canUsePos"
  | "canViewHistory"
  | "canManageProducts"
  | "canManagePettyCash"
  | "canConfigurePettyCash"
  | "canEditPettyCashEntries"
  | "canManageUsers"
  | "canManageSettings"
  | "canViewReports"
  | "canPrintTickets";

export interface RolePermissions {
  canAccessDashboard: boolean;
  canUsePos: boolean;
  canViewHistory: boolean;
  canManageProducts: boolean;
  canManagePettyCash: boolean;
  canConfigurePettyCash: boolean;
  canEditPettyCashEntries: boolean;
  canManageUsers: boolean;
  canManageSettings: boolean;
  canViewReports: boolean;
  canPrintTickets: boolean;
}

export interface AppUser {
  id: string;
  username: string;
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ProductItem {
  id: string;
  name: string;
  sku?: string;
  description?: string;
  imageUrl?: string;
  price: number;
  category?: string;
  stock: number;
  active: boolean;
}

export interface ProductCategory {
  id: string;
  name: string;
}

export interface SaleLine {
  id: string;
  productId?: string;
  productName: string;
  note?: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface SalePaymentBreakdown {
  efectivo: number;
  yape: number;
  plin: number;
  tarjeta: number;
}

export interface SaleRecord {
  id: string;
  noteNumber: string;
  createdAt: string;
  userId: string;
  userName: string;
  paymentMethod: PaymentMethod;
  lines: SaleLine[];
  subtotal: number;
  discount: number;
  total: number;
  status: "active" | "voided";
  voidReason?: string;
  paymentBreakdown: SalePaymentBreakdown;
}

export interface CashEntry {
  id: string;
  type: "initial" | "expense";
  createdAt: string;
  amount: number;
  description: string;
  category: string;
  userId: string;
  userName: string;
  receiptUrl?: string;
  note?: string;
  updatedAt?: string;
  updatedByUserId?: string;
  updatedByUserName?: string;
}

export interface PurchaseRecord {
  id: string;
  createdAt: string;
  product: string;
  supplier: string;
  quantity: number;
  unitPrice: number;
  total: number;
  receipt?: string;
  notes?: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
}

export interface ExpenseRecord {
  id: string;
  createdAt: string;
  categoryId: string;
  categoryName: string;
  description: string;
  amount: number;
  cadence: "diario" | "semanal" | "mensual";
  paymentMethod: PaymentMethod;
  responsible: string;
}

export interface AuditLog {
  id: string;
  createdAt: string;
  action: string;
  entityType: "sale" | "cash" | "product" | "user" | "settings" | "expense" | "purchase";
  entityId: string;
  description: string;
  userId: string;
  userName: string;
}

export interface BusinessSettings {
  businessName: string;
  logoUrl: string;
  address: string;
  whatsapp: string;
  ruc: string;
  ticketMessage: string;
  printerName: string;
  printerWidth: "58mm" | "80mm";
  primaryColor: string;
  currency: string;
  bluetoothServiceUuid: string;
  bluetoothCharacteristicUuid: string;
  notePrefix: string;
  darkMode: boolean;
  autoPrint: boolean;
}

export interface ReportFilters {
  range: "day" | "week" | "month" | "custom";
  startDate?: string;
  endDate?: string;
  paymentMethod?: PaymentMethod | "Todos";
  userId?: string | "Todos";
  categoryId?: string | "Todas";
}

export interface DashboardMetrics {
  salesToday: number;
  salesWeek: number;
  salesMonth: number;
  pettyCashSpentToday: number;
  pettyCashSpentWeek: number;
  pettyCashSpentMonth: number;
  cashTotal: number;
  yapeTotal: number;
  plinTotal: number;
  cardTotal: number;
  expensesTotal: number;
  purchasesTotal: number;
  estimatedProfit: number;
  pettyCashAvailable: number;
}

export interface AppData {
  users: AppUser[];
  rolePermissions: Record<UserRole, RolePermissions>;
  catalog: ProductItem[];
  productCategories: ProductCategory[];
  sales: SaleRecord[];
  cashEntries: CashEntry[];
  purchases: PurchaseRecord[];
  expenses: ExpenseRecord[];
  expenseCategories: ExpenseCategory[];
  settings: BusinessSettings;
  auditLogs: AuditLog[];
}
