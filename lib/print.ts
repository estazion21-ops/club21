import type { BusinessSettings, SaleRecord } from "@/lib/types";
import { currency, shortDateTime } from "@/lib/utils";

const DEFAULT_SERVICE_UUIDS = [
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2"
];

const DEFAULT_CHARACTERISTIC_UUIDS = [
  "0000ffe1-0000-1000-8000-00805f9b34fb",
  "0000ff02-0000-1000-8000-00805f9b34fb",
  "bef8d6c9-9c21-4c9e-b632-bd58c1009f9f"
];

type PrinterCharacteristic = {
  writeValue: (value: BufferSource) => Promise<void>;
};

type PrinterService = {
  getCharacteristic: (characteristicUuid: string) => Promise<PrinterCharacteristic>;
};

type PrinterServer = {
  connected?: boolean;
  connect?: () => Promise<PrinterServer>;
  getPrimaryService: (serviceUuid: string) => Promise<PrinterService>;
  disconnect?: () => void;
};

type PrinterDevice = {
  name?: string;
  gatt?: PrinterServer;
};

type BluetoothRuntime = {
  requestDevice: (options: { acceptAllDevices: boolean; optionalServices: string[] }) => Promise<PrinterDevice>;
  getDevices?: () => Promise<PrinterDevice[]>;
};

let connectedDevice: PrinterDevice | null = null;
let connectedCharacteristic: PrinterCharacteristic | null = null;

const unique = (values: string[]) => [...new Set(values.filter(Boolean))];

const getServiceCandidates = (settings: BusinessSettings) => unique([settings.bluetoothServiceUuid, ...DEFAULT_SERVICE_UUIDS]);
const getCharacteristicCandidates = (settings: BusinessSettings) =>
  unique([settings.bluetoothCharacteristicUuid, ...DEFAULT_CHARACTERISTIC_UUIDS]);
const lineWidthFor = (settings: BusinessSettings) => (settings.printerWidth === "58mm" ? 32 : 42);

const center = (value: string, width: number) => {
  if (value.length >= width) {
    return value;
  }
  const left = Math.floor((width - value.length) / 2);
  return `${" ".repeat(left)}${value}`;
};

const pairColumns = (left: string, right: string, width: number) => {
  if (left.length + right.length >= width) {
    return `${left}\n${" ".repeat(Math.max(width - right.length, 0))}${right}`;
  }
  return `${left}${" ".repeat(width - left.length - right.length)}${right}`;
};

const chunkText = (value: string, size = 180) => {
  const chunks: string[] = [];
  for (let index = 0; index < value.length; index += size) {
    chunks.push(value.slice(index, index + size));
  }
  return chunks;
};

const buildTicketText = (sale: SaleRecord, settings: BusinessSettings) => {
  const width = lineWidthFor(settings);
  const divider = "-".repeat(width);
  const lines = [
    center(settings.businessName.toUpperCase(), width),
    settings.address ? center(settings.address, width) : "",
    settings.ruc ? center(`RUC ${settings.ruc}`, width) : "",
    divider,
    pairColumns(`Nota ${sale.noteNumber}`, shortDateTime(sale.createdAt), width),
    pairColumns(`Pago ${sale.paymentMethod}`, sale.userName.slice(0, Math.max(width - 8, 0)), width),
    divider,
    ...sale.lines.flatMap((line) => [
      line.productName.slice(0, width),
      line.note ? line.note.slice(0, width) : "",
      pairColumns(`${line.quantity} x ${currency(line.unitPrice, settings.currency)}`, currency(line.subtotal, settings.currency), width)
    ]),
    divider,
    pairColumns("Subtotal", currency(sale.subtotal, settings.currency), width),
    pairColumns("Descuento", currency(sale.discount, settings.currency), width),
    pairColumns("TOTAL", currency(sale.total, settings.currency), width),
    divider,
    settings.ticketMessage ? center(settings.ticketMessage, width) : "",
    "\n\n\n"
  ];

  return `${lines.filter(Boolean).join("\n")}`;
};

const buildTicketHtml = (sale: SaleRecord, settings: BusinessSettings) => `
  <html>
    <head>
      <title>${sale.noteNumber}</title>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <style>
        body { font-family: "Courier New", monospace; width: ${settings.printerWidth === "58mm" ? "220px" : "300px"}; margin: 0 auto; padding: 10px; color: #0f172a; }
        h1, p { margin: 0 0 6px; text-align: center; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        td { font-size: 12px; padding: 3px 0; vertical-align: top; }
        .line { border-top: 1px dashed #0f172a; margin: 8px 0; }
        .right { text-align: right; }
        .note { color: #475569; font-size: 11px; }
      </style>
    </head>
    <body>
      <h1>${settings.businessName}</h1>
      ${settings.ruc ? `<p>RUC ${settings.ruc}</p>` : ""}
      ${settings.address ? `<p>${settings.address}</p>` : ""}
      <div class="line"></div>
      <p>${sale.noteNumber}</p>
      <p>${shortDateTime(sale.createdAt)}</p>
      <p>${sale.paymentMethod} · ${sale.userName}</p>
      <div class="line"></div>
      <table>
        ${sale.lines
          .map(
            (line) => `
              <tr>
                <td>
                  ${line.productName}
                  ${line.note ? `<div class="note">${line.note}</div>` : ""}
                  <br />${line.quantity} x ${currency(line.unitPrice, settings.currency)}
                </td>
                <td class="right">${currency(line.subtotal, settings.currency)}</td>
              </tr>
            `
          )
          .join("")}
      </table>
      <div class="line"></div>
      <p>Subtotal: ${currency(sale.subtotal, settings.currency)}</p>
      <p>Descuento: ${currency(sale.discount, settings.currency)}</p>
      <p><strong>Total: ${currency(sale.total, settings.currency)}</strong></p>
      ${settings.ticketMessage ? `<div class="line"></div><p>${settings.ticketMessage}</p>` : ""}
    </body>
  </html>
`;

