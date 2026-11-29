import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { motion, AnimatePresence } from 'framer-motion';
import Navbar from './Navbar';
import { 
  Truck, 
  Plus, 
  Search, 
  Filter, 
  Eye, 
  Pencil, 
  Trash2, 
  FileCheck, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  Calendar,
  Building2,
  RefreshCw,
  Sparkles,
  MessageCircle,
  Mail,
  Boxes,
  Copy
} from 'lucide-react';
import { formatChallanAmountSummary } from '../utils/shareUtils';
import QuickShareRenderer from './QuickShareRenderer';
import ShareEmailModal from './ShareEmailModal';

export default function DeliveryChallanListPage() {
  const navigate = useNavigate();
  const [shareEmailData, setShareEmailData] = useState(null);
  const [quickShareReq, setQuickShareReq] = useState(null);
  const [sharingKey, setSharingKey] = useState(null);
  const [shareToast, setShareToast] = useState('');

  // State Management
  const [challans, setChallans] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterPurpose, setFilterPurpose] = useState('All');

  // Delete Modal State
  const [challanToDelete, setChallanToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  // Fetch Delivery Challans from Supabase
  const fetchChallans = async () => {
    setIsLoading(true);
    setFetchError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate('/login', { replace: true });
        return;
      }

      const { data, error } = await supabase
        .from('delivery_challans')
        .select('*, clients(name), delivery_challan_items(id, description, quantity, per)')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching delivery challans:', error);
        setFetchError(error.message || 'Failed to fetch delivery challans.');
        setChallans([]);
      } else {
        setChallans(data || []);
      }
    } catch (err) {
      console.error('Unexpected error fetching challans:', err);
      setFetchError('Connection error while fetching delivery challans.');
      setChallans([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchChallans();
  }, []);

  // Filtered Challans
  const filteredChallans = challans.filter((c) => {
    const cNo = (c.challan_no || '').toLowerCase();
    const clientName = (c.clients?.name || '').toLowerCase();
    const vehicle = (c.vehicle_no || '').toLowerCase();
    const query = searchQuery.toLowerCase().trim();

    const matchesSearch = !query || cNo.includes(query) || clientName.includes(query) || vehicle.includes(query);
    const matchesStatus = filterStatus === 'All' || (c.status || 'pending').toLowerCase() === filterStatus.toLowerCase();
    const matchesPurpose = filterPurpose === 'All' || (c.purpose || '').toLowerCase() === filterPurpose.toLowerCase();

    return matchesSearch && matchesStatus && matchesPurpose;
  });

  // Calculate Metrics
  const totalChallans = challans.length;
  const pendingChallans = challans.filter((c) => c.status === 'pending').length;
  const deliveredChallans = challans.filter((c) => c.status === 'delivered').length;
  const convertedChallans = challans.filter((c) => c.status === 'converted').length;

  // Handle Delete Challan
  const handleConfirmDelete = async () => {
    if (!challanToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const { error } = await supabase
        .from('delivery_challans')
        .delete()
        .eq('id', challanToDelete.id);

      if (error) {
        throw new Error(error.message || 'Failed to delete delivery challan.');
      }

      setChallans((prev) => prev.filter((item) => item.id !== challanToDelete.id));
      setChallanToDelete(null);
    } catch (err) {
      console.error('Delete error:', err);
      setDeleteError(err.message || 'Error deleting delivery challan.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Convert to Invoice: navigates to invoice creation prefilled with this challan
  const handleConvertToInvoice = (challan) => {
    navigate(`/invoice/new?challanId=${challan.id}`);
  };

  const handleQuickSharePdf = async (challan, channel) => {
    if (!challan || sharingKey) return;
    const key = `${challan.id}-${channel}`;
    setSharingKey(key);
    try {
      const { data: fullChallan, error: fetchErr } = await supabase
        .from('delivery_challans')
        .select('*, clients(*), delivery_challan_items(*)')
        .eq('id', challan.id)
        .single();

      const docData = !fetchErr && fullChallan ? fullChallan : challan;
      const amountVal = formatChallanAmountSummary(docData);

      setQuickShareReq({
        docData,
        templateType: 'challan',
        shareType: 'Delivery Challan',
        channel,
        number: docData.challan_no,
        date: formatDate(docData.challan_date),
        amount: amountVal,
        buyerName: docData.clients?.name || '',
        buyerPhone: docData.clients?.phone || '',
        buyerEmail: docData.clients?.email || '',
        onToast: (msg) => {
          setShareToast(msg);
          setTimeout(() => setShareToast(''), 5000);
        },
        onError: (errMsg) => {
          setFetchError(errMsg);
          setTimeout(() => setFetchError(null), 5000);
        }
      });
    } catch (err) {
      setFetchError(err?.message || 'Failed to prepare challan PDF.');
      setTimeout(() => setFetchError(null), 5000);
      setSharingKey(null);
    }
  };

  // WhatsApp Share Helper
  const handleWhatsAppShare = (challan) => handleQuickSharePdf(challan, 'whatsapp');

  // Email Share Helper
  const handleEmailShare = (challan) => handleQuickSharePdf(challan, 'email');

  // Helper date formatter
  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  // Badge color helpers
  const getStatusBadge = (status) => {
    const s = (status || 'pending').toLowerCase();
    if (s === 'delivered') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-[#4ADE80] border border-emerald-200 dark:border-emerald-800/70">
          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-[#4ADE80]" />
          <span>Delivered</span>
        </span>
      );
    }
    if (s === 'converted') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-700/60">
          <FileCheck className="w-3 h-3 text-indigo-600 dark:text-indigo-300" />
          <span>Invoiced</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-[#FBBF24] border border-amber-200 dark:border-amber-700/60">
        <Clock className="w-3 h-3 text-amber-600 dark:text-[#FBBF24]" />
        <span>Pending</span>
      </span>
    );
  };

  const getPurposeBadge = (purpose) => {
    const p = purpose || 'Job Work';
    let colorClass = 'bg-[var(--hover)] text-[var(--text)] border-[var(--border)]';
    if (p === 'Job Work') colorClass = 'bg-sky-50 dark:bg-blue-950/45 text-sky-700 dark:text-[#93C5FD] border-sky-200 dark:border-blue-800/70';
    if (p === 'Returnable') colorClass = 'bg-purple-50 dark:bg-purple-950/45 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-700/60';
    if (p === 'Sale on Approval') colorClass = 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-[#FBBF24] border-amber-200 dark:border-amber-700/60';
    if (p === 'Sample') colorClass = 'bg-emerald-50 dark:bg-emerald-950/45 text-emerald-700 dark:text-[#4ADE80] border-emerald-200 dark:border-emerald-800/70';

    return (
      <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold border ${colorClass}`}>
        {p}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--page-bg)] flex flex-col font-sans text-[var(--text)] overflow-x-hidden">
      <Navbar activeTab="challans" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Page Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-lg bg-[var(--navbar-bg)] flex items-center justify-center text-[var(--primary)] font-bold">
                <Truck className="w-4 h-4" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text)] font-heading">
                Delivery Challans
              </h1>
            </div>
            <p className="text-xs text-[var(--text-muted)] font-medium">
              Document non-tax goods dispatch for job-work, returnable materials, and advance delivery
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchChallans}
              className="p-2.5 rounded-xl bg-[var(--card-bg)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--hover)] transition-colors shadow-xs"
              title="Refresh list"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            <Link
              to="/challans/new"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[#111827] text-xs font-bold transition-all shadow-sm hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Delivery Challan</span>
            </Link>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[var(--card-bg)] rounded-2xl p-4 shadow-sm border border-[var(--border)]">
            <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] tracking-wider block mb-1">Total Challans</span>
            <span className="text-2xl font-extrabold text-[var(--text)] font-mono">{totalChallans}</span>
          </div>

          <div className="bg-[var(--card-bg)] rounded-2xl p-4 shadow-sm border border-[var(--border)]">
            <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-[#FBBF24] tracking-wider block mb-1">Pending Delivery</span>
            <span className="text-2xl font-extrabold text-amber-600 dark:text-[#FBBF24] font-mono">{pendingChallans}</span>
          </div>

          <div className="bg-[var(--card-bg)] rounded-2xl p-4 shadow-sm border border-[var(--border)]">
            <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-[#4ADE80] tracking-wider block mb-1">Delivered</span>
            <span className="text-2xl font-extrabold text-emerald-600 dark:text-[#4ADE80] font-mono">{deliveredChallans}</span>
          </div>

          <div className="bg-[var(--card-bg)] rounded-2xl p-4 shadow-sm border border-[var(--border)]">
            <span className="text-[10px] uppercase font-bold text-indigo-700 dark:text-[#93C5FD] tracking-wider block mb-1">Invoiced</span>
            <span className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-300 font-mono">{convertedChallans}</span>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="bg-[var(--card-bg)] rounded-2xl p-4 shadow-sm border border-[var(--border)] flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
          
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by Challan No., Buyer, or Vehicle No..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--hover)] border border-[var(--border)] text-xs focus:outline-hidden focus:border-[var(--primary)] focus:bg-[var(--card-bg)] transition-all text-[var(--text)] font-medium"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
            <div className="flex items-center justify-between sm:justify-start gap-1.5 flex-1">
              <span className="text-[11px] font-bold text-[var(--text-muted)]">Purpose:</span>
              <select
                value={filterPurpose}
                onChange={(e) => setFilterPurpose(e.target.value)}
                className="w-full sm:w-auto py-2 px-3 rounded-xl bg-[var(--hover)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] focus:outline-hidden focus:border-[var(--primary)] min-h-[44px]"
              >
                <option value="All">All Purposes</option>
                <option value="Job Work">Job Work</option>
                <option value="Returnable">Returnable</option>
                <option value="Sale on Approval">Sale on Approval</option>
                <option value="Sample">Sample</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-1.5 flex-1">
              <span className="text-[11px] font-bold text-[var(--text-muted)]">Status:</span>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full sm:w-auto py-2 px-3 rounded-xl bg-[var(--hover)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] focus:outline-hidden focus:border-[var(--primary)] min-h-[44px]"
              >
                <option value="All">All Status</option>
                <option value="pending">Pending</option>
                <option value="delivered">Delivered</option>
                <option value="converted">Invoiced</option>
              </select>
            </div>
          </div>

        </div>

        {/* Challans Table List Card */}
        <div className="bg-[var(--card-bg)] rounded-2xl shadow-sm border border-[var(--border)] overflow-hidden">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-[var(--text-muted)]">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--primary)]" />
              <span className="text-xs font-semibold">Loading delivery challans...</span>
            </div>
          ) : fetchError ? (
            <div className="py-16 px-4 text-center space-y-3">
              <AlertCircle className="w-10 h-10 text-rose-500 dark:text-rose-400 mx-auto" />
              <h3 className="text-sm font-bold text-[var(--text)]">Unable to load Delivery Challans</h3>
              <p className="text-xs text-rose-600 dark:text-rose-400 max-w-md mx-auto">{fetchError}</p>
              <button
                onClick={fetchChallans}
                className="px-4 py-2 rounded-xl bg-[var(--navbar-bg)] text-[var(--navbar-text)] text-xs font-bold hover:bg-gray-600 transition-colors"
              >
                Retry
              </button>
            </div>
          ) : filteredChallans.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-500/15 text-[var(--primary)] flex items-center justify-center mx-auto">
                <Truck className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-[var(--text)]">No Delivery Challans Found</h3>
              <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
                {searchQuery || filterStatus !== 'All' || filterPurpose !== 'All'
                  ? 'No challans match your search or filter criteria.'
                  : 'Get started by creating your first Delivery Challan for job-work or material dispatch.'}
              </p>
              <Link
                to="/challans/new"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--navbar-bg)] text-[var(--navbar-text)] text-xs font-bold hover:bg-gray-600 transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4 text-[var(--primary)]" />
                <span>Create Challan</span>
              </Link>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--navbar-bg)] text-[var(--navbar-text)] uppercase text-[10px] font-bold tracking-wider">
                    <th className="py-3 px-4">Challan No.</th>
                    <th className="py-3 px-4">Buyer / Consignee</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Purpose</th>
                    <th className="py-3 px-4">Vehicle No.</th>
                    <th className="py-3 px-4">Items</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-xs">
                  {filteredChallans.map((challan) => {
                    const itemCount = challan.delivery_challan_items?.length || 0;
                    return (
                      <tr key={challan.id} className="even:bg-[var(--zebra-bg)] hover:bg-[var(--hover)]/80 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-[var(--text)]">
                          <Link to={`/challan/${challan.id}`} className="hover:text-[var(--primary)] transition-colors">
                            {challan.challan_no}
                          </Link>
                        </td>

                        <td className="py-3.5 px-4 font-semibold text-[var(--text)]">
                          {challan.clients?.name || 'Customer / Consignee'}
                        </td>

                        <td className="py-3.5 px-4 font-medium text-[var(--text-muted)] whitespace-nowrap">
                          {formatDate(challan.challan_date)}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {getPurposeBadge(challan.purpose)}
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[var(--text-muted)] whitespace-nowrap">
                          {challan.vehicle_no || '-'}
                        </td>

                        <td className="py-3.5 px-4 font-medium text-[var(--text-muted)] whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Boxes className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                            <span>{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {getStatusBadge(challan.status)}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            
                            {/* Convert to Invoice Button */}
                            {challan.status !== 'converted' && (
                              <button
                                onClick={() => handleConvertToInvoice(challan)}
                                className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-[#93C5FD] hover:bg-indigo-100 dark:hover:bg-indigo-500/30 dark:bg-indigo-500/20 transition-colors border border-indigo-200 dark:border-indigo-700/60"
                                title="Convert to GST Invoice"
                              >
                                <FileCheck className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {/* View / Print Preview */}
                            <Link
                              to={`/challan/${challan.id}`}
                              className="p-1.5 rounded-lg bg-[var(--hover)] text-[var(--text-muted)] hover:bg-[var(--border)] hover:text-[var(--text)] transition-colors"
                              title="View & Print Challan"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Link>

                            {/* Edit */}
                            <Link
                              to={`/challan/${challan.id}/edit`}
                              className="p-1.5 rounded-lg bg-[var(--hover)] text-[var(--text-muted)] hover:bg-[var(--border)] hover:text-[var(--text)] transition-colors"
                              title="Edit Challan"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Link>

                            {/* Duplicate */}
                            <button
                              onClick={() => navigate(`/challans/new?duplicateFrom=${challan.id}`, { state: { duplicateData: challan } })}
                              className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/45 text-purple-600 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-500/25 dark:bg-purple-500/20 transition-colors cursor-pointer"
                              title="Duplicate Challan"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            {/* WhatsApp */}
                            <button
                              onClick={() => handleWhatsAppShare(challan)}
                              className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/45 text-emerald-600 dark:text-[#4ADE80] hover:bg-emerald-100 dark:hover:bg-emerald-900/45 dark:bg-emerald-500/20 transition-colors"
                              title="Share via WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>

                            {/* Email */}
                            <button
                              onClick={() => handleEmailShare(challan)}
                              className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-sky-100 dark:hover:bg-blue-900/50 transition-colors"
                              title="Share via Email"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete */}
                            <button
                              onClick={() => setChallanToDelete(challan)}
                              className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/45 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 dark:bg-rose-900/45 transition-colors"
                              title="Delete Challan"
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

            {/* Mobile Stacked Cards View */}
            <div className="md:hidden divide-y divide-[var(--border)]">
              {filteredChallans.map((challan) => {
                const itemCount = challan.delivery_challan_items?.length || 0;
                return (
                  <div key={challan.id} className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <Link to={`/challan/${challan.id}`} className="font-mono font-bold text-xs text-[var(--text)] hover:text-[var(--primary)]">
                        {challan.challan_no}
                      </Link>
                      <div className="flex items-center gap-1.5">
                        {getPurposeBadge(challan.purpose)}
                        {getStatusBadge(challan.status)}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="font-bold text-sm text-[var(--text)]">
                        {challan.clients?.name || 'Customer / Consignee'}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-3">
                        <span>Date: {formatDate(challan.challan_date)}</span>
                        {challan.vehicle_no && <span>Vehicle: {challan.vehicle_no}</span>}
                        <span>{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-[var(--border)]">
                      {challan.status !== 'converted' && (
                        <button
                          onClick={() => handleConvertToInvoice(challan)}
                          className="px-2.5 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-[#93C5FD] hover:bg-indigo-100 dark:hover:bg-indigo-500/30 dark:bg-indigo-500/20 transition-colors border border-indigo-200 dark:border-indigo-700/60 text-xs font-bold flex items-center gap-1 min-h-[44px]"
                          title="Convert to GST Invoice"
                        >
                          <FileCheck className="w-4 h-4" />
                          <span>Convert</span>
                        </button>
                      )}

                      <Link
                        to={`/challan/${challan.id}`}
                        className="p-2.5 rounded-lg bg-[var(--hover)] text-[var(--text-muted)] hover:bg-[var(--border)] hover:text-[var(--text)] transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                        title="View Challan"
                      >
                        <Eye className="w-4 h-4" />
                      </Link>

                      <Link
                        to={`/challan/${challan.id}/edit`}
                        className="p-2.5 rounded-lg bg-[var(--hover)] text-[var(--text-muted)] hover:bg-[var(--border)] hover:text-[var(--text)] transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                        title="Edit Challan"
                      >
                        <Pencil className="w-4 h-4" />
                      </Link>

                      <button
                        onClick={() => navigate(`/challans/new?duplicateFrom=${challan.id}`, { state: { duplicateData: challan } })}
                        className="p-2.5 rounded-lg bg-purple-50 dark:bg-purple-950/45 text-purple-600 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-500/25 dark:bg-purple-500/20 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                        title="Duplicate Challan"
                      >
                        <Copy className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleWhatsAppShare(challan)}
                        className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/45 text-emerald-600 dark:text-[#4ADE80] hover:bg-emerald-100 dark:hover:bg-emerald-900/45 dark:bg-emerald-500/20 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                        title="Share via WhatsApp"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleEmailShare(challan)}
                        className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-sky-100 dark:hover:bg-blue-900/50 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                        title="Share via Email"
                      >
                        <Mail className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => setChallanToDelete(challan)}
                        className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/45 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 dark:bg-rose-900/45 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                        title="Delete Challan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
        </div>

      </main>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {challanToDelete && (
          <div className="fixed inset-0 bg-black/55 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[var(--card-bg)] rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 border border-[var(--border)]"
            >
              <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/45 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text)] text-base">Delete Delivery Challan?</h3>
                  <p className="text-xs text-[var(--text-muted)] font-mono">{challanToDelete.challan_no}</p>
                </div>
              </div>

              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Are you sure you want to permanently delete this delivery challan and its dispatched item records? This action cannot be undone.
              </p>

              {deleteError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/45 border border-rose-200 dark:border-rose-800/70 rounded-xl text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {deleteError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setChallanToDelete(null)}
                  disabled={isDeleting}
                  className="px-4 py-2 rounded-xl bg-[var(--hover)] text-[var(--text-muted)] font-bold text-xs hover:bg-[var(--border)] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition-colors flex items-center gap-2 cursor-pointer"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <span>Confirm Delete</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Off-screen PDF generator for quick-share */}
      <QuickShareRenderer
        shareRequest={quickShareReq}
        onDone={() => {
          setQuickShareReq(null);
          setSharingKey(null);
        }}
      />

      {shareToast && (
        <div className="fixed bottom-4 right-4 z-50 bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-lg text-xs font-bold">
          {shareToast}
        </div>
      )}

      {/* Share Email Modal */}
      <ShareEmailModal
        isOpen={!!shareEmailData}
        onClose={() => setShareEmailData(null)}
        shareData={shareEmailData}
      />

    </div>
  );
}
