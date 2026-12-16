'use client';

import React from 'react';
import { useAppStore } from '@/lib/store';
import { ShoppingCart, ShieldCheck } from 'lucide-react';

interface SellerDashboardProps {
  onNavigateTab: (tab: any) => void;
}

export const SellerDashboard: React.FC<SellerDashboardProps> = ({ onNavigateTab }) => {
  const { currentUser } = useAppStore();

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-4xl mx-auto">
      {/* Seller Greeting Card */}
      <div className="bg-gradient-to-r from-emerald-800 to-teal-900 p-6 rounded-3xl text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="px-3 py-1 bg-emerald-500/30 border border-emerald-400/30 rounded-full text-xs font-bold text-emerald-200">
            🛒 Espace Vendeur / Caisse
          </span>
          <h2 className="text-2xl font-black mt-2">
            Bonjour {currentUser.full_name} 👋
          </h2>
          <p className="text-xs text-emerald-100 mt-1">
            Matricule: {currentUser.code} • Bonne journée de vente !
          </p>
        </div>

        <button
          onClick={() => onNavigateTab('pos')}
          className="px-6 py-3.5 bg-white text-emerald-950 hover:bg-emerald-50 rounded-2xl text-sm font-black transition-all shadow-lg flex items-center justify-center gap-2 active:scale-95"
        >
          <ShoppingCart className="w-5 h-5 text-emerald-600" />
          <span>+ NOUVELLE VENTE</span>
        </button>
      </div>

      {/* Restricted Access Notice */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-black text-slate-900">Accès Caisse Uniquement</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Votre profil vendeur vous donne accès à la caisse pour enregistrer les ventes et imprimer les tickets clients.
            La consultation des stocks restants et des totaux de ventes journaliers est réservée à la direction.
          </p>
        </div>
      </div>
    </div>
  );
};
