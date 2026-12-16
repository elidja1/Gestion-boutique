'use client';

import React, { useState, useMemo } from 'react';
import { useAppStore } from '@/lib/store';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { PdfReportModal } from '@/components/reports/PdfReportModal';
import { Pagination } from '@/components/ui/Pagination';
import {
  Store as StoreIcon,
  TrendingUp,
  Package,
  DollarSign,
  Search,
  Calculator,
  Layers,
  CheckCircle2,
  ArrowUpDown,
  Tag,
  FileText,
} from 'lucide-react';

type SortField = 'sellingValue' | 'potentialProfit' | 'qty' | 'name';

interface ProductValuationRow {
  id: string;
  name: string;
  sku: string;
  unit: string;
  categoryId: string;
  categoryName: string;
  qty: number;
  unitPurchasePrice: number;
  unitSellingPrice: number;
  hasPromo: boolean;
  costValue: number;
  sellingValue: number;
  potentialProfit: number;
  marginPct: number;
}

export const StockValuationView: React.FC = () => {
  const { state } = useAppStore();

  const [selectedStoreId, setSelectedStoreId] = useState<string>(
    state.activeStoreId && state.activeStoreId !== 'ALL' ? state.activeStoreId : 'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [sortBy, setSortBy] = useState<SortField>('sellingValue');
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Compute valuation summary for every store
  const storeSummaries = useMemo(() => {
    return state.stores.map((store) => {
      let totalSellingValue = 0;
      let totalCostValue = 0;
      let inStockCount = 0;
      let totalUnits = 0;

      state.products.forEach((p) => {
        const qty = Math.max(0, Number(p.stock_by_store?.[store.id] ?? 0));
        if (qty > 0) {
          inStockCount += 1;
          totalUnits += qty;
          const unitSell =
            p.promo_price != null && Number(p.promo_price) > 0
              ? Number(p.promo_price)
              : Math.max(0, Number(p.selling_price || 0));
          const unitCost = Math.max(0, Number(p.purchase_price || 0));

          totalSellingValue += Math.round(qty * unitSell);
          totalCostValue += Math.round(qty * unitCost);
        }
      });

      const potentialProfit = totalSellingValue - totalCostValue;
      const marginPct =
        totalSellingValue > 0 ? Math.round((potentialProfit / totalSellingValue) * 100) : 0;

      return {
        store,
        totalSellingValue,
        totalCostValue,
        potentialProfit,
        marginPct,
        inStockCount,
        totalUnits: Math.round(totalUnits * 100) / 100,
      };
    });
  }, [state.stores, state.products]);

  // Global consolidated totals across all stores
  const globalSummary = useMemo(() => {
    const totalSellingValue = storeSummaries.reduce((acc, s) => acc + s.totalSellingValue, 0);
    const totalCostValue = storeSummaries.reduce((acc, s) => acc + s.totalCostValue, 0);
    const potentialProfit = totalSellingValue - totalCostValue;
    const marginPct =
      totalSellingValue > 0 ? Math.round((potentialProfit / totalSellingValue) * 100) : 0;
    const totalUnits =
      Math.round(storeSummaries.reduce((acc, s) => acc + s.totalUnits, 0) * 100) / 100;
    const inStockCount = state.products.filter((p) =>
      state.stores.some((s) => Number(p.stock_by_store?.[s.id] ?? 0) > 0)
    ).length;

    return {
      totalSellingValue,
      totalCostValue,
      potentialProfit,
      marginPct,
      totalUnits,
      inStockCount,
    };
  }, [storeSummaries, state.products, state.stores]);

  // Active summary (either selected store or global)
  const activeSummary = useMemo(() => {
    if (selectedStoreId === 'ALL') {
      return {
        label: `Toutes les Boutiques (${state.stores.length})`,
        ...globalSummary,
      };
    }
    const found = storeSummaries.find((s) => s.store.id === selectedStoreId);
    if (!found) {
      return {
        label: 'Boutique',
        ...globalSummary,
      };
    }
    return {
      label: found.store.name,
      totalSellingValue: found.totalSellingValue,
      totalCostValue: found.totalCostValue,
      potentialProfit: found.potentialProfit,
      marginPct: found.marginPct,
      totalUnits: found.totalUnits,
      inStockCount: found.inStockCount,
    };
  }, [selectedStoreId, storeSummaries, globalSummary, state.stores.length]);

  // Detailed per-product rows for the selected store (or all stores)
  const productRows = useMemo<ProductValuationRow[]>(() => {
    const q = searchQuery.trim().toLowerCase();

    const rows = state.products
      .map((p) => {
        const qty =
          selectedStoreId === 'ALL'
            ? state.stores.reduce(
                (sum, s) => sum + Math.max(0, Number(p.stock_by_store?.[s.id] ?? 0)),
                0
              )
            : Math.max(0, Number(p.stock_by_store?.[selectedStoreId] ?? 0));

        const cleanQty = Math.round(qty * 1000) / 1000;
        const hasPromo = p.promo_price != null && Number(p.promo_price) > 0;
        const unitSellingPrice = hasPromo
          ? Number(p.promo_price)
          : Math.max(0, Number(p.selling_price || 0));
        const unitPurchasePrice = Math.max(0, Number(p.purchase_price || 0));

        const sellingValue = Math.round(cleanQty * unitSellingPrice);
        const costValue = Math.round(cleanQty * unitPurchasePrice);
        const potentialProfit = sellingValue - costValue;
        const marginPct =
          sellingValue > 0 ? Math.round((potentialProfit / sellingValue) * 100) : 0;

        const categoryObj = state.categories.find((c) => c.id === p.category_id);

        return {
          id: p.id,
          name: p.name,
          sku: p.sku,
          unit: p.unit || 'Pièce',
          categoryId: p.category_id,
          categoryName: p.category_name || categoryObj?.name || 'Général',
          qty: cleanQty,
          unitPurchasePrice,
          unitSellingPrice,
          hasPromo,
          costValue,
          sellingValue,
          potentialProfit,
          marginPct,
        };
      })
      .filter((row) => {
        if (onlyInStock && row.qty <= 0) return false;
        if (selectedCategory !== 'ALL' && row.categoryId !== selectedCategory) return false;
        if (
          q &&
          !row.name.toLowerCase().includes(q) &&
          !row.sku.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });

    rows.sort((a, b) => {
      if (sortBy === 'sellingValue') return b.sellingValue - a.sellingValue;
      if (sortBy === 'potentialProfit') return b.potentialProfit - a.potentialProfit;
      if (sortBy === 'qty') return b.qty - a.qty;
      return a.name.localeCompare(b.name);
    });

    return rows;
  }, [
    state.products,
    state.stores,
    state.categories,
    selectedStoreId,
    onlyInStock,
    selectedCategory,
    searchQuery,
    sortBy,
  ]);

  const filteredTotals = useMemo(() => {
    const sellingValue = productRows.reduce((acc, r) => acc + r.sellingValue, 0);
    const costValue = productRows.reduce((acc, r) => acc + r.costValue, 0);
    const potentialProfit = sellingValue - costValue;
    const marginPct =
      sellingValue > 0 ? Math.round((potentialProfit / sellingValue) * 100) : 0;
    return { sellingValue, costValue, potentialProfit, marginPct };
  }, [productRows]);

  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return productRows.slice(start, start + pageSize);
  }, [productRows, currentPage, pageSize]);

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Calculator className="w-6 h-6 text-blue-600" />
            <span>Valeur des Stocks & Bénéfice Potentiel</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Consultez ce que vaut votre stock actuel par boutique et le bénéfice net estimé si tous les produits sont vendus
          </p>
        </div>

        {/* Store Selector & PDF Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-3 py-2 shadow-xs">
            <StoreIcon className="w-4 h-4 text-blue-600 shrink-0" />
            <select
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="text-xs font-bold text-slate-900 bg-transparent outline-none cursor-pointer pr-2"
            >
              <option value="ALL">Toutes les Boutiques ({state.stores.length})</option>
              {state.stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setIsPdfModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-bold transition-all shadow-md active:scale-95"
          >
            <FileText className="w-4 h-4 text-blue-400" />
            <span>Rapport Stock PDF</span>
          </button>
        </div>
      </div>

      {/* Main KPI Summary for Selected Scope */}
      <div className="bg-slate-900 rounded-3xl p-5 sm:p-6 text-white shadow-sm border border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold rounded-lg">
              {activeSummary.label}
            </span>
            <span className="text-xs text-slate-400">
              • {activeSummary.inStockCount} référence(s) en stock ({formatNumber(activeSummary.totalUnits)} unités)
            </span>
          </div>
          {selectedStoreId !== 'ALL' && (
            <button
              onClick={() => setSelectedStoreId('ALL')}
              className="text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors"
            >
              Voir toutes les boutiques →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Total Selling Value */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-300 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Valeur Totale de Vente
              </span>
              <DollarSign className="w-4 h-4 text-blue-400" />
            </div>
            <p className="text-xl sm:text-2xl font-black text-white">
              {formatCurrency(activeSummary.totalSellingValue)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Montant total encaissé si tout est vendu
            </p>
          </div>

          {/* Total Purchase Cost */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-300 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Coût d'Achat du Stock
              </span>
              <Package className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-xl sm:text-2xl font-black text-amber-300">
              {formatCurrency(activeSummary.totalCostValue)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Capital investi dans ce stock
            </p>
          </div>

          {/* Potential Profit */}
          <div className="bg-emerald-500/10 border border-emerald-400/25 rounded-2xl p-4">
            <div className="flex items-center justify-between text-emerald-300 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Bénéfice Potentiel Net
              </span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-xl sm:text-2xl font-black text-emerald-400">
                {formatCurrency(activeSummary.potentialProfit)}
              </p>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                {activeSummary.marginPct}% marge
              </span>
            </div>
            <p className="text-[11px] text-emerald-200/70 mt-1">
              Gain net estimé après vente complète
            </p>
          </div>
        </div>
      </div>

      {/* Per-Shop Comparison Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600" />
            <span>Détail par Boutique (Cliquez pour filtrer)</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {storeSummaries.map(({ store, totalSellingValue, totalCostValue, potentialProfit, marginPct, inStockCount }) => {
            const isSelected = selectedStoreId === store.id;
            return (
              <button
                key={store.id}
                type="button"
                onClick={() => setSelectedStoreId(isSelected ? 'ALL' : store.id)}
                className={`text-left bg-white rounded-3xl border p-5 transition-all shadow-xs hover:shadow-md ${
                  isSelected
                    ? 'border-blue-600 ring-2 ring-blue-600/20'
                    : 'border-slate-200 hover:border-blue-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600'
                      }`}
                    >
                      <StoreIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-900 truncate">{store.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {store.code} • {store.city}
                      </p>
                    </div>
                  </div>
                  {isSelected && (
                    <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />
                  )}
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Total si tout vendu :</span>
                    <span className="font-black text-slate-900">{formatCurrency(totalSellingValue)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Coût d'achat :</span>
                    <span className="font-bold text-slate-600">{formatCurrency(totalCostValue)}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                    <span className="text-emerald-700 font-bold">Bénéfice potentiel :</span>
                    <span className="font-black text-emerald-600">
                      {formatCurrency(potentialProfit)}{' '}
                      <span className="text-[10px] font-bold text-emerald-500">({marginPct}%)</span>
                    </span>
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{inStockCount} produit(s) en stock</span>
                  <span className="font-bold text-blue-600">
                    {isSelected ? 'Sélectionnée' : 'Voir le détail →'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters & Product Breakdown Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-black text-slate-900">
              📦 Détail des Produits — {activeSummary.label}
            </h3>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyInStock}
                onChange={(e) => setOnlyInStock(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Afficher uniquement les produits en stock (&gt; 0)</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Search */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Rechercher un produit ou SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs font-medium text-slate-900 bg-transparent outline-none placeholder:text-slate-400"
              />
            </div>

            {/* Category filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none"
            >
              <option value="ALL">Toutes les catégories</option>
              {state.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            {/* Sort selector */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortField)}
                className="w-full text-xs font-bold text-slate-700 bg-transparent outline-none"
              >
                <option value="sellingValue">Trier par : Valeur de vente (décroissant)</option>
                <option value="potentialProfit">Trier par : Bénéfice potentiel (décroissant)</option>
                <option value="qty">Trier par : Quantité en stock</option>
                <option value="name">Trier par : Nom (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase border-b border-slate-100 text-[10px] tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Produit</th>
                <th className="px-4 py-3.5 text-right">Stock</th>
                <th className="px-4 py-3.5 text-right">Prix Achat</th>
                <th className="px-4 py-3.5 text-right">Prix Vente</th>
                <th className="px-4 py-3.5 text-right">Coût Total</th>
                <th className="px-4 py-3.5 text-right">Total Vente</th>
                <th className="px-5 py-3.5 text-right">Bénéfice Potentiel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {productRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400 text-xs">
                    Aucun produit correspondant dans cette sélection.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900">{row.name}</p>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                        <span className="font-mono">SKU: {row.sku}</span>
                        <span>•</span>
                        <span>{row.categoryName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-black text-slate-800 whitespace-nowrap">
                      {formatNumber(row.qty)} <span className="text-[10px] font-semibold text-slate-400">{row.unit}</span>
                    </td>
                    <td className="px-4 py-3.5 text-right text-slate-500 whitespace-nowrap">
                      {formatCurrency(row.unitPurchasePrice)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-slate-800 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {row.hasPromo && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[9px] font-bold">
                            <Tag className="w-2.5 h-2.5" />
                            Promo
                          </span>
                        )}
                        <span>{formatCurrency(row.unitSellingPrice)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right text-slate-600 whitespace-nowrap">
                      {formatCurrency(row.costValue)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-black text-slate-900 whitespace-nowrap">
                      {formatCurrency(row.sellingValue)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <span
                        className={`font-black ${
                          row.potentialProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {formatCurrency(row.potentialProfit)}
                      </span>
                      <span className="block text-[10px] text-slate-400 font-semibold">
                        {row.marginPct}% marge
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {productRows.length > 0 && (
              <tfoot className="bg-slate-900 text-white font-bold text-xs">
                <tr>
                  <td className="px-5 py-3.5" colSpan={4}>
                    TOTAL ({productRows.length} produit{productRows.length > 1 ? 's' : ''})
                  </td>
                  <td className="px-4 py-3.5 text-right text-amber-300 whitespace-nowrap">
                    {formatCurrency(filteredTotals.costValue)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-black text-white whitespace-nowrap">
                    {formatCurrency(filteredTotals.sellingValue)}
                  </td>
                  <td className="px-5 py-3.5 text-right text-emerald-400 font-black whitespace-nowrap">
                    {formatCurrency(filteredTotals.potentialProfit)} ({filteredTotals.marginPct}%)
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        <Pagination
          currentPage={currentPage}
          totalItems={productRows.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      <PdfReportModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        defaultReportType="stock"
        defaultStoreId={selectedStoreId}
      />
    </div>
  );
};
