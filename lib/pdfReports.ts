import { jsPDF } from 'jspdf';
import { Company, Product, Sale, Store } from './types';
import { formatCurrency, formatDate, formatNumber } from './utils';

function pdfCurrency(amount: number | undefined | null): string {
  return formatCurrency(amount).replace(/[\u00A0\u202F]/g, ' ');
}

function pdfNumber(val: number | undefined | null): string {
  return formatNumber(val).replace(/[\u00A0\u202F]/g, ' ');
}

function pdfText(text: string | undefined | null): string {
  return (text || '').replace(/[\u00A0\u202F]/g, ' ');
}

function truncateText(doc: jsPDF, text: string, maxWidth: number): string {
  const clean = pdfText(text);
  if (doc.getTextWidth(clean) <= maxWidth) return clean;
  let cut = clean;
  while (cut.length > 3 && doc.getTextWidth(cut + '...') > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return cut + '...';
}

export interface SalesPdfOptions {
  company: Company;
  sales: Sale[];
  storeName: string;
  title: string;
  periodLabel: string;
  preparedBy?: string;
  customNote?: string;
  orientation?: 'portrait' | 'landscape';
  includeCustomerColumn?: boolean;
  includeSellerColumn?: boolean;
  includePaymentBreakdown?: boolean;
  includeProductSummary?: boolean;
}

export interface StockPdfOptions {
  company: Company;
  products: Product[];
  stores: Store[];
  selectedStoreId: string; // 'ALL' or store.id
  storeName: string;
  title: string;
  reportDateLabel: string;
  preparedBy?: string;
  customNote?: string;
  orientation?: 'portrait' | 'landscape';
  onlyInStock?: boolean;
  includePurchasePrice?: boolean;
  includePotentialProfit?: boolean;
}

function drawDocumentHeader(
  doc: jsPDF,
  company: Company,
  title: string,
  subtitleLine1: string,
  subtitleLine2: string,
  preparedBy?: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Top dark header band
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(pdfText(company.name || 'Vertu De Gloire Market'), margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225); // slate-300
  const metaParts = [company.address, company.phone, company.ifu ? `IFU: ${company.ifu}` : '']
    .filter(Boolean)
    .join('  •  ');
  doc.text(pdfText(metaParts), margin, 19);

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Généré le ${pdfText(new Date().toLocaleString('fr-FR'))}`,
    pageWidth - margin,
    12,
    { align: 'right' }
  );
  if (preparedBy) {
    doc.text(`Par : ${pdfText(preparedBy)}`, pageWidth - margin, 19, { align: 'right' });
  }

  // Report title block
  let y = 37;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(pdfText(title), margin, y);

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(pdfText(subtitleLine1), margin, y);

  if (subtitleLine2) {
    y += 5;
    doc.text(pdfText(subtitleLine2), margin, y);
  }

  return y + 6;
}

function drawKpiRow(
  doc: jsPDF,
  y: number,
  kpis: Array<{ label: string; value: string; accent?: [number, number, number] }>
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const gap = 4;
  const boxWidth = (pageWidth - margin * 2 - gap * (kpis.length - 1)) / kpis.length;
  const boxHeight = 18;

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (boxWidth + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, boxWidth, boxHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfText(kpi.label.toUpperCase()), x + 3, y + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    const [r, g, b] = kpi.accent || [15, 23, 42];
    doc.setTextColor(r, g, b);
    doc.text(truncateText(doc, kpi.value, boxWidth - 6), x + 3, y + 13.5);
  });

  return y + boxHeight + 7;
}

function addPageFooters(doc: jsPDF, customNote?: string) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    if (customNote) {
      doc.text(truncateText(doc, customNote, pageWidth - margin * 2 - 30), margin, pageHeight - 8);
    }
    doc.text(`Page ${i} / ${pageCount}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
  }
}

