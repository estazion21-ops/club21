import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";

export const exportRowsToExcel = (rows: Record<string, unknown>[], filename: string) => {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(workbook, worksheet, "Reporte");
  XLSX.writeFile(workbook, `${filename}.xlsx`);
};

export const exportRowsToPdf = (title: string, rows: Record<string, unknown>[], filename: string) => {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text(title, 14, 18);
  doc.setFontSize(10);

  let y = 30;
  rows.forEach((row) => {
    Object.entries(row).forEach(([key, value]) => {
      doc.text(`${key}: ${String(value)}`, 14, y);
      y += 6;
      if (y > 280) {
        doc.addPage();
        y = 18;
      }
    });
    y += 4;
  });

  doc.save(`${filename}.pdf`);
};
