import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams, useLocation, Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { 
  Building2, 
  ArrowLeft, 
  Plus, 
  Trash2, 
  Save, 
  Truck, 
  UserCheck, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  Calendar,
  Sparkles,
  Boxes,
  Copy
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Navbar from './Navbar';
import BuyerPicker from './BuyerPicker';
import { saveBuyerToClients } from '../utils/buyerUtils';
import { syncChallanToDexie, getChallanFromDexie } from '../db/dexieDb';

// Indian Financial Year calculation helper (April 1 to March 31)
function getIndianFinancialYear(dateObj = new Date()) {
  const month = dateObj.getMonth();
  const year = dateObj.getFullYear();
  let startYear = year;
  let endYear = year + 1;

  if (month < 3) {
    startYear = year - 1;
    endYear = year;
  }

  const endYearShort = String(endYear).slice(-2);
  return `${startYear}-${endYearShort}`;
}

export default function CreateDeliveryChallanPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams(); // ID present in Edit mode
  const [searchParams] = useSearchParams();
  const duplicateFromId = searchParams.get('duplicateFrom');
  const [duplicateSourceNo, setDuplicateSourceNo] = useState(null);

  // Header Details State
  const [challanNo, setChallanNo] = useState('');
  const [challanDate, setChallanDate] = useState(new Date().toISOString().split('T')[0]);
  const [purpose, setPurpose] = useState('Job Work');
  const [status, setStatus] = useState('pending');

  // Buyer Details State
  const [clientId, setClientId] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [buyerGstin, setBuyerGstin] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [saveAsNewBuyer, setSaveAsNewBuyer] = useState(true);
  const [buyerOrderNo, setBuyerOrderNo] = useState('');
  const [buyerOrderDate, setBuyerOrderDate] = useState('');

  // Dispatch Details State
  const [vehicleNo, setVehicleNo] = useState('');
  const [dispatchThrough, setDispatchThrough] = useState('ROAD');
  const [destination, setDestination] = useState('COIMBATORE');

  // Materials Catalog State
  const [materialsCatalog, setMaterialsCatalog] = useState([]);
  const [clientsList, setClientsList] = useState([]);

  // Line Items State (no Rate, Disc%, Amount)
  const [items, setItems] = useState([
    {
      id: 1,
      mode: 'existing',
      selectedMaterialId: '',
      description: '',
      hsn_sac: '8302',
      quantity: 1,
      per: 'NOS',
      remarks: '',
    },
  ]);

  // Manual Total Quantity & Amount Override State
  const [totalManual, setTotalManual] = useState(false);
  const [totalText, setTotalText] = useState('');
  const [totalAmountLabel, setTotalAmountLabel] = useState('APPROXIMATE VALUE');
  const [totalAmountText, setTotalAmountText] = useState('');

  // Loading & Alert States
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [saveError, setSaveError] = useState(null);
  const [isSaved, setIsSaved] = useState(false);

  // Load Materials Catalog and Clients List on Mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [matRes, clientRes] = await Promise.all([
          supabase.from('materials').select('*').order('name', { ascending: true }),
          supabase.from('clients').select('*').order('name', { ascending: true })
        ]);

        if (matRes.data) setMaterialsCatalog(matRes.data);
        if (clientRes.data) setClientsList(clientRes.data);
      } catch (err) {
        console.warn('Error loading initial options:', err);
      }
    };
    fetchData();
  }, []);

  // Initialize: Edit Mode (load existing) OR New Mode (auto-generate Challan No: DC-1(2026-27))
  useEffect(() => {
    const initializeForm = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate('/login', { replace: true });
        return;
      }

      if (id) {
        // EDIT MODE
        setIsLoading(true);
        try {
          const { data, error } = await supabase
            .from('delivery_challans')
            .select('*, clients(*), delivery_challan_items(*)')
            .eq('id', id)
            .single();

          const dexieRecord = await getChallanFromDexie(id);
          let challanData = data;

          if (challanData) {
            if ((challanData.total_manual === undefined || challanData.total_manual === null) && dexieRecord) {
              challanData.total_manual = dexieRecord.total_manual;
              challanData.total_text = dexieRecord.total_text;
            }
            if ((challanData.total_amount_label === undefined || challanData.total_amount_label === null) && dexieRecord) {
              challanData.total_amount_label = dexieRecord.total_amount_label;
            }
            if ((challanData.total_amount_text === undefined || challanData.total_amount_text === null) && dexieRecord) {
              challanData.total_amount_text = dexieRecord.total_amount_text;
            }
          } else if (dexieRecord) {
            challanData = dexieRecord;
          }

          if (error && !challanData) {
            setSaveError('Failed to load requested delivery challan.');
          } else if (challanData) {
            setChallanNo(challanData.challan_no || '');
            setChallanDate(challanData.challan_date || new Date().toISOString().split('T')[0]);
            setPurpose(challanData.purpose || 'Job Work');
            setStatus(challanData.status || 'pending');
            setVehicleNo(challanData.vehicle_no || '');
            setBuyerOrderNo(challanData.buyer_order_no || '');
            setDispatchThrough(challanData.dispatch_through || 'ROAD');
            setDestination(challanData.destination || '');
            setClientId(challanData.client_id || '');
            setTotalManual(Boolean(challanData.total_manual));
            setTotalText(challanData.total_text || '');
            setTotalAmountLabel(challanData.total_amount_label || 'APPROXIMATE VALUE');
            setTotalAmountText(challanData.total_amount_text || '');

            if (challanData.clients) {
              setBuyerName(challanData.clients.name || '');
              setBuyerAddress(challanData.clients.address || '');
              setBuyerGstin(challanData.clients.gstin || '');
              setBuyerPhone(challanData.clients.phone || '');
              setBuyerEmail(challanData.clients.email || '');
            }

            if (challanData.delivery_challan_items && challanData.delivery_challan_items.length > 0) {
              setItems(
                challanData.delivery_challan_items.map((item, idx) => ({
                  id: item.id || idx + 1,
                  mode: 'new',
                  selectedMaterialId: '',
                  description: item.description || '',
                  hsn_sac: item.hsn_sac || '',
                  quantity: parseFloat(item.quantity) || 1,
                  per: item.per || 'NOS',
                  remarks: item.remarks || '',
                }))
              );
            }
          }
        } catch (err) {
          console.error('Error fetching delivery challan:', err);
          setSaveError('Error connecting to database.');
        } finally {
          setIsLoading(false);
        }
      } else {
        // NEW MODE: Auto-generate Challan Number: DC-1(2026-27)
        try {
          const fy = getIndianFinancialYear();
          const { data: latestChallans } = await supabase
            .from('delivery_challans')
            .select('challan_no')
            .order('created_at', { ascending: false })
            .limit(10);

          let nextSeq = 1;
          if (latestChallans && latestChallans.length > 0) {
            const matches = latestChallans
              .map((c) => {
                const m = c.challan_no?.match(/DC-(\d+)/i) || c.challan_no?.match(/(\d+)/);
                return m ? parseInt(m[1] || m[0], 10) : 0;
              })
              .filter(Boolean);
            if (matches.length > 0) {
              nextSeq = Math.max(...matches) + 1;
            }
          }
          setChallanNo(`DC-${nextSeq}(${fy})`);
        } catch (err) {
          console.error('Error auto-generating challan number:', err);
          const fy = getIndianFinancialYear();
          setChallanNo(`DC-1(${fy})`);
        }

        // Handle Duplicate Challan flow
        const dupState = location.state?.duplicateData;
        let srcChallan = dupState || null;
        if (!srcChallan && duplicateFromId) {
          try {
            const { data: fetchedSrc } = await supabase
              .from('delivery_challans')
              .select('*, clients(*), delivery_challan_items(*)')
              .eq('id', duplicateFromId)
              .single();
            const dexieSrc = await getChallanFromDexie(duplicateFromId);
            srcChallan = fetchedSrc || dexieSrc;
            if (srcChallan && !srcChallan.total_amount_label && dexieSrc?.total_amount_label) {
              srcChallan.total_amount_label = dexieSrc.total_amount_label;
            }
          } catch (dupErr) {
            console.warn('Error fetching source challan for duplicate:', dupErr);
          }
        }

        if (srcChallan) {
          setDuplicateSourceNo(srcChallan.challan_no || duplicateFromId);
          setChallanDate(new Date().toISOString().split('T')[0]);
          setStatus('pending');
          setBuyerOrderNo('');
          setPurpose(srcChallan.purpose || 'Job Work');
          setVehicleNo(srcChallan.vehicle_no || '');
          setDispatchThrough(srcChallan.dispatch_through || 'ROAD');
          setDestination(srcChallan.destination || 'COIMBATORE');
          setTotalManual(Boolean(srcChallan.total_manual));
          setTotalText(srcChallan.total_text || '');
          setTotalAmountLabel(srcChallan.total_amount_label || 'APPROXIMATE VALUE');
          setTotalAmountText(srcChallan.total_amount_text || '');

          if (srcChallan.client_id) setClientId(srcChallan.client_id);
          if (srcChallan.clients) {
            setBuyerName(srcChallan.clients.name || '');
            setBuyerAddress(srcChallan.clients.address || '');
            setBuyerGstin(srcChallan.clients.gstin || '');
            setBuyerPhone(srcChallan.clients.phone || '');
            setBuyerEmail(srcChallan.clients.email || '');
          }

          if (srcChallan.delivery_challan_items && srcChallan.delivery_challan_items.length > 0) {
            setItems(
              srcChallan.delivery_challan_items.map((item, idx) => ({
                id: idx + 1,
                mode: 'new',
                selectedMaterialId: '',
                description: item.description || '',
                hsn_sac: item.hsn_sac || '',
                quantity: parseFloat(item.quantity) || 1,
                per: item.per || 'NOS',
                remarks: item.remarks || '',
              }))
            );
          }
        }
      }
    };

    initializeForm();
  }, [id, duplicateFromId, location.state, navigate]);

  // Handle client selection from catalog
  const handleClientSelect = (e) => {
    const selectedId = e.target.value;
    setClientId(selectedId);
    if (!selectedId) return;

    const found = clientsList.find((c) => String(c.id) === String(selectedId));
    if (found) {
      setBuyerName(found.name || '');
      setBuyerAddress(found.address || '');
      setBuyerGstin(found.gstin || '');
      setBuyerEmail(found.email || '');
    }
  };

  // Line Item Handlers
  const handleToggleRowMode = (itemId, newMode) => {
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, mode: newMode } : item))
    );
  };

  const handleSelectMaterial = (itemId, materialId) => {
    const matched = materialsCatalog.find((m) => String(m.id) === String(materialId));

    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        if (!matched) {
          return {
            ...item,
            selectedMaterialId: '',
            description: '',
            hsn_sac: '8302',
          };
        }
        return {
          ...item,
          selectedMaterialId: materialId,
          description: matched.name,
          hsn_sac: matched.hsn_sac || '8302',
          per: (matched.default_unit || 'NOS').toUpperCase(),
        };
      })
    );
  };

  const handleItemChange = (itemId, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, [field]: value } : item))
    );
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: Date.now(),
        mode: 'existing',
        selectedMaterialId: '',
        description: '',
        hsn_sac: '8302',
        quantity: 1,
        per: 'NOS',
        remarks: '',
      },
    ]);
  };

  const handleRemoveItem = (itemId) => {
    if (items.length > 1) {
      setItems((prev) => prev.filter((item) => item.id !== itemId));
    }
  };

  // Item Unit & Auto Sum Calculations
  const validLineItems = items.filter(
    (item) => item.description && item.description.trim() && parseFloat(item.quantity) > 0
  );
  const lineUnits = validLineItems.map((it) => (it.per || 'NOS').trim().toUpperCase());
  const uniqueUnits = [...new Set(lineUnits)];
  const hasMixedUnits = uniqueUnits.length > 1;
  const singleUnit = uniqueUnits.length === 1 ? uniqueUnits[0] : (lineUnits[0] || 'NOS');
  const autoSumQty = items.reduce((acc, curr) => acc + (parseFloat(curr.quantity) || 0), 0);

  // Toggle Manual Total Override
  const handleToggleManualTotal = () => {
    const nextState = !totalManual;
    setTotalManual(nextState);
    if (nextState && !totalText.trim()) {
      if (hasMixedUnits) {
        // Group by unit to create a helpful starting string like "9 SET + 4 NOS"
        const qtyByUnit = {};
        validLineItems.forEach((it) => {
          const u = (it.per || 'NOS').trim().toUpperCase();
          const q = parseFloat(it.quantity) || 0;
          qtyByUnit[u] = (qtyByUnit[u] || 0) + q;
        });
        const grouped = Object.entries(qtyByUnit)
          .map(([u, q]) => `${q} ${u}`)
          .join(' + ');
        setTotalText(grouped || `${autoSumQty} NOS`);
      } else {
        setTotalText(`${autoSumQty} ${singleUnit || 'NOS'}`);
      }
    }
  };

  // Save Challan Handler
  const handleSaveChallan = async (andPreview = false) => {
    setValidationError('');
    setSaveError(null);

    if (!buyerName.trim()) {
      setValidationError('Buyer / Consignee Name is required.');
      return;
    }
    if (!challanNo.trim()) {
      setValidationError('Challan Number is required.');
      return;
    }

    if (validLineItems.length === 0) {
      setValidationError('Please add at least one line item with description and quantity > 0.');
      return;
    }

    setIsSaving(true);

    try {
      // 1. Resolve Client Record (use selected saved buyer, or save new buyer if checked)
      let resolvedClientId = clientId || null;
      if (!resolvedClientId && saveAsNewBuyer) {
        try {
          const clientData = await saveBuyerToClients(
            {
              name: buyerName.trim(),
              address: buyerAddress.trim(),
              gstin: buyerGstin.trim().toUpperCase(),
              phone: buyerPhone.trim(),
              email: buyerEmail.trim()
            },
            { mode: 'upsert' }
          );
          if (clientData?.id) {
            resolvedClientId = clientData.id;
          }
        } catch (clientErr) {
          console.warn('Could not auto-save buyer to clients:', clientErr.message);
        }
      }

      // 2. Prepare Delivery Challan Payload
      const challanPayload = {
        challan_no: challanNo.trim(),
        challan_date: challanDate,
        client_id: resolvedClientId || null,
        purpose: purpose,
        status: status,
        vehicle_no: vehicleNo.trim() || null,
        buyer_order_no: buyerOrderNo.trim() || null,
        dispatch_through: dispatchThrough.trim() || 'ROAD',
        destination: destination.trim() || 'COIMBATORE',
        total_manual: Boolean(totalManual),
        total_text: totalManual ? totalText.trim() : null,
        total_amount_label: totalAmountLabel.trim() || 'APPROXIMATE VALUE',
        total_amount_text: totalAmountText.trim() || null,
      };

      const stripMissingChallanCol = (err, obj) => {
        const msg = String(err?.message || '');
        if (err?.code === '42703' || err?.code === 'PGRST204' || msg.includes('schema cache') || msg.includes('does not exist')) {
          for (const col of ['total_manual', 'total_text', 'total_amount_label', 'total_amount_text']) {
            if (msg.includes(col) && Object.prototype.hasOwnProperty.call(obj, col)) {
              delete obj[col];
              return true;
            }
          }
          // Generic fallback if Postgres doesn't name the specific missing column in 42703
          delete obj.total_manual;
          delete obj.total_text;
          delete obj.total_amount_label;
          delete obj.total_amount_text;
          return true;
        }
        return false;
      };

      let savedChallanId = id;

      if (id) {
        // UPDATE MODE
        let workingPayload = { ...challanPayload };
        let updateErr = null;
        for (let attempt = 0; attempt < 5; attempt++) {
          const res = await supabase
            .from('delivery_challans')
            .update(workingPayload)
            .eq('id', id);
          updateErr = res.error;
          if (!updateErr || !stripMissingChallanCol(updateErr, workingPayload)) break;
        }

        if (updateErr) throw new Error(updateErr.message || 'Failed to update delivery challan.');

        // Delete previous items and reinsert
        await supabase
          .from('delivery_challan_items')
          .delete()
          .eq('challan_id', id);
      } else {
        // INSERT MODE
        let workingPayload = { ...challanPayload };
        let newChallan = null;
        let insertErr = null;
        for (let attempt = 0; attempt < 5; attempt++) {
          const res = await supabase
            .from('delivery_challans')
            .insert(workingPayload)
            .select()
            .single();
          newChallan = res.data;
          insertErr = res.error;
          if (!insertErr || !stripMissingChallanCol(insertErr, workingPayload)) break;
        }

        if (insertErr) throw new Error(insertErr.message || 'Failed to create delivery challan.');
        savedChallanId = newChallan.id;
      }

      // 3. Insert Delivery Challan Items
      const itemsPayload = validLineItems.map((item) => ({
        challan_id: savedChallanId,
        description: item.description.trim(),
        hsn_sac: item.hsn_sac ? item.hsn_sac.trim() : null,
        quantity: parseFloat(item.quantity) || 1,
        per: (item.per || 'NOS').toUpperCase(),
        remarks: item.remarks ? item.remarks.trim() : null,
      }));

      const { error: itemsErr } = await supabase
        .from('delivery_challan_items')
        .insert(itemsPayload);

      if (itemsErr) {
        throw new Error(itemsErr.message || 'Challan created, but failed to save line items.');
      }

      // 4. Sync through Dexie Local Database
      await syncChallanToDexie(
        { id: savedChallanId, ...challanPayload },
        itemsPayload
      );

      setIsSaved(true);

      if (andPreview) {
        navigate(`/challan/${savedChallanId}`);
      } else {
        setTimeout(() => {
          navigate('/challans');
        }, 1000);
      }
    } catch (err) {
      console.error('Error saving delivery challan:', err);
      setSaveError(err.message || 'Failed to save delivery challan.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--page-bg)] flex flex-col items-center justify-center p-6 text-[var(--text)]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--primary)] mb-3" />
        <span className="text-xs font-semibold text-[var(--text-muted)]">Loading Delivery Challan...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--page-bg)] flex flex-col font-sans text-[var(--text)] overflow-x-hidden">
      <Navbar activeTab="challans" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/challans"
              className="p-2.5 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[var(--card-bg)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--hover)] transition-colors shadow-xs"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-[var(--text)] font-heading">
                  {id ? 'Edit Delivery Challan' : 'Create Delivery Challan'}
                </h1>
                <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/15 text-[var(--primary)] text-[10px] font-bold border border-amber-200 dark:border-amber-700/60 uppercase">
                  Non-Tax Dispatch
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] font-medium">
                For Job Work, returnable material, or advance dispatch before final billing
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => handleSaveChallan(false)}
              disabled={isSaving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--navbar-bg)] hover:bg-gray-600 text-[var(--navbar-text)] text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-70"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-[var(--primary)]" />}
              <span>Save Challan</span>
            </button>

            <button
              type="button"
              onClick={() => handleSaveChallan(true)}
              disabled={isSaving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[#111827] text-xs font-bold transition-all shadow-sm hover:scale-[1.02] active:scale-95 cursor-pointer disabled:opacity-70"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
              <span>Save & Preview</span>
            </button>
          </div>
        </div>

        {/* Duplicate Banner */}
        {duplicateSourceNo && (
          <div className="bg-purple-50 dark:bg-purple-950/45 border border-purple-200 dark:border-purple-700/60 p-3.5 rounded-xl shadow-xs flex items-center gap-2.5 text-xs text-purple-900 dark:text-purple-200 font-semibold">
            <Copy className="w-4 h-4 text-purple-600 dark:text-purple-300 shrink-0" />
            <span>Duplicated from Delivery Challan <strong>{duplicateSourceNo}</strong>. Review and save.</span>
          </div>
        )}

        {/* Validation or Error Messages */}
        <AnimatePresence>
          {validationError && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="p-3 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-700/60 rounded-xl text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-[#FBBF24] shrink-0" />
              <span>{validationError}</span>
            </motion.div>
          )}

          {saveError && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="p-3 bg-rose-50 dark:bg-rose-950/45 border border-rose-200 dark:border-rose-800/70 rounded-xl text-xs font-semibold text-rose-900 dark:text-rose-200 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{saveError}</span>
            </motion.div>
          )}

          {isSaved && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="p-3 bg-emerald-50 dark:bg-emerald-950/45 border border-emerald-200 dark:border-emerald-800/70 rounded-xl text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#4ADE80] shrink-0" />
              <span>Delivery Challan saved successfully!</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Form Body */}
        <div className="space-y-6">

          {/* SECTION 1: Challan Meta & Dispatch Purpose */}
          <section className="bg-[var(--card-bg)] rounded-2xl p-6 shadow-xs border border-[var(--border)] space-y-4">
            <h3 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
              <FileText className="w-4 h-4 text-[var(--primary)]" /> 1. Challan & Dispatch Purpose
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[var(--text)] mb-1">
                  Challan No. <span className="text-rose-500 dark:text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={challanNo}
                  onChange={(e) => setChallanNo(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-mono font-bold text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                  placeholder="e.g. DC-1(2026-27)"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--text)] mb-1">
                  Challan Date <span className="text-rose-500 dark:text-rose-400">*</span>
                </label>
                <input
                  type="date"
                  value={challanDate}
                  onChange={(e) => setChallanDate(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-semibold text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--text)] mb-1">
                  Purpose of Dispatch <span className="text-rose-500 dark:text-rose-400">*</span>
                </label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-semibold text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none cursor-pointer"
                >
                  <option value="Job Work">Job Work</option>
                  <option value="Returnable">Returnable</option>
                  <option value="Sale on Approval">Sale on Approval</option>
                  <option value="Sample">Sample</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[var(--text)] mb-1">
                  Delivery Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-semibold text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none cursor-pointer"
                >
                  <option value="pending">Pending</option>
                  <option value="delivered">Delivered</option>
                  <option value="converted">Invoiced</option>
                </select>
              </div>
            </div>
          </section>

          {/* SECTION 2 & 3: Consignee & Dispatch Information */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* Consignee / Buyer Details */}
            <section className="bg-[var(--card-bg)] rounded-2xl p-6 shadow-xs border border-[var(--border)] space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
                <h3 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-[var(--primary)]" /> 2. Consignee / Buyer Details
                </h3>
              </div>

              <div className="space-y-3 text-xs">
                <BuyerPicker
                  label="Consignee / Company Name"
                  value={buyerName}
                  onChange={(val) => {
                    setBuyerName(val);
                    setClientId('');
                  }}
                  onSelectBuyer={(buyer) => {
                    setClientId(buyer.id || '');
                    setBuyerName(buyer.name || '');
                    setBuyerAddress(buyer.address || '');
                    setBuyerGstin((buyer.gstin || '').toUpperCase());
                    setBuyerPhone(buyer.phone || '');
                    setBuyerEmail(buyer.email || '');
                  }}
                  saveAsNew={saveAsNewBuyer}
                  onSaveAsNewChange={setSaveAsNewBuyer}
                  placeholder="Search saved buyers or type consignee name..."
                />

                <div>
                  <label className="block font-semibold text-[var(--text)] mb-1">
                    Delivery Address
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Enter site / delivery address"
                    value={buyerAddress}
                    onChange={(e) => setBuyerAddress(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--text)] mb-1">
                      GSTIN / UIN
                    </label>
                    <input
                      type="text"
                      maxLength={15}
                      placeholder="e.g. 33AIRPA0104B1ZN"
                      value={buyerGstin}
                      onChange={(e) => setBuyerGstin(e.target.value.toUpperCase())}
                      className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-mono text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none uppercase"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--text)] mb-1">
                      Buyer Phone
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. 98422 12345"
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--text)] mb-1">
                      Buyer Email
                    </label>
                    <input
                      type="email"
                      placeholder="buyer@company.com"
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--text)] mb-1">
                      Buyer Order No.
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. PO-7718"
                      value={buyerOrderNo}
                      onChange={(e) => setBuyerOrderNo(e.target.value)}
                      className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Transport & Dispatch Details */}
            <section className="bg-[var(--card-bg)] rounded-2xl p-6 shadow-xs border border-[var(--border)] space-y-4">
              <h3 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
                <Truck className="w-4 h-4 text-[var(--primary)]" /> 3. Transport & Vehicle Details
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-[var(--text)] mb-1">
                    Vehicle Number <span className="text-[var(--primary)] font-bold">(Key for Challans)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. TN 38 CD 1234 / Temp Reg"
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-mono font-bold text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--text)] mb-1">
                      Dispatched Through
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. ROAD / Transport Name"
                      value={dispatchThrough}
                      onChange={(e) => setDispatchThrough(e.target.value)}
                      className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--text)] mb-1">
                      Destination
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. COIMBATORE"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="p-3 bg-[var(--hover)] border border-[var(--border)] rounded-xl text-[11px] text-[var(--text-muted)] leading-relaxed">
                  <span className="font-bold text-[var(--text)] block mb-0.5">GST Rule 55 Delivery Challan:</span>
                  Dispatches without tax are valid for Job Work, goods sent on approval, demonstration, or internal transport.
                </div>
              </div>
            </section>

          </div>

          {/* SECTION 4: Line Items Table (Without Rate, Disc%, Amount) */}
          <section className="bg-[var(--card-bg)] rounded-2xl p-6 shadow-xs border border-[var(--border)] space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                  <Boxes className="w-4 h-4 text-[var(--primary)]" /> 4. Dispatched Line Items
                </h3>
                <span className="text-[10px] text-[var(--text-muted)] font-semibold">(Quantity only, no pricing/tax)</span>
              </div>
              <span className="text-[11px] text-[var(--text-muted)] font-bold">
                {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="bg-[var(--table-header-bg)] text-[var(--text-muted)] border-b border-[var(--border)] uppercase text-[10px] font-bold tracking-wider">
                  <tr>
                    <th className="px-3 py-3 text-center w-12">#</th>
                    <th className="px-4 py-3 min-w-[260px]">Description of Goods</th>
                    <th className="px-3 py-3 w-28 text-center">HSN/SAC</th>
                    <th className="px-3 py-3 w-28 text-center">Quantity</th>
                    <th className="px-3 py-3 w-24 text-center">Per</th>
                    <th className="px-3 py-3 min-w-[160px]">Remarks</th>
                    <th className="px-3 py-3 text-center w-12">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] bg-[var(--card-bg)]">
                  <AnimatePresence initial={false}>
                    {items.map((item, index) => (
                      <motion.tr
                        key={item.id}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.15 }}
                        className="hover:bg-[var(--hover)]/50"
                      >
                        {/* Sl No */}
                        <td className="px-3 py-3 text-center font-bold text-[var(--text-muted)]">
                          {index + 1}
                        </td>

                        {/* Description */}
                        <td className="px-4 py-2.5">
                          <div className="space-y-1.5">
                            {/* Mode Toggle Switch */}
                            <div className="inline-flex w-full sm:w-auto items-center p-0.5 bg-[var(--hover)] rounded-lg border border-[var(--border)]">
                              <button
                                type="button"
                                onClick={() => handleToggleRowMode(item.id, 'existing')}
                                className={`flex-1 sm:flex-initial px-2 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer text-center ${
                                  (item.mode || 'existing') === 'existing'
                                    ? 'bg-[var(--primary)] text-[#111827] shadow-xs'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                                }`}
                              >
                                Select Material
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleRowMode(item.id, 'new')}
                                className={`flex-1 sm:flex-initial px-2 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer text-center ${
                                  item.mode === 'new'
                                    ? 'bg-[var(--primary)] text-[#111827] shadow-xs'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                                }`}
                              >
                                Type New
                              </button>
                            </div>

                            {item.mode === 'new' ? (
                              <input
                                type="text"
                                placeholder="Enter goods description..."
                                value={item.description}
                                onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                                className="w-full px-3 py-1.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-lg font-medium text-[var(--text)] focus:ring-1 focus:ring-[var(--primary)] focus:outline-none"
                              />
                            ) : (
                              <select
                                value={item.selectedMaterialId || ''}
                                onChange={(e) => handleSelectMaterial(item.id, e.target.value)}
                                className="w-full px-3 py-1.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-lg font-semibold text-[var(--text)] focus:ring-1 focus:ring-[var(--primary)] focus:outline-none cursor-pointer"
                              >
                                <option value="">Select from Materials Catalog...</option>
                                {materialsCatalog.map((mat) => (
                                  <option key={mat.id} value={mat.id}>
                                    {mat.name} {mat.hsn_sac ? `(${mat.hsn_sac})` : ''}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </td>

                        {/* HSN/SAC */}
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="text"
                            placeholder="HSN"
                            value={item.hsn_sac}
                            onChange={(e) => handleItemChange(item.id, 'hsn_sac', e.target.value)}
                            className="w-full text-center px-2 py-1.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-lg font-mono font-bold text-[var(--text)] focus:ring-1 focus:ring-[var(--primary)] focus:outline-none"
                          />
                        </td>

                        {/* Quantity */}
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            value={item.quantity}
                            onChange={(e) => handleItemChange(item.id, 'quantity', e.target.value)}
                            className="w-full text-center px-2 py-1.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-lg font-mono font-bold text-[var(--text)] focus:ring-1 focus:ring-[var(--primary)] focus:outline-none"
                          />
                        </td>

                        {/* Per / Unit */}
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="text"
                            placeholder="Unit"
                            value={item.per}
                            onChange={(e) => handleItemChange(item.id, 'per', e.target.value.toUpperCase())}
                            className="w-full text-center px-2 py-1.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-lg font-bold text-[var(--text-muted)] focus:ring-1 focus:ring-[var(--primary)] focus:outline-none"
                          />
                        </td>

                        {/* Remarks */}
                        <td className="px-3 py-2.5">
                          <input
                            type="text"
                            placeholder="e.g. Returnable, Heat No 44"
                            value={item.remarks}
                            onChange={(e) => handleItemChange(item.id, 'remarks', e.target.value)}
                            className="w-full px-2 py-1.5 bg-[var(--card-bg)] border border-[var(--border)] rounded-lg text-[var(--text-muted)] focus:ring-1 focus:ring-[var(--primary)] focus:outline-none"
                          />
                        </td>

                        {/* Delete Row Action */}
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            disabled={items.length === 1}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              items.length === 1
                                ? 'text-[var(--text-muted)] cursor-not-allowed'
                                : 'text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/45 dark:bg-rose-950/45'
                            }`}
                            title="Remove row"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 pt-3 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[var(--hover)] hover:bg-[var(--border)] text-[var(--text)] text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[var(--primary)]" />
                <span>Add Another Item</span>
              </button>

              {/* Total Quantity & Manual Override Toggle */}
              <div className="flex flex-wrap items-center justify-end gap-3 bg-[var(--hover)] p-2.5 rounded-xl border border-[var(--border)]">
                {/* Small toggle for editing total manually */}
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={totalManual}
                    onChange={handleToggleManualTotal}
                    className="sr-only peer"
                  />
                  <div className="relative w-8 h-4.5 bg-[var(--border)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--card-bg)] after:border-[var(--border)] after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-[var(--primary)]"></div>
                  <span className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]">
                    Edit total manually
                  </span>
                </label>

                <div className="h-4 w-px bg-[var(--border)] hidden sm:block"></div>

                {/* Display Value: Manual Input vs Auto Sum */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[var(--text-muted)]">Total Quantity:</span>
                  {totalManual ? (
                    <input
                      type="text"
                      value={totalText}
                      onChange={(e) => setTotalText(e.target.value)}
                      placeholder="e.g. 9 SET or 9 SET + 4 NOS"
                      className="px-2.5 py-1 text-xs font-mono font-bold bg-[var(--card-bg)] border border-[var(--primary)] rounded-lg text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)]/35 focus:outline-none w-44 sm:w-56 shadow-2xs"
                      title="Type custom total quantity and unit"
                    />
                  ) : (
                    <span className="font-mono font-bold text-[var(--text)] text-xs sm:text-sm">
                      {hasMixedUnits ? (
                        <span className="text-amber-700 dark:text-[#FBBF24] bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-700/60 text-[11px] font-sans font-medium px-2 py-0.5 rounded">
                          Different units (leave unit blank or edit manually)
                        </span>
                      ) : (
                        `${autoSumQty} ${singleUnit || 'NOS'}`
                      )}
                    </span>
                  )}
                </div>

                <div className="h-4 w-px bg-[var(--border)] hidden sm:block"></div>

                {/* Manual Total Amount Label + Value */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-[var(--text-muted)] whitespace-nowrap">
                      Label:
                    </span>
                    <input
                      type="text"
                      value={totalAmountLabel}
                      onChange={(e) => setTotalAmountLabel(e.target.value)}
                      placeholder="APPROXIMATE VALUE"
                      className="px-2.5 py-1 text-xs font-bold uppercase bg-[var(--card-bg)] border border-[var(--border)] rounded-lg text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)]/35 focus:border-[var(--primary)] focus:outline-none w-40 shadow-2xs"
                      title="Label shown above the total amount value"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-[var(--text-muted)] whitespace-nowrap">
                      Total Amount:
                    </span>
                    <input
                      type="text"
                      value={totalAmountText}
                      onChange={(e) => setTotalAmountText(e.target.value)}
                      placeholder="e.g. RS 80000+18%GST"
                      className="px-2.5 py-1 text-xs font-mono font-bold bg-[var(--card-bg)] border border-[var(--border)] rounded-lg text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)]/35 focus:border-[var(--primary)] focus:outline-none w-44 sm:w-52 shadow-2xs"
                      title="Type manual total amount value (optional)"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

        </div>

        {/* Bottom Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-[var(--border)]">
          <Link
            to="/challans"
            className="w-full sm:w-auto inline-flex items-center justify-center text-center px-5 py-3 min-h-[44px] rounded-xl bg-[var(--card-bg)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] font-bold text-xs transition-colors"
          >
            Cancel
          </Link>

          <button
            type="button"
            onClick={() => handleSaveChallan(false)}
            disabled={isSaving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-6 py-3 min-h-[44px] rounded-xl bg-[var(--navbar-bg)] hover:bg-gray-600 text-[var(--navbar-text)] text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-70"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-[var(--primary)]" />}
            <span>Save Challan</span>
          </button>

          <button
            type="button"
            onClick={() => handleSaveChallan(true)}
            disabled={isSaving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-6 py-3 min-h-[44px] rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[#111827] text-xs font-bold transition-all shadow-sm hover:scale-[1.02] active:scale-95 cursor-pointer disabled:opacity-70"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
            <span>Save & Preview</span>
          </button>
        </div>

      </main>
    </div>
  );
}
