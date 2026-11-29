import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import Navbar from './Navbar';
import BuyerModal from './BuyerModal';
import { formatGstinDisplay } from '../utils/buyerUtils';
import { extractStateFromGstin, getStateByCode } from '../utils/gstUtils';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  Phone,
  Mail,
  MapPin,
  FileText,
  AlertCircle,
  CheckCircle2,
  X,
  Loader2,
  Building2,
  IndianRupee,
  ExternalLink
} from 'lucide-react';

export default function BuyersPage() {
  const navigate = useNavigate();

  const [buyers, setBuyers] = useState([]);
  const [invoiceCounts, setInvoiceCounts] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Add/Edit Modal
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingBuyer, setEditingBuyer] = useState(null);

  // Delete Confirmation Modal
  const [buyerToDelete, setBuyerToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  // Buyer Detail Modal
  const [selectedBuyer, setSelectedBuyer] = useState(null);
  const [buyerInvoices, setBuyerInvoices] = useState([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const fetchBuyersAndCounts = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate('/login', { replace: true });
        return;
      }

      const [clientsRes, invoicesRes] = await Promise.all([
        supabase.from('clients').select('*').order('name', { ascending: true }),
        supabase.from('invoices').select('id, client_id')
      ]);

      if (clientsRes.error) {
        throw new Error(clientsRes.error.message || 'Failed to load buyers.');
      }

      const counts = {};
      if (!invoicesRes.error && invoicesRes.data) {
        invoicesRes.data.forEach((inv) => {
          if (inv.client_id) {
            counts[inv.client_id] = (counts[inv.client_id] || 0) + 1;
          }
        });
      }

      setBuyers(clientsRes.data || []);
      setInvoiceCounts(counts);
    } catch (err) {
      console.error('Error fetching buyers:', err);
      setError(err.message || 'Failed to connect to database.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBuyersAndCounts();
  }, [navigate]);

  const filteredBuyers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return buyers;
    return buyers.filter((b) => {
      const n = (b.name || '').toLowerCase();
      const g = (b.gstin || '').toLowerCase();
      const p = (b.phone || '').toLowerCase();
      return n.includes(q) || g.includes(q) || p.includes(q);
    });
  }, [buyers, searchQuery]);

  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const handleOpenAdd = () => {
    setEditingBuyer(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (buyer) => {
    setEditingBuyer(buyer);
    setIsFormModalOpen(true);
  };

  const handleBuyerSaved = (savedBuyer, wasEdit) => {
    setBuyers((prev) => {
      const next = wasEdit
        ? prev.map((b) => (b.id === savedBuyer.id ? savedBuyer : b))
        : [...prev, savedBuyer];
      return next.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    });
    if (selectedBuyer && selectedBuyer.id === savedBuyer.id) {
      setSelectedBuyer(savedBuyer);
    }
    showSuccess(wasEdit ? `Updated buyer "${savedBuyer.name}".` : `Added buyer "${savedBuyer.name}".`);
  };

  const handleOpenDelete = (buyer) => {
    setDeleteError('');
    setBuyerToDelete(buyer);
  };

  const handleConfirmDelete = async () => {
    if (!buyerToDelete) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      // Fresh check of invoice count using this client_id
      const { count, error: countErr } = await supabase
        .from('invoices')
        .select('id', { count: 'exact', head: true })
        .eq('client_id', buyerToDelete.id);

      const usedCount = !countErr && typeof count === 'number'
        ? count
        : (invoiceCounts[buyerToDelete.id] || 0);

      if (usedCount > 0) {
        setDeleteError(`Used in ${usedCount} invoice${usedCount === 1 ? '' : 's'}, cannot delete`);
        setIsDeleting(false);
        return;
      }

      const { error: delErr } = await supabase
        .from('clients')
        .delete()
        .eq('id', buyerToDelete.id);

      if (delErr) {
        if (delErr.code === '23503') {
          setDeleteError('Used in existing invoices or documents, cannot delete.');
        } else {
          setDeleteError(delErr.message || 'Failed to delete buyer.');
        }
        setIsDeleting(false);
        return;
      }

      setBuyers((prev) => prev.filter((b) => b.id !== buyerToDelete.id));
      if (selectedBuyer?.id === buyerToDelete.id) {
        setSelectedBuyer(null);
      }
      showSuccess(`Deleted buyer "${buyerToDelete.name}".`);
      setBuyerToDelete(null);
    } catch (err) {
      setDeleteError(err?.message || 'Unexpected error while deleting buyer.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenDetail = async (buyer) => {
    setSelectedBuyer(buyer);
    setBuyerInvoices([]);
    setIsLoadingDetail(true);

    try {
      const { data, error: invErr } = await supabase
        .from('invoices')
        .select('id, invoice_no, invoice_date, total_amount, status, buyer_name')
        .eq('client_id', buyer.id)
        .order('invoice_date', { ascending: false });

      if (!invErr && data) {
        setBuyerInvoices(data);
      }
    } catch (err) {
      console.warn('Error loading buyer invoices:', err);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const formatINR = (num) => {
    const val = Number(num) || 0;
    return val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const detailTotalAmount = useMemo(
    () => buyerInvoices.reduce((sum, inv) => sum + (Number(inv.total_amount) || 0), 0),
    [buyerInvoices]
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="min-h-screen bg-[#F4F5F6] text-[#36454F] flex flex-col font-sans pb-16"
    >
      <Navbar activeTab="buyers" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#36454F] flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#36454F] text-[#F2A104]">
                <Users className="w-5 h-5" />
              </div>
              <span>Buyers Master</span>
            </h2>
            <p className="text-xs text-[#5C7A99] mt-1">
              Manage saved customers, GSTINs, contact details, and invoice history.
            </p>
          </div>

          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F2A104] hover:bg-[#d88f00] text-[#36454F] text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Buyer</span>
          </button>
        </div>

        {/* Notifications */}
        <AnimatePresence>
          {successMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs font-bold flex items-center justify-between shadow-2xs"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
              <button onClick={() => setSuccessMsg('')} className="p-1 hover:bg-emerald-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Search & Summary Bar */}
        <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#5C7A99] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by buyer name, GSTIN, or phone..."
              className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-[#36454F] focus:bg-white focus:ring-2 focus:ring-[#5C7A99] focus:outline-none min-h-[44px]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#36454F] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="text-xs font-semibold text-[#5C7A99]">
            Showing <span className="font-bold text-[#36454F]">{filteredBuyers.length}</span> of{' '}
            <span className="font-bold text-[#36454F]">{buyers.length}</span> buyers
          </div>
        </div>

        {/* Skeleton Loader */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs animate-pulse flex items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-slate-200 rounded w-1/3" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
                <div className="h-8 w-24 bg-slate-200 rounded-xl" />
              </div>
            ))}
          </div>
        ) : filteredBuyers.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 shadow-xs space-y-3">
            <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-[#36454F]">
              {searchQuery ? 'No matching buyers found' : 'No saved buyers yet'}
            </h3>
            <p className="text-xs text-[#5C7A99] max-w-sm mx-auto">
              {searchQuery
                ? 'Try searching with a different buyer name, GSTIN, or phone number.'
                : 'Add your regular buyers once to auto-fill their details on Invoices, Quotations, and Delivery Challans.'}
            </p>
            {!searchQuery && (
              <button
                onClick={handleOpenAdd}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#36454F] text-white text-xs font-bold hover:bg-[#2a363e] transition-colors cursor-pointer min-h-[44px]"
              >
                <Plus className="w-4 h-4 text-[#F2A104]" />
                <span>Add First Buyer</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-[#5C7A99] uppercase tracking-wider">
                      <th className="py-3.5 px-4">Buyer Name</th>
                      <th className="py-3.5 px-4">GSTIN</th>
                      <th className="py-3.5 px-4">Phone</th>
                      <th className="py-3.5 px-4">Address</th>
                      <th className="py-3.5 px-4 text-center">Invoices</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredBuyers.map((buyer) => {
                      const invCount = invoiceCounts[buyer.id] || 0;
                      const gstinDisplay = formatGstinDisplay(buyer.gstin);
                      return (
                        <tr
                          key={buyer.id}
                          className="hover:bg-amber-50/40 transition-colors group"
                        >
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(buyer)}
                              className="font-bold text-[#36454F] hover:text-[#F2A104] text-left cursor-pointer transition-colors"
                            >
                              {buyer.name}
                            </button>
                            {buyer.email && (
                              <div className="text-[11px] text-[#5C7A99] flex items-center gap-1 mt-0.5">
                                <Mail className="w-3 h-3" /> {buyer.email}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                gstinDisplay === 'UNREGISTERED'
                                  ? 'bg-slate-100 text-slate-500'
                                  : 'bg-sky-50 text-sky-800 border border-sky-200/70'
                              }`}
                            >
                              {gstinDisplay}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 font-medium whitespace-nowrap">
                            {buyer.phone || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate" title={buyer.address}>
                            {buyer.address || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(buyer)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-[#36454F] hover:text-white text-[#36454F] font-bold text-[11px] transition-colors cursor-pointer"
                              title="View buyer invoices"
                            >
                              <FileText className="w-3 h-3" />
                              <span>{invCount}</span>
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenDetail(buyer)}
                                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#36454F] transition-colors cursor-pointer"
                                title="View Details & Invoices"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(buyer)}
                                className="p-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 transition-colors cursor-pointer"
                                title="Edit Buyer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenDelete(buyer)}
                                className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
                                title="Delete Buyer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {filteredBuyers.map((buyer) => {
                const invCount = invoiceCounts[buyer.id] || 0;
                const gstinDisplay = formatGstinDisplay(buyer.gstin);
                return (
                  <div
                    key={buyer.id}
                    className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm text-[#36454F] truncate">{buyer.name}</h3>
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                            gstinDisplay === 'UNREGISTERED'
                              ? 'bg-slate-100 text-slate-500'
                              : 'bg-sky-50 text-sky-800 border border-sky-200/70'
                          }`}
                        >
                          {gstinDisplay}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-[#36454F] font-bold text-[11px] shrink-0">
                        <FileText className="w-3 h-3 text-[#5C7A99]" />
                        {invCount} {invCount === 1 ? 'inv' : 'invs'}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-slate-600">
                      {buyer.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[#5C7A99] shrink-0" />
                          <span>{buyer.phone}</span>
                        </div>
                      )}
                      {buyer.address && (
                        <div className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#5C7A99] shrink-0 mt-0.5" />
                          <span className="line-clamp-2">{buyer.address}</span>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(buyer)}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#36454F] text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(buyer)}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenDelete(buyer)}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>

      {/* Add / Edit Buyer Modal */}
      <BuyerModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        onSaved={handleBuyerSaved}
        editingBuyer={editingBuyer}
      />

      {/* Delete Confirmation Modal */}
      {buyerToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#36454F]">Delete Buyer</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Are you sure you want to delete <strong>{buyerToDelete.name}</strong>?
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBuyerToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#36454F] text-xs font-bold cursor-pointer min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer min-h-[44px] inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Buyer</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Buyer Detail View Modal */}
      {selectedBuyer && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[85vh]">
            <div className="bg-[#36454F] text-white px-5 py-4 flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="text-base font-bold truncate">{selectedBuyer.name}</h3>
                <p className="text-[11px] text-slate-300 font-mono">
                  GSTIN: {formatGstinDisplay(selectedBuyer.gstin)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBuyer(null)}
                className="p-2 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              {/* Contact & Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#5C7A99] block">Address</span>
                  <span className="font-medium text-[#36454F] whitespace-pre-line">
                    {selectedBuyer.address || '—'}
                  </span>
                </div>
                <div className="space-y-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#5C7A99] block">Phone</span>
                    <span className="font-medium text-[#36454F]">{selectedBuyer.phone || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#5C7A99] block">Email</span>
                    <span className="font-medium text-[#36454F]">{selectedBuyer.email || '—'}</span>
                  </div>
                  {(() => {
                    const st = selectedBuyer.state_code
                      ? { code: selectedBuyer.state_code, name: selectedBuyer.state_name || getStateByCode(selectedBuyer.state_code)?.name }
                      : extractStateFromGstin(selectedBuyer.gstin);
                    return st ? (
                      <div>
                        <span className="text-[10px] font-bold uppercase text-[#5C7A99] block">State</span>
                        <span className="font-medium text-[#36454F]">{st.name} ({st.code})</span>
                      </div>
                    ) : null;
                  })()}
                </div>
                {selectedBuyer.notes && (
                  <div className="sm:col-span-2 pt-2 border-t border-slate-200/70">
                    <span className="text-[10px] font-bold uppercase text-[#5C7A99] block">Notes</span>
                    <span className="font-medium text-[#36454F]">{selectedBuyer.notes}</span>
                  </div>
                )}
              </div>

              {/* Buyer Invoices List */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-bold text-[#36454F] flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#F2A104]" />
                    <span>Invoices ({buyerInvoices.length})</span>
                  </h4>
                  <div className="font-bold text-[#36454F] bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg flex items-center gap-1">
                    <IndianRupee className="w-3.5 h-3.5 text-[#F2A104]" />
                    <span>Total: ₹{formatINR(detailTotalAmount)}</span>
                  </div>
                </div>

                {isLoadingDetail ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
                    ))}
                  </div>
                ) : buyerInvoices.length === 0 ? (
                  <div className="text-center py-6 bg-slate-50 rounded-xl border border-slate-200/70 text-slate-500">
                    No invoices recorded for this buyer yet.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                    {buyerInvoices.map((inv) => (
                      <Link
                        key={inv.id}
                        to={`/invoice/${inv.id}`}
                        className="flex items-center justify-between p-3 hover:bg-amber-50/50 transition-colors"
                      >
                        <div>
                          <div className="font-bold font-mono text-[#36454F] flex items-center gap-1.5">
                            <span>{inv.invoice_no}</span>
                            <ExternalLink className="w-3 h-3 text-[#5C7A99]" />
                          </div>
                          <div className="text-[11px] text-[#5C7A99]">{formatDate(inv.invoice_date)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#36454F]">₹{formatINR(inv.total_amount)}</div>
                          <span className="text-[10px] uppercase font-bold text-slate-500">
                            {inv.status || 'pending'}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
