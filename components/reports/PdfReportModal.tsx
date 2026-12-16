'use client';

import React, { useState, useMemo } from 'react';
import { useAppStore } from '@/lib/store';
import { formatCurrency } from '@/lib/utils';
import { generateSalesReportPdf, generateStockReportPdf } from '@/lib/pdfReports';
import { X, FileText, Download, Calendar, Store as StoreIcon, Sliders } from 'lucide-react';

export type ReportType = 'sales' | 'stock';

interface PdfReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultReportType?: ReportType;
  defaultStoreId?: string;
}

export const PdfReportModal: React.FC<PdfReportModalProps> = ({
  isOpen,
  onClose,
  defaultReportType = 'sales',
  defaultStoreId = 'ALL',
}) => {
  const { state, currentUser } = useAppStore();
  const today = new Date().toISOString().split('T')[0];

  const [reportType, setReportType] = useState<ReportType>(defaultReportType);
  const [storeId, setStoreId] = useState<string>(defaultStoreId);
  const [dateMode, setDateMode] = useState<'single' | 'range'>('single');
  const [singleDate, setSingleDate] = useState<string>(today);
  const [startDate, setStartDate] = useState<string>(today);
  const [endDate, setEndDate] = useState<string>(today);

  const [customTitle, setCustomTitle] = useState<string>('');
  const [customNote, setCustomNote] = useState<string>('');
  const [preparedBy, setPreparedBy] = useState<string>(currentUser?.full_name || '');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(
    defaultReportType === 'stock' ? 'landscape' : 'portrait'
  );

  // Sales options
  const [includeCustomerColumn, setIncludeCustomerColumn] = useState(true);
  const [includeSellerColumn, setIncludeSellerColumn] = useState(true);
  const [includePaymentBreakdown, setIncludePaymentBreakdown] = useState(true);
  const [includeProductSummary, setIncludeProductSummary] = useState(true);

  // Stock options
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [includePurchasePrice, setIncludePurchasePrice] = useState(true);
  const [includePotentialProfit, setIncludePotentialProfit] = useState(true);

  const storeName = useMemo(() => {
    if (storeId === 'ALL') return `Toutes les Boutiques (${state.stores.length})`;
    return state.stores.find((s) => s.id === storeId)?.name || 'Boutique';
  }, [storeId, state.stores]);

  const matchingSales = useMemo(() => {
    return state.sales.filter((sale) => {
      if (storeId !== 'ALL' && sale.store_id !== storeId) return false;
      const saleDateStr = sale.created_at.split('T')[0];
      if (dateMode === 'single') {
        return !singleDate || saleDateStr === singleDate;
      }
      if (startDate && saleDateStr < startDate) return false;
      if (endDate && saleDateStr > endDate) return false;
      return true;
    });
  }, [state.sales, storeId, dateMode, singleDate, startDate, endDate]);

  const matchingSalesTotal = useMemo(
    () => matchingSales.reduce((acc, s) => acc + Number(s.total_amount || 0), 0),
    [matchingSales]
  );

  const matchingStockCount = useMemo(() => {
    return state.products.filter((p) => {
      if (!onlyInStock) return true;
      const qty =
        storeId === 'ALL'
          ? state.stores.reduce((s, st) => s + Math.max(0, Number(p.stock_by_store?.[st.id] ?? 0)), 0)
          : Math.max(0, Number(p.stock_by_store?.[storeId] ?? 0));
      return qty > 0;
    }).length;
  }, [state.products, state.stores, storeId, onlyInStock]);

  if (!isOpen) return null;

  const handleGenerate = () => {
    if (reportType === 'sales') {
      const periodLabel =
        dateMode === 'single'
          ? `Journée du ${singleDate || today}`
          : `Du ${startDate || '...'} au ${endDate || '...'}`;

      generateSalesReportPdf({
        company: state.company,
        sales: matchingSales,
        storeName,
        title: customTitle.trim() || 'Rapport des Ventes',
        periodLabel,
        preparedBy: preparedBy.trim() || undefined,
        customNote: customNote.trim() || undefined,
        orientation,
        includeCustomerColumn,
        includeSellerColumn,
        includePaymentBreakdown,
        includeProductSummary,
      });
    } else {
      generateStockReportPdf({
        company: state.company,
        products: state.products,
        stores: state.stores,
        selectedStoreId: storeId,
        storeName,
        title: customTitle.trim() || 'Rapport de Stock & Valorisation',
        reportDateLabel: singleDate || today,
        preparedBy: preparedBy.trim() || undefined,
        customNote: customNote.trim() || undefined,
        orientation,
        onlyInStock,
        includePurchasePrice,
        includePotentialProfit,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="text-sm font-black tracking-tight">
                Générateur de Rapport PDF Personnalisé
              </h3>
              <p className="text-[11px] text-slate-400">
                Exportez vos rapports de ventes ou de stock à la date de votre choix
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto text-xs">
          {/* Report Type Switch */}
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setReportType('sales');
                setOrientation('portrait');
              }}
              className={`py-2.5 rounded-xl font-black transition-all ${
                reportType === 'sales'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              🧾 Rapport de Ventes
            </button>
            <button
              type="button"
              onClick={() => {
                setReportType('stock');
                setOrientation('landscape');
              }}
              className={`py-2.5 rounded-xl font-black transition-all ${
                reportType === 'stock'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📦 Rapport de Stock
            </button>
          </div>

          {/* Store & Date Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <StoreIcon className="w-3.5 h-3.5 text-blue-600" />
                <span>Boutique concernée</span>
              </label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="ALL">Toutes les Boutiques ({state.stores.length})</option>
                {state.stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>{reportType === 'sales' ? 'Mode de date' : 'Date du rapport'}</span>
              </label>
              {reportType === 'sales' ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDateMode('single')}
                    className={`py-2 rounded-xl font-bold border transition-all ${
                      dateMode === 'single'
                        ? 'bg-blue-50 border-blue-500 text-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Une journée
                  </button>
                  <button
                    type="button"
                    onClick={() => setDateMode('range')}
                    className={`py-2 rounded-xl font-bold border transition-all ${
                      dateMode === 'range'
                        ? 'bg-blue-50 border-blue-500 text-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    De date à date
                  </button>
                </div>
              ) : (
                <input
                  type="date"
                  value={singleDate}
                  onChange={(e) => setSingleDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
                />
              )}
            </div>
          </div>

          {reportType === 'sales' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
              {dateMode === 'single' ? (
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Choisir la journée exacte :
                  </label>
                  <input
                    type="date"
                    value={singleDate}
                    onChange={(e) => setSingleDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Du :</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Au :</label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* Customization Fields */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <h4 className="font-black text-slate-800 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-blue-600" />
              <span>Personnalisation du PDF</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Titre personnalisé</label>
                <input
                  type="text"
                  placeholder={
                    reportType === 'sales'
                      ? 'Ex: Rapport Journalier des Ventes'
                      : 'Ex: Inventaire & Valeur du Stock'
                  }
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1">Préparé par</label>
                <input
                  type="text"
                  placeholder="Nom du responsable"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Note / Pied de page</label>
                <input
                  type="text"
                  placeholder="Ex: Vérifié et approuvé par la direction"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1">Orientation PDF</label>
                <select
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                >
                  <option value="portrait">Portrait (Vertical)</option>
                  <option value="landscape">Paysage (Horizontal)</option>
                </select>
              </div>
            </div>

            {/* Checkboxes */}
            {reportType === 'sales' ? (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCustomerColumn}
                    onChange={(e) => setIncludeCustomerColumn(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Colonne Client</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSellerColumn}
                    onChange={(e) => setIncludeSellerColumn(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Colonne Vendeur</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePaymentBreakdown}
                    onChange={(e) => setIncludePaymentBreakdown(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Modes de paiement</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeProductSummary}
                    onChange={(e) => setIncludeProductSummary(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Résumé par article vendu</span>
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyInStock}
                    onChange={(e) => setOnlyInStock(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Uniquement produits en stock (&gt; 0)</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePurchasePrice}
                    onChange={(e) => setIncludePurchasePrice(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Inclure Prix d’Achat & Coût</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer col-span-2">
                  <input
                    type="checkbox"
                    checked={includePotentialProfit}
                    onChange={(e) => setIncludePotentialProfit(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Inclure Bénéfice Potentiel</span>
                </label>
              </div>
            )}
          </div>

          {/* Live Preview Banner */}
          <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-between">
            <span className="font-bold text-blue-900">
              {reportType === 'sales'
                ? `${matchingSales.length} vente(s) trouvée(s)`
                : `${matchingStockCount} produit(s) inclus`}
            </span>
            {reportType === 'sales' && (
              <span className="font-black text-blue-700">{formatCurrency(matchingSalesTotal)}</span>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 transition-colors"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-md shadow-blue-600/20 transition-all active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>Télécharger le PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