export function generateSalesReportPdf(options: SalesPdfOptions): void {
  const {
    company,
    sales,
    storeName,
    title,
    periodLabel,
    preparedBy,
    customNote,
    orientation = 'portrait',
    includeCustomerColumn = true,
    includeSellerColumn = true,
    includePaymentBreakdown = true,
    includeProductSummary = true,
  } = options;

  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  let y = drawDocumentHeader(
    doc,
    company,
    title || 'Rapport des Ventes',
    `Boutique : ${storeName}`,
    `Période : ${periodLabel}`,
    preparedBy
  );

  const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total_amount || 0), 0);
  const totalItems =
    Math.round(
      sales.reduce((sum, s) => sum + s.items.reduce((a, i) => a + Number(i.quantity || 0), 0), 0) *
        100
    ) / 100;
  const avgBasket = sales.length > 0 ? Math.round(totalRevenue / sales.length) : 0;

  y = drawKpiRow(doc, y, [
    { label: 'Chiffre d’Affaires', value: pdfCurrency(totalRevenue), accent: [5, 150, 105] },
    { label: 'Nombre de Ventes', value: String(sales.length) },
    { label: 'Articles / Kg Vendus', value: pdfNumber(totalItems), accent: [37, 99, 235] },
    { label: 'Panier Moyen', value: pdfCurrency(avgBasket) },
  ]);

  // Payment breakdown section
  if (includePaymentBreakdown && sales.length > 0) {
    const byMethod: Record<string, { count: number; total: number }> = {};
    sales.forEach((s) => {
      const m = s.payment_method || 'CASH';
      if (!byMethod[m]) byMethod[m] = { count: 0, total: 0 };
      byMethod[m].count += 1;
      byMethod[m].total += Number(s.total_amount || 0);
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Répartition par mode de paiement', margin, y);
    y += 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const summaryText = Object.entries(byMethod)
      .map(([method, info]) => `${method}: ${info.count} (${pdfCurrency(info.total)})`)
      .join('   |   ');
    const lines = doc.splitTextToSize(pdfText(summaryText), contentWidth);
    doc.text(lines, margin, y + 2);
    y += lines.length * 4.5 + 4;
  }

  // Group sales by store
  const storeGroupsMap: Record<
    string,
    { storeName: string; sales: Sale[]; totalRevenue: number; totalItems: number }
  > = {};
  sales.forEach((s) => {
    const key = s.store_id || s.store_name || 'default';
    if (!storeGroupsMap[key]) {
      storeGroupsMap[key] = {
        storeName: s.store_name || 'Boutique',
        sales: [],
        totalRevenue: 0,
        totalItems: 0,
      };
    }
    storeGroupsMap[key].sales.push(s);
    storeGroupsMap[key].totalRevenue += Number(s.total_amount || 0);
    storeGroupsMap[key].totalItems += s.items.reduce((a, i) => a + Number(i.quantity || 0), 0);
  });
  const storeGroups = Object.values(storeGroupsMap);
  const showStoreGrouping = storeGroups.length > 1 || storeName.startsWith('Toutes');

  // Per-store summary table when multiple stores or ALL selected
  if (showStoreGrouping && storeGroups.length > 0) {
    if (y > pageHeight - 40) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Résumé des Ventes par Boutique', margin, y);
    y += 4;

    const sCols = [
      { header: 'Boutique', width: contentWidth * 0.48 },
      { header: 'Ventes', width: contentWidth * 0.14, align: 'right' as const },
      { header: 'Articles / Kg', width: contentWidth * 0.16, align: 'right' as const },
      { header: 'Chiffre d’Affaires', width: contentWidth * 0.22, align: 'right' as const },
    ];

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    let sx = margin + 2;
    sCols.forEach((c) => {
      if (c.align === 'right') {
        doc.text(c.header, sx + c.width - 4, y + 4.8, { align: 'right' });
      } else {
        doc.text(c.header, sx, y + 4.8);
      }
      sx += c.width;
    });
    y += 7.5;

    storeGroups.forEach((grp, idx) => {
      if (y > pageHeight - 24) {
        doc.addPage();
        y = 16;
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y - 0.5, contentWidth, 6.5, 'F');
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);

      let gx = margin + 2;
      doc.text(truncateText(doc, grp.storeName, sCols[0].width - 4), gx, y + 4.2);
      gx += sCols[0].width;
      doc.setFont('helvetica', 'normal');
      doc.text(String(grp.sales.length), gx + sCols[1].width - 4, y + 4.2, { align: 'right' });
      gx += sCols[1].width;
      doc.text(
        pdfNumber(Math.round(grp.totalItems * 100) / 100),
        gx + sCols[2].width - 4,
        y + 4.2,
        { align: 'right' }
      );
      gx += sCols[2].width;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(5, 150, 105);
      doc.text(pdfCurrency(grp.totalRevenue), gx + sCols[3].width - 4, y + 4.2, { align: 'right' });
      y += 6.5;
    });

    y += 5;
  }

  // Sales table
  type Col = { header: string; width: number; align?: 'left' | 'right' };
  const cols: Col[] = [
    { header: 'Facture', width: 28 },
    { header: 'Date & Heure', width: 32 },
  ];
  if (includeCustomerColumn) cols.push({ header: 'Client', width: 34 });
  if (includeSellerColumn) cols.push({ header: 'Vendeur', width: 30 });
  cols.push({ header: 'Paiement', width: 22 });
  cols.push({ header: 'Total', width: 0, align: 'right' });

  const fixedSum = cols.slice(0, -1).reduce((a, c) => a + c.width, 0);
  cols[cols.length - 1].width = Math.max(26, contentWidth - fixedSum);

  const drawTableHeader = (startY: number) => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, startY, contentWidth, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    let x = margin + 2;
    cols.forEach((col) => {
      if (col.align === 'right') {
        doc.text(col.header, x + col.width - 4, startY + 5, { align: 'right' });
      } else {
        doc.text(col.header, x, startY + 5);
      }
      x += col.width;
    });
    return startY + 8;
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Détail des transactions (${sales.length})`, margin, y);
  y += 4;

  if (sales.length === 0) {
    y = drawTableHeader(y);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('Aucune vente enregistrée pour cette période.', margin, y + 7);
    y += 12;
  } else {
    const groupsToRender = showStoreGrouping
      ? storeGroups
      : [{ storeName, sales, totalRevenue, totalItems }];

    groupsToRender.forEach((grp) => {
      if (y > pageHeight - 32) {
        doc.addPage();
        y = 16;
      }

      if (showStoreGrouping) {
        doc.setFillColor(219, 234, 254); // blue-100
        doc.rect(margin, y, contentWidth, 7.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 58, 138); // blue-900
        doc.text(truncateText(doc, grp.storeName, contentWidth * 0.55), margin + 3, y + 5);
        doc.text(
          `${grp.sales.length} vente(s)  •  Total : ${pdfCurrency(grp.totalRevenue)}`,
          pageWidth - margin - 3,
          y + 5,
          { align: 'right' }
        );
        y += 8.5;
      }

      y = drawTableHeader(y);

      grp.sales.forEach((sale, idx) => {
        if (y > pageHeight - 24) {
          doc.addPage();
          y = 16;
          y = drawTableHeader(y);
        }

        if (idx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(margin, y - 0.5, contentWidth, 6.5, 'F');
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);

        const values: string[] = [
          sale.invoice_number,
          pdfText(formatDate(sale.created_at)),
        ];
        if (includeCustomerColumn) values.push(sale.customer_name || 'Comptoir');
        if (includeSellerColumn) values.push(sale.seller_name || '-');
        values.push(sale.payment_method || 'CASH');
        values.push(pdfCurrency(sale.total_amount));

        let x = margin + 2;
        cols.forEach((col, cIdx) => {
          const val = truncateText(doc, values[cIdx], col.width - 4);
          if (col.align === 'right') {
            doc.setFont('helvetica', 'bold');
            doc.text(val, x + col.width - 4, y + 4.2, { align: 'right' });
            doc.setFont('helvetica', 'normal');
          } else {
            doc.text(val, x, y + 4.2);
          }
          x += col.width;
        });

        y += 6.5;
      });

      y += showStoreGrouping ? 5 : 2;
    });
  }

  // Sold products summary
  if (includeProductSummary && sales.length > 0) {
    const productMap: Record<string, { name: string; unit: string; qty: number; total: number }> = {};
    sales.forEach((s) => {
      s.items.forEach((item) => {
        const id = item.product?.id || item.product?.name || 'unknown';
        if (!productMap[id]) {
          productMap[id] = {
            name: item.product?.name || 'Produit',
            unit: item.product?.unit || 'Pièce',
            qty: 0,
            total: 0,
          };
        }
        productMap[id].qty += Number(item.quantity || 0);
        productMap[id].total += Number(item.total_price || 0);
      });
    });

    const sortedProducts = Object.values(productMap).sort((a, b) => b.total - a.total);
    if (y > pageHeight - 40) {
      doc.addPage();
      y = 16;
    } else {
      y += 6;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Récapitulatif par article vendu (${sortedProducts.length})`, margin, y);
    y += 4;

    const pCols = [
      { header: 'Article', width: contentWidth * 0.55 },
      { header: 'Quantité vendue', width: contentWidth * 0.2, align: 'right' as const },
      { header: 'Total encaissé', width: contentWidth * 0.25, align: 'right' as const },
    ];

    const drawProdHeader = (startY: number) => {
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, startY, contentWidth, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      let px = margin + 2;
      pCols.forEach((c) => {
        if (c.align === 'right') {
          doc.text(c.header, px + c.width - 4, startY + 4.8, { align: 'right' });
        } else {
          doc.text(c.header, px, startY + 4.8);
        }
        px += c.width;
      });
      return startY + 7.5;
    };

    y = drawProdHeader(y);

    sortedProducts.forEach((p, idx) => {
      if (y > pageHeight - 22) {
        doc.addPage();
        y = 16;
        y = drawProdHeader(y);
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y - 0.5, contentWidth, 6.2, 'F');
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);

      let px = margin + 2;
      doc.text(truncateText(doc, p.name, pCols[0].width - 4), px, y + 4);
      px += pCols[0].width;
      doc.text(
        `${pdfNumber(Math.round(p.qty * 100) / 100)} ${p.unit}`,
        px + pCols[1].width - 4,
        y + 4,
        { align: 'right' }
      );
      px += pCols[1].width;
      doc.setFont('helvetica', 'bold');
      doc.text(pdfCurrency(p.total), px + pCols[2].width - 4, y + 4, { align: 'right' });
      y += 6.2;
    });
  }

  addPageFooters(doc, customNote);
  const safeSlug = storeName.toLowerCase().replace(/[^a-z0-9]+/gi, '-');
  doc.save(`rapport-ventes-${safeSlug}-${new Date().toISOString().split('T')[0]}.pdf`);
}

