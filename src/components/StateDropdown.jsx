import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, Check, MapPin, X } from 'lucide-react';
import { INDIAN_STATES, normalizeStateCode } from '../utils/gstUtils';

export default function StateDropdown({
  valueCode = '',
  valueName = '',
  onChange,
  placeholder = 'Select State / Place of Supply...',
  disabled = false,
  className = ''
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);

  const normalizedCode = normalizeStateCode(valueCode);
  const selectedState = useMemo(() => {
    if (normalizedCode) {
      return INDIAN_STATES.find((s) => s.code === normalizedCode) || {
        code: normalizedCode,
        name: valueName || `State ${normalizedCode}`
      };
    }
    return null;
  }, [normalizedCode, valueName]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredStates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return INDIAN_STATES;
    return INDIAN_STATES.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.includes(q)
    );
  }, [search]);

  const handleSelect = (stateObj) => {
    onChange?.(stateObj);
    setIsOpen(false);
    setSearch('');
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl text-xs font-semibold text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none min-h-[42px] flex items-center justify-between gap-2 cursor-pointer disabled:opacity-60 text-left"
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          {selectedState ? (
            <span className="truncate">
              {selectedState.name} <span className="font-mono text-[var(--text-muted)]">({selectedState.code})</span>
            </span>
          ) : (
            <span className="text-[var(--text-muted)] font-normal truncate">{placeholder}</span>
          )}
        </span>
        <ChevronDown className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 mt-1.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl shadow-xl z-40 overflow-hidden">
          <div className="p-2 border-b border-[var(--border)] bg-[var(--hover)] flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setIsOpen(false);
              }}
              placeholder="Search state or code (e.g. 32, Kerala)..."
              autoFocus
              className="w-full text-xs bg-transparent text-[var(--text)] focus:outline-none py-1"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border)]">
            {filteredStates.length === 0 ? (
              <div className="px-3.5 py-3 text-xs text-[var(--text-muted)] text-center">
                No matching state found.
              </div>
            ) : (
              filteredStates.map((st) => {
                const isSelected = normalizedCode === st.code;
                return (
                  <button
                    key={st.code}
                    type="button"
                    onClick={() => handleSelect(st)}
                    className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between hover:bg-[var(--hover)] transition-colors cursor-pointer ${
                      isSelected ? 'bg-amber-50 dark:bg-amber-500/15 font-bold text-[var(--text)]' : 'text-[var(--text)]'
                    }`}
                  >
                    <span>
                      {st.name}{' '}
                      <span className="font-mono text-[var(--text-muted)] font-semibold">({st.code})</span>
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#4ADE80] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