const buildDailySummary = (sales: SaleRecord[]) => {
  const activeSales = sales.filter((sale) => sale.status === "active");
  const totalsByProduct = new Map<string, { quantity: number; total: number }>();

  activeSales.flatMap((sale) => sale.lines).forEach((line) => {
    const current = totalsByProduct.get(line.productName) ?? { quantity: 0, total: 0 };
    totalsByProduct.set(line.productName, {
      quantity: current.quantity + line.quantity,
      total: Number((current.total + line.subtotal).toFixed(2))
    });
  });

  return {
    activeSales,
    productSummary: [...totalsByProduct.entries()]
      .map(([name, value]) => ({ name, ...value }))
      .sort((a, b) => b.quantity - a.quantity),
    totalSales: activeSales.reduce((sum, sale) => sum + sale.total, 0)
  };
};

const buildDailySalesSummaryText = (sales: SaleRecord[], settings: BusinessSettings, label: string) => {
  const { activeSales, productSummary, totalSales } = buildDailySummary(sales);
  const width = lineWidthFor(settings);
  const divider = "-".repeat(width);

  const lines = [
    center(settings.businessName.toUpperCase(), width),
    center("RESUMEN DE VENTAS", width),
    center(label, width),
    divider,
    pairColumns("Pedidos", String(activeSales.length), width),
    pairColumns("Total", currency(totalSales, settings.currency), width),
    divider,
    "PRODUCTOS",
    ...productSummary.flatMap((item) => [item.name.slice(0, width), pairColumns(`${item.quantity} uds`, currency(item.total, settings.currency), width)]),
    divider,
    "DETALLE DE VENTAS",
    ...activeSales.flatMap((sale) => [
      pairColumns(sale.noteNumber, shortDateTime(sale.createdAt).slice(-5), width),
      pairColumns(`${sale.userName.slice(0, 16)} · ${sale.paymentMethod}`, currency(sale.total, settings.currency), width)
    ]),
    "\n\n\n"
  ];

  return `${lines.filter(Boolean).join("\n")}`;
};

const buildDailySalesSummaryHtml = (sales: SaleRecord[], settings: BusinessSettings, label: string) => {
  const { activeSales, productSummary, totalSales } = buildDailySummary(sales);

  return `
    <html>
      <head>
        <title>Resumen de ventas</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          body { font-family: "Courier New", monospace; width: ${settings.printerWidth === "58mm" ? "220px" : "300px"}; margin: 0 auto; padding: 10px; color: #0f172a; }
          h1, h2, p { margin: 0 0 6px; text-align: center; }
          table { width: 100%; border-collapse: collapse; margin: 10px 0; }
          td, th { font-size: 12px; padding: 3px 0; vertical-align: top; text-align: left; }
          .line { border-top: 1px dashed #0f172a; margin: 8px 0; }
          .right { text-align: right; }
        </style>
      </head>
      <body>
        <h1>${settings.businessName}</h1>
        <h2>Resumen de ventas</h2>
        <p>${label}</p>
        <div class="line"></div>
        <p>Pedidos: ${activeSales.length}</p>
        <p>Total: ${currency(totalSales, settings.currency)}</p>
        <div class="line"></div>
        <table>
          <thead>
            <tr><th>Producto</th><th class="right">Total</th></tr>
          </thead>
          <tbody>
            ${productSummary
              .map(
                (item) => `
                  <tr>
                    <td>${item.name}<br />${item.quantity} uds</td>
                    <td class="right">${currency(item.total, settings.currency)}</td>
                  </tr>
                `
              )
              .join("")}
          </tbody>
        </table>
        <div class="line"></div>
        <table>
          <thead>
            <tr><th>Pedido</th><th class="right">Total</th></tr>
          </thead>
          <tbody>
            ${activeSales
              .map(
                (sale) => `
                  <tr>
                    <td>${sale.noteNumber}<br />${sale.userName} · ${sale.paymentMethod}<br />${shortDateTime(sale.createdAt)}</td>
                    <td class="right">${currency(sale.total, settings.currency)}</td>
                  </tr>
                `
              )
              .join("")}
          </tbody>
        </table>
      </body>
    </html>
  `;
};

