import React, { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '../lib/supabaseClient';
import { Search, Plus, Check, Building2, ChevronDown, UserPlus } from 'lucide-react';
import BuyerModal from './BuyerModal';
import { formatGstinDisplay } from '../utils/buyerUtils';

export default function BuyerPicker({
  value = '',
  onChange,
  onSelectBuyer,
  saveAsNew = true,
  onSaveAsNewChange,
  placeholder = 'Search saved buyers or type new name...',
  label = 'Buyer / Company Name',
  required = true
}) {
  const [buyers, setBuyers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const containerRef = useRef(null);

  const fetchBuyers = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .order('name', { ascending: true });
      if (!error && data) {
        setBuyers(data);
      }
    } catch (err) {
      console.warn('BuyerPicker fetchBuyers:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBuyers();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredBuyers = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return buyers;
    return buyers.filter((b) => {
      const n = (b.name || '').toLowerCase();
      const g = (b.gstin || '').toLowerCase();
      const p = (b.phone || '').toLowerCase();
      const a = (b.address || '').toLowerCase();
      return n.includes(q) || g.includes(q) || p.includes(q) || a.includes(q);
    });
  }, [buyers, value]);

  const exactMatch = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return null;
    return buyers.find((b) => (b.name || '').trim().toLowerCase() === q) || null;
  }, [buyers, value]);

  const isNewTypedName = Boolean(value.trim()) && !exactMatch;

  const handleSelect = (buyer) => {
    onChange?.(buyer.name || '');
    onSelectBuyer?.(buyer);
    setIsOpen(false);
  };

  const handleQuickAddSaved = (savedBuyer) => {
    setBuyers((prev) => {
      const exists = prev.some((b) => b.id === savedBuyer.id);
      const next = exists
        ? prev.map((b) => (b.id === savedBuyer.id ? savedBuyer : b))
        : [...prev, savedBuyer];
      return next.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    });
    handleSelect(savedBuyer);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between mb-1">
        <label className="block font-semibold text-[var(--text)]">
          {label} {required && <span className="text-rose-500 dark:text-rose-400">*</span>}
        </label>
        {exactMatch && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-[#4ADE80] bg-emerald-50 dark:bg-emerald-950/45 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 rounded-full">
            <Check className="w-2.5 h-2.5" /> Saved Buyer
          </span>
        )}
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          placeholder={placeholder}
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChange?.(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsOpen(false);
          }}
          className="w-full pl-9 pr-9 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-semibold text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none min-h-[40px]"
        />
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          tabIndex={-1}
          aria-label="Toggle saved buyers list"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {/* Autocomplete Dropdown */}
        {isOpen && (
          <div className="absolute left-0 right-0 mt-1.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl shadow-xl z-30 max-h-64 overflow-y-auto divide-y divide-[var(--border)]">
            {isLoading ? (
              <div className="px-3.5 py-3 text-xs text-[var(--text-muted)]">Loading saved buyers...</div>
            ) : filteredBuyers.length === 0 ? (
              <div className="px-3.5 py-3 text-xs text-[var(--text-muted)]">
                No matching saved buyers found.
              </div>
            ) : (
              filteredBuyers.map((buyer) => {
                const isSelected = exactMatch?.id === buyer.id;
                return (
                  <button
                    key={buyer.id}
                    type="button"
                    onClick={() => handleSelect(buyer)}
                    className={`w-full text-left px-3.5 py-2.5 hover:bg-[var(--hover)] transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                      isSelected ? 'bg-amber-50 dark:bg-amber-500/15/90 dark:bg-amber-950/45' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-[var(--text)] truncate flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        <span className="truncate">{buyer.name}</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono font-semibold text-[var(--text-muted)]">
                          {formatGstinDisplay(buyer.gstin)}
                        </span>
                        {buyer.phone && <span>• {buyer.phone}</span>}
                      </div>
                      {buyer.address && (
                        <div className="text-[10px] text-[var(--text-muted)] truncate max-w-[320px] mt-0.5">
                          {buyer.address}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-emerald-600 dark:text-[#4ADE80] shrink-0 mt-0.5" />}
                  </button>
                );
              })
            )}

            {/* Quick-add option inside dropdown */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsQuickAddOpen(true);
              }}
              className="w-full text-left px-3.5 py-2.5 bg-[var(--hover)] hover:bg-[var(--primary)]/15 text-[var(--text)] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>
                {isNewTypedName
                  ? `Add "${value.trim()}" as New Buyer`
                  : 'Add New Buyer'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Footer row: Save as new buyer option + '+ New Buyer' quick-add link */}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsQuickAddOpen(true)}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>+ New Buyer</span>
        </button>

        {isNewTypedName && typeof onSaveAsNewChange === 'function' && (
          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text)] bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-700/60 px-2.5 py-1 rounded-lg cursor-pointer select-none">
            <input
              type="checkbox"
              checked={saveAsNew}
              onChange={(e) => onSaveAsNewChange(e.target.checked)}
              className="rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)] cursor-pointer"
            />
            <span>Save as new buyer</span>
          </label>
        )}
      </div>

      {/* Quick-Add Buyer Modal */}
      <BuyerModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onSaved={handleQuickAddSaved}
        initialName={isNewTypedName ? value.trim() : ''}
      />
    </div>
  );
}
