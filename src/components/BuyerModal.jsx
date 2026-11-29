import React, { useState, useEffect } from 'react';
import { X, Loader2, AlertCircle, Building2, CheckCircle2 } from 'lucide-react';
import { saveBuyerToClients, validateGstin } from '../utils/buyerUtils';
import { extractStateFromGstin, getStateByCode, normalizeStateCode } from '../utils/gstUtils';
import StateDropdown from './StateDropdown';

export default function BuyerModal({
  isOpen,
  onClose,
  onSaved,
  editingBuyer = null,
  initialName = ''
}) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [stateName, setStateName] = useState('');
  const [hasManualState, setHasManualState] = useState(false);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    if (editingBuyer) {
      setName(editingBuyer.name || '');
      setAddress(editingBuyer.address || '');
      const upperGstin = (editingBuyer.gstin || '').toUpperCase();
      setGstin(upperGstin);
      const derived = extractStateFromGstin(upperGstin);
      const initCode = normalizeStateCode(editingBuyer.state_code) || derived?.code || '';
      const initName = editingBuyer.state_name || getStateByCode(initCode)?.name || derived?.name || '';
      setStateCode(initCode);
      setStateName(initName);
      setHasManualState(Boolean(editingBuyer.state_code));
      setPhone(editingBuyer.phone || '');
      setEmail(editingBuyer.email || '');
      setNotes(editingBuyer.notes || '');
    } else {
      setName(initialName || '');
      setAddress('');
      setGstin('');
      setStateCode('');
      setStateName('');
      setHasManualState(false);
      setPhone('');
      setEmail('');
      setNotes('');
    }
  }, [isOpen, editingBuyer, initialName]);

  if (!isOpen) return null;

  const gstinValidation = validateGstin(gstin);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!name.trim()) {
      setFormError('Buyer Name is required.');
      return;
    }
    if (!address.trim()) {
      setFormError('Buyer Address is required.');
      return;
    }
    if (!gstinValidation.valid) {
      setFormError(gstinValidation.error);
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveBuyerToClients(
        {
          name: name.trim(),
          address: address.trim(),
          gstin: gstinValidation.value,
          state_code: stateCode,
          state_name: stateName,
          phone: phone.trim(),
          email: email.trim(),
          notes: notes.trim()
        },
        {
          mode: editingBuyer ? 'edit' : 'create',
          editingId: editingBuyer?.id || null
        }
      );

      onSaved?.(saved, Boolean(editingBuyer));
      onClose?.();
    } catch (err) {
      setFormError(err?.message || 'Failed to save buyer.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="buyer-modal-title"
    >
      <div className="bg-[var(--card-bg)] rounded-2xl shadow-2xl border border-[var(--border)] w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-[var(--navbar-bg)] text-[var(--navbar-text)] px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--primary)] text-[#111827] flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 id="buyer-modal-title" className="text-sm font-bold tracking-tight">
                {editingBuyer ? 'Edit Buyer' : 'Add New Buyer'}
              </h2>
              <p className="text-[11px] text-gray-300">
                {editingBuyer ? 'Update saved buyer details' : 'Save buyer to master directory'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
          {formError && (
            <div className="bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 px-3.5 py-2.5 rounded-xl flex items-start gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block font-bold text-[var(--text)] mb-1">
              Buyer Name <span className="text-rose-500 dark:text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Lakshmi Machine Works Ltd"
              autoFocus
              className="w-full px-3.5 py-2.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-semibold text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none min-h-[44px]"
            />
          </div>

          <div>
            <label className="block font-bold text-[var(--text)] mb-1">
              Address <span className="text-rose-500 dark:text-rose-400">*</span>
            </label>
            <textarea
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, Area, City, State - PIN"
              className="w-full px-3.5 py-2.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[var(--text)] mb-1">
                GSTIN <span className="text-[11px] font-normal text-[var(--text-muted)]">(Blank = UNREGISTERED)</span>
              </label>
              <input
                type="text"
                maxLength={15}
                value={gstin}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setGstin(val);
                  const extracted = extractStateFromGstin(val);
                  if (extracted && !hasManualState) {
                    setStateCode(extracted.code);
                    setStateName(extracted.name);
                  }
                }}
                placeholder="33AAACL1234A1Z5"
                className={`w-full px-3.5 py-2.5 bg-[var(--card-bg)] border rounded-xl font-mono uppercase text-[var(--text)] focus:ring-2 focus:outline-none min-h-[44px] ${
                  gstin && !gstinValidation.valid
                    ? 'border-rose-400 focus:ring-rose-300'
                    : 'border-[var(--border)] focus:ring-[var(--primary)]'
                }`}
              />
              {gstin && gstinValidation.valid && (
                <p className="text-[10px] text-emerald-600 dark:text-[#4ADE80] font-semibold mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Valid 15-char GSTIN
                </p>
              )}
              {gstin && !gstinValidation.valid && (
                <p className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold mt-1">
                  Must be 15-char GSTIN (e.g. 33AKDPD9814C1ZN)
                </p>
              )}
            </div>

            <div>
              <label className="block font-bold text-[var(--text)] mb-1">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 98422 12345"
                className="w-full px-3.5 py-2.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-[var(--text)] mb-1">
              State <span className="text-[11px] font-normal text-[var(--text-muted)]">(Auto-filled from GSTIN, editable)</span>
            </label>
            <StateDropdown
              valueCode={stateCode}
              valueName={stateName}
              onChange={(st) => {
                setStateCode(st.code);
                setStateName(st.name);
                setHasManualState(true);
              }}
              placeholder="Select buyer state..."
            />
          </div>

          <div>
            <label className="block font-bold text-[var(--text)] mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="accounts@company.com"
              className="w-full px-3.5 py-2.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none min-h-[44px]"
            />
          </div>

          <div>
            <label className="block font-bold text-[var(--text)] mb-1">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional payment terms, contact person, or delivery notes..."
              className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none resize-none"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl bg-[var(--hover)] hover:bg-[var(--border)] text-[var(--text)] font-bold transition-colors cursor-pointer min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[#111827] font-bold transition-all cursor-pointer shadow-xs flex items-center gap-2 min-h-[44px] disabled:opacity-60"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editingBuyer ? 'Update Buyer' : 'Save Buyer'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