export function generateStockReportPdf(options: StockPdfOptions): void {
  const {
    company,
    products,
    stores,
    selectedStoreId,
    storeName,
    title,
    reportDateLabel,
    preparedBy,
    customNote,
    orientation = 'landscape',
    onlyInStock = false,
    includePurchasePrice = true,
    includePotentialProfit = true,
  } = options;

  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  let y = drawDocumentHeader(
    doc,
    company,
    title || 'Rapport de Stock & Valorisation',
    `Boutique : ${storeName}`,
    `Date du rapport : ${reportDateLabel}`,
    preparedBy
  );

  const rows = products
    .map((p) => {
      const qty =
        selectedStoreId === 'ALL'
          ? stores.reduce(
              (sum, s) => sum + Math.max(0, Number(p.stock_by_store?.[s.id] ?? 0)),
              0
            )
          : Math.max(0, Number(p.stock_by_store?.[selectedStoreId] ?? 0));
      const cleanQty = Math.round(qty * 1000) / 1000;
      const unitSell =
        p.promo_price != null && Number(p.promo_price) > 0
          ? Number(p.promo_price)
          : Math.max(0, Number(p.selling_price || 0));
      const unitCost = Math.max(0, Number(p.purchase_price || 0));
      const costValue = Math.round(cleanQty * unitCost);
      const sellingValue = Math.round(cleanQty * unitSell);
      const profit = sellingValue - costValue;

      return {
        name: p.name,
        sku: p.sku,
        unit: p.unit || 'Pièce',
        qty: cleanQty,
        minAlert: p.min_stock_alert || 0,
        unitCost,
        unitSell,
        costValue,
        sellingValue,
        profit,
      };
    })
    .filter((r) => !onlyInStock || r.qty > 0);

  const totalSellingValue = rows.reduce((a, r) => a + r.sellingValue, 0);
  const totalCostValue = rows.reduce((a, r) => a + r.costValue, 0);
  const totalProfit = totalSellingValue - totalCostValue;
  const lowOrOutCount = rows.filter((r) => r.qty <= r.minAlert).length;

  const kpis: Array<{ label: string; value: string; accent?: [number, number, number] }> = [
    { label: 'Articles Listés', value: String(rows.length) },
    { label: 'Valeur Totale Vente', value: pdfCurrency(totalSellingValue), accent: [37, 99, 235] },
  ];
  if (includePurchasePrice) {
    kpis.push({ label: 'Coût d’Achat Stock', value: pdfCurrency(totalCostValue) });
  }
  if (includePotentialProfit) {
    kpis.push({ label: 'Bénéfice Potentiel', value: pdfCurrency(totalProfit), accent: [5, 150, 105] });
  } else {
    kpis.push({ label: 'Stock Bas / Rupture', value: String(lowOrOutCount), accent: [225, 29, 72] });
  }

  y = drawKpiRow(doc, y, kpis);

  // Table columns
  type Col = { header: string; width: number; align?: 'left' | 'right' };
  const cols: Col[] = [
    { header: 'Produit', width: orientation === 'landscape' ? 68 : 48 },
    { header: 'SKU', width: 24 },
    { header: 'Stock', width: 24, align: 'right' },
    { header: 'Prix Vente', width: 28, align: 'right' },
  ];
  if (includePurchasePrice) {
    cols.push({ header: 'Prix Achat', width: 26, align: 'right' });
    cols.push({ header: 'Coût Total', width: 28, align: 'right' });
  }
  cols.push({ header: 'Valeur Vente', width: 32, align: 'right' });
  if (includePotentialProfit) {
    cols.push({ header: 'Bénéfice Pot.', width: 0, align: 'right' });
  } else {
    // Rebalance last column width
    cols[cols.length - 1].width = 0;
  }

  const fixedSum = cols.slice(0, -1).reduce((a, c) => a + c.width, 0);
  cols[cols.length - 1].width = Math.max(26, contentWidth - fixedSum);

  const drawStockHeader = (startY: number) => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, startY, contentWidth, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    let x = margin + 2;
    cols.forEach((col) => {
      if (col.align === 'right') {
        doc.text(col.header, x + col.width - 4, startY + 5, { align: 'right' });
      } else {
        doc.text(col.header, x, startY + 5);
      }
      x += col.width;
    });
    return startY + 8;
  };

  y = drawStockHeader(y);

  rows.forEach((r, idx) => {
    if (y > pageHeight - 24) {
      doc.addPage();
      y = 16;
      y = drawStockHeader(y);
    }
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 0.5, contentWidth, 6.5, 'F');
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);

    const vals: string[] = [
      r.name,
      r.sku,
      `${pdfNumber(r.qty)} ${r.unit}`,
      pdfCurrency(r.unitSell),
    ];
    if (includePurchasePrice) {
      vals.push(pdfCurrency(r.unitCost));
      vals.push(pdfCurrency(r.costValue));
    }
    vals.push(pdfCurrency(r.sellingValue));
    if (includePotentialProfit) {
      vals.push(pdfCurrency(r.profit));
    }

    let x = margin + 2;
    cols.forEach((col, cIdx) => {
      const val = truncateText(doc, vals[cIdx], col.width - 4);
      if (col.align === 'right') {
        doc.text(val, x + col.width - 4, y + 4.2, { align: 'right' });
      } else {
        doc.text(val, x, y + 4.2);
      }
      x += col.width;
    });

    y += 6.5;
  });

  // Totals row
  if (rows.length > 0) {
    if (y > pageHeight - 24) {
      doc.addPage();
      y = 16;
    }
    doc.setFillColor(15, 23, 42);
    doc.rect(margin, y, contentWidth, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text(`TOTAL (${rows.length} produits)`, margin + 3, y + 5.3);

    // Align summary numbers with right-most columns
    let x = margin + 2;
    cols.forEach((col, cIdx) => {
      const header = col.header;
      if (header === 'Coût Total') {
        doc.text(pdfCurrency(totalCostValue), x + col.width - 4, y + 5.3, { align: 'right' });
      } else if (header === 'Valeur Vente') {
        doc.text(pdfCurrency(totalSellingValue), x + col.width - 4, y + 5.3, { align: 'right' });
      } else if (header === 'Bénéfice Pot.') {
        doc.text(pdfCurrency(totalProfit), x + col.width - 4, y + 5.3, { align: 'right' });
      }
      x += col.width;
      void cIdx;
    });
  }

  addPageFooters(doc, customNote);
  const safeSlug = storeName.toLowerCase().replace(/[^a-z0-9]+/gi, '-');
  doc.save(`rapport-stock-${safeSlug}-${new Date().toISOString().split('T')[0]}.pdf`);
}