const getBluetoothRuntime = () => (navigator as Navigator & { bluetooth: unknown }).bluetooth as BluetoothRuntime;

const findWritableCharacteristic = async (server: PrinterServer, settings: BusinessSettings) => {
  const services = getServiceCandidates(settings);
  const characteristics = getCharacteristicCandidates(settings);

  for (const serviceUuid of services) {
    try {
      const service = await server.getPrimaryService(serviceUuid);
      for (const characteristicUuid of characteristics) {
        try {
          return await service.getCharacteristic(characteristicUuid);
        } catch {
          continue;
        }
      }
    } catch {
      continue;
    }
  }

  throw new Error("No se encontro una caracteristica de impresion compatible.");
};

const ensureBluetoothSupport = () => {
  if (typeof navigator === "undefined" || !("bluetooth" in navigator)) {
    throw new Error("Este navegador no soporta Web Bluetooth. Usa Chrome en Android o una app instalada.");
  }
};

const restoreKnownPrinter = async (settings: BusinessSettings) => {
  ensureBluetoothSupport();
  const bluetooth = getBluetoothRuntime();
  if (!bluetooth.getDevices) {
    return null;
  }

  const devices = await bluetooth.getDevices();
  for (const device of devices) {
    if (!device.gatt || !device.gatt.connect) {
      continue;
    }
    try {
      const server = device.gatt.connected ? device.gatt : await device.gatt.connect();
      const characteristic = await findWritableCharacteristic(server, settings);
      connectedDevice = device;
      connectedCharacteristic = characteristic;
      return device;
    } catch {
      continue;
    }
  }

  return null;
};

export const isBluetoothPrintingAvailable = () => typeof navigator !== "undefined" && "bluetooth" in navigator;
export const getConnectedPrinterName = () => connectedDevice?.name ?? "";

export const connectThermalPrinter = async (settings: BusinessSettings) => {
  ensureBluetoothSupport();

  if (connectedDevice?.gatt?.connected && connectedCharacteristic) {
    return connectedDevice.name || "Impresora vinculada";
  }

  const restored = await restoreKnownPrinter(settings);
  if (restored && connectedCharacteristic) {
    return restored.name || "Impresora vinculada";
  }

  const bluetooth = getBluetoothRuntime();
  const device = await bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: getServiceCandidates(settings)
  });

  if (!device.gatt || !device.gatt.connect) {
    throw new Error("No se pudo abrir el canal GATT de la impresora.");
  }

  const server = await device.gatt.connect();
  const characteristic = await findWritableCharacteristic(server, settings);
  connectedDevice = device;
  connectedCharacteristic = characteristic;
  return device.name || "Impresora vinculada";
};

export const disconnectThermalPrinter = () => {
  if (connectedDevice?.gatt?.connected && connectedDevice.gatt.disconnect) {
    connectedDevice.gatt.disconnect();
  }
  connectedDevice = null;
  connectedCharacteristic = null;
};

const printRawBluetoothText = async (text: string, settings: BusinessSettings) => {
  if (!connectedCharacteristic) {
    await restoreKnownPrinter(settings);
  }
  if (!connectedCharacteristic) {
    throw new Error("No hay una impresora Bluetooth conectada.");
  }

  const encoder = new TextEncoder();
  const payload = `\x1B\x40${text}`;
  const chunks = chunkText(payload);
  for (const chunk of chunks) {
    await connectedCharacteristic.writeValue(encoder.encode(chunk));
  }
};

const openPrintWindow = (title: string, html: string) => {
  if (typeof window === "undefined") {
    return;
  }
  const popup = window.open("", "_blank", "width=380,height=700");
  if (!popup) {
    throw new Error("No se pudo abrir la vista de impresion.");
  }
  popup.document.write(html.replace("<title>Resumen de ventas</title>", `<title>${title}</title>`));
  popup.document.close();
  popup.focus();
  popup.print();
};

export const printSaleTicket = async (sale: SaleRecord, settings: BusinessSettings, options?: { preferBluetooth?: boolean }) => {
  const preferBluetooth = options?.preferBluetooth ?? true;
  if (preferBluetooth && isBluetoothPrintingAvailable()) {
    try {
      await printRawBluetoothText(buildTicketText(sale, settings), settings);
      return "bluetooth";
    } catch {
      // falls through
    }
  }
  openPrintWindow(sale.noteNumber, buildTicketHtml(sale, settings));
  return "window";
};

export const printDailySalesSummary = async (
  sales: SaleRecord[],
  settings: BusinessSettings,
  options?: { preferBluetooth?: boolean; label?: string }
) => {
  const label = options?.label ?? new Date().toLocaleDateString("es-PE");
  const preferBluetooth = options?.preferBluetooth ?? true;

  if (preferBluetooth && isBluetoothPrintingAvailable()) {
    try {
      await printRawBluetoothText(buildDailySalesSummaryText(sales, settings, label), settings);
      return "bluetooth";
    } catch {
      // falls through
    }
  }

  openPrintWindow("Resumen de ventas del dia", buildDailySalesSummaryHtml(sales, settings, label));
  return "window";
};
