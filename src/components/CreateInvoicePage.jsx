import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams, useLocation, Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { 
  Building2, 
  ArrowLeft, 
  Plus, 
  Trash2, 
  Save, 
  Download, 
  FileText, 
  CheckCircle2, 
  Lock, 
  HelpCircle,
  Sparkles,
  ShieldCheck,
  Calendar,
  Truck,
  UserCheck,
  AlertCircle,
  Loader2,
  Copy,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { numberToWords } from '../utils/numberToWords';
import { saveBuyerToClients } from '../utils/buyerUtils';
import {
  DEFAULT_GST_RATE,
  fetchSupplierCompanyProfile,
  extractSupplierStateCode,
  extractStateFromGstin,
  getStateByCode,
  resolveTaxType,
  calculateGstBreakdown,
  normalizeStateCode
} from '../utils/gstUtils';
import BuyerPicker from './BuyerPicker';
import StateDropdown from './StateDropdown';

// Indian Financial Year calculation helper (April 1 to March 31)
function getIndianFinancialYear(dateObj = new Date()) {
  const month = dateObj.getMonth(); // 0-indexed: 0=Jan, 3=April
  const year = dateObj.getFullYear();
  let startYear = year;
  let endYear = year + 1;

  if (month < 3) {
    // January, February, March belong to previous financial year
    startYear = year - 1;
    endYear = year;
  }

  const endYearShort = String(endYear).slice(-2);
  return `${startYear}-${endYearShort}`;
}

import Navbar from './Navbar';

export default function CreateInvoicePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams(); // ID present when editing or viewing an existing invoice
  const [searchParams] = useSearchParams();
  const challanId = searchParams.get('challanId');
  const duplicateFromId = searchParams.get('duplicateFrom');

  // Source Challan tracking for Conversion flow
  const [sourceChallan, setSourceChallan] = useState(null);

  // Source Invoice tracking for Duplication flow
  const [duplicateSourceNo, setDuplicateSourceNo] = useState(null);
  const [isLoadingDuplicate, setIsLoadingDuplicate] = useState(false);
  const [duplicateError, setDuplicateError] = useState(null);

  // Header Details State
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  const [deliveryNote, setDeliveryNote] = useState('DN-8829/2026');
  const [paymentTerms, setPaymentTerms] = useState('30 Days Net');
  const [supplierRef, setSupplierRef] = useState('');
  const [otherRef, setOtherRef] = useState('');

  // Buyer Details State
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [buyerGstin, setBuyerGstin] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [saveAsNewBuyer, setSaveAsNewBuyer] = useState(true);
  const [placeOfSupplyCode, setPlaceOfSupplyCode] = useState('');
  const [placeOfSupplyName, setPlaceOfSupplyName] = useState('');
  const [hasManualPlaceOfSupply, setHasManualPlaceOfSupply] = useState(false);
  const [supplierStateCode, setSupplierStateCode] = useState('');
  const [gstRate, setGstRate] = useState(DEFAULT_GST_RATE);
  const [buyerOrderNo, setBuyerOrderNo] = useState('');
  const [buyerOrderDate, setBuyerOrderDate] = useState('');

  // Dispatch Details State
  const [dispatchDocNo, setDispatchDocNo] = useState('');
  const [deliveryNoteDate, setDeliveryNoteDate] = useState('');
  const [dispatchThrough, setDispatchThrough] = useState('');
  const [destination, setDestination] = useState('');

  // Materials Catalog State for line item auto-fill
  const [materialsCatalog, setMaterialsCatalog] = useState([]);

  // Dynamic Line Items State
  const [items, setItems] = useState([
    {
      id: 1,
      mode: 'existing',
      selectedMaterialId: '',
      description: '',
      hsn: '73090090',
      quantity: 1,
      rate: 0,
      per: 'Nos',
      discount: 0,
      amount: 0,
    },
  ]);

  // Load Materials Catalog on Mount
  useEffect(() => {
    const fetchCatalog = async () => {
      try {
        const { data, error } = await supabase
          .from('materials')
          .select('*')
          .order('name', { ascending: true });

        if (!error && data) {
          setMaterialsCatalog(data);
        } else {
          setMaterialsCatalog([]);
        }
      } catch (err) {
        console.warn('Notice loading materials catalog:', err);
        setMaterialsCatalog([]);
      }
    };
    fetchCatalog();

    const loadSupplierProfile = async () => {
      const profile = await fetchSupplierCompanyProfile();
      if (profile) {
        const supCode = extractSupplierStateCode(profile);
        if (supCode) setSupplierStateCode(supCode);
        const profileRate = Number(profile.gst_rate);
        if (!isNaN(profileRate) && profileRate > 0) {
          setGstRate(profileRate);
        }
      }
    };
    loadSupplierProfile();
  }, []);

  // Calculations & Save States
  const [subtotal, setSubtotal] = useState(0);
  const [cgst, setCgst] = useState(0);
  const [sgst, setSgst] = useState(0);
  const [igst, setIgst] = useState(0);
  const [totalTax, setTotalTax] = useState(0);
  const [roundOff, setRoundOff] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);
  
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [validationError, setValidationError] = useState('');

  // Helper to prefill form with duplicated invoice data
  const applyDuplicateData = (sourceData) => {
    if (!sourceData) return;

    // 1. Copy buyer details (snapshot fields first, fallback to joined clients)
    const cName = sourceData.buyer_name || sourceData.clients?.name || sourceData.client_name || '';
    const cAddr = sourceData.buyer_address || sourceData.clients?.address || '';
    const cGstin = sourceData.buyer_gstin || sourceData.clients?.gstin || '';
    if (cName) setBuyerName(cName);
    if (cAddr) setBuyerAddress(cAddr);
    if (cGstin) setBuyerGstin(cGstin);
    if (sourceData.clients?.phone) setBuyerPhone(sourceData.clients.phone);
    if (sourceData.clients?.email) setBuyerEmail(sourceData.clients.email);
    if (sourceData.client_id) setSelectedClientId(sourceData.client_id);

    // Copy Place of Supply (fallback to buyer state / GSTIN)
    const derivedFromGstin = extractStateFromGstin(cGstin);
    const posCode = normalizeStateCode(sourceData.place_of_supply_code)
      || normalizeStateCode(sourceData.clients?.state_code)
      || derivedFromGstin?.code
      || '';
    const posName = sourceData.place_of_supply_name
      || sourceData.clients?.state_name
      || getStateByCode(posCode)?.name
      || derivedFromGstin?.name
      || '';
    setPlaceOfSupplyCode(posCode);
    setPlaceOfSupplyName(posName);
    setHasManualPlaceOfSupply(Boolean(posCode));

    // 2. Copy payment mode, dispatch through, destination
    if (sourceData.payment_mode) setPaymentTerms(sourceData.payment_mode);
    if (sourceData.dispatch_through) setDispatchThrough(sourceData.dispatch_through);
    if (sourceData.destination) setDestination(sourceData.destination);

    // 3. Reset dates to today
    const today = new Date().toISOString().split('T')[0];
    setInvoiceDate(today);
    setDeliveryNoteDate(today);

    // 4. Clear Buyer's Order No., Dispatch Document No., Other Reference
    // Prefill Supplier's Ref with the duplicate source reference so it persists in the database & invoice preview
    setBuyerOrderNo('');
    setBuyerOrderDate('');
    setDispatchDocNo('');
    setSupplierRef(sourceData.invoice_no ? `Duplicated from Invoice ${sourceData.invoice_no}` : '');
    setOtherRef('');

    // 5. Copy all line items: description, HSN/SAC, quantity, rate, per, discount %
    if (sourceData.invoice_items && sourceData.invoice_items.length > 0) {
      setItems(sourceData.invoice_items.map((it, idx) => {
        const qty = it.quantity !== undefined && it.quantity !== null ? it.quantity : 1;
        const rate = it.rate !== undefined && it.rate !== null ? it.rate : 0;
        const disc = it.discount !== undefined && it.discount !== null ? it.discount : 0;
        const qtyNum = parseFloat(qty);
        const rateNum = parseFloat(rate);
        const discNum = parseFloat(disc);
        const safeQty = !isNaN(qtyNum) && qtyNum >= 0 ? qtyNum : 0;
        const safeRate = !isNaN(rateNum) && rateNum >= 0 ? rateNum : 0;
        const safeDisc = !isNaN(discNum) ? Math.max(0, Math.min(100, discNum)) : 0;
        const calcAmt = safeQty * safeRate * (1 - safeDisc / 100);

        return {
          id: idx + 1,
          mode: 'manual',
          selectedMaterialId: '',
          description: it.description || '',
          hsn: it.hsn_sac || it.hsn || '73090090',
          quantity: qty,
          rate: rate,
          per: it.per || 'Nos',
          discount: disc,
          amount: calcAmt
        };
      }));
    }

    // 6. Record source invoice number for the banner
    if (sourceData.invoice_no) {
      setDuplicateSourceNo(sourceData.invoice_no);
    }
  };

  // Effect to load existing invoice (EDIT mode) OR prefill from Delivery Challan OR auto-generate invoice_no (NEW mode)
  useEffect(() => {
    const initializeForm = async () => {
      if (id) {
        // EDIT / VIEW Mode: Keep existing invoice number and pre-fill form fields from Supabase
        try {
          const { data: existingData, error: loadErr } = await supabase
            .from('invoices')
            .select('*, clients(*), invoice_items(*)')
            .eq('id', id)
            .single();

          if (existingData) {
            if (existingData.invoice_no) setInvoiceNo(existingData.invoice_no);
            if (existingData.invoice_date) setInvoiceDate(existingData.invoice_date);
            if (existingData.payment_mode) setPaymentTerms(existingData.payment_mode);
            if (existingData.supplier_ref) setSupplierRef(existingData.supplier_ref);
            if (existingData.buyer_order_no) setBuyerOrderNo(existingData.buyer_order_no);
            if (existingData.buyer_order_date) setBuyerOrderDate(existingData.buyer_order_date);
            if (existingData.dispatch_doc_no) setDispatchDocNo(existingData.dispatch_doc_no);
            if (existingData.delivery_note_date) setDeliveryNoteDate(existingData.delivery_note_date);
            if (existingData.dispatch_through) setDispatchThrough(existingData.dispatch_through);
            if (existingData.destination) setDestination(existingData.destination);

            if (existingData.client_id) setSelectedClientId(existingData.client_id);
            const cName = existingData.buyer_name || existingData.clients?.name || existingData.client_name || buyerName;
            const cAddr = existingData.buyer_address || existingData.clients?.address || '';
            const cGstin = existingData.buyer_gstin || existingData.clients?.gstin || '';
            setBuyerName(cName);
            if (cAddr) setBuyerAddress(cAddr);
            if (cGstin) setBuyerGstin(cGstin);
            if (existingData.clients?.phone) setBuyerPhone(existingData.clients.phone);
            if (existingData.clients?.email) setBuyerEmail(existingData.clients.email);

            const derivedFromGstin = extractStateFromGstin(cGstin);
            const posCode = normalizeStateCode(existingData.place_of_supply_code)
              || normalizeStateCode(existingData.clients?.state_code)
              || derivedFromGstin?.code
              || '';
            const posName = existingData.place_of_supply_name
              || existingData.clients?.state_name
              || getStateByCode(posCode)?.name
              || derivedFromGstin?.name
              || '';
            if (posCode) {
              setPlaceOfSupplyCode(posCode);
              setPlaceOfSupplyName(posName);
              setHasManualPlaceOfSupply(true);
            }

            if (existingData.invoice_items && existingData.invoice_items.length > 0) {
              setItems(existingData.invoice_items.map((it, idx) => {
                const qty = it.quantity !== undefined && it.quantity !== null ? it.quantity : 1;
                const rate = it.rate !== undefined && it.rate !== null ? it.rate : 0;
                const disc = it.discount !== undefined && it.discount !== null ? it.discount : 0;
                const qtyNum = parseFloat(qty);
                const rateNum = parseFloat(rate);
                const discNum = parseFloat(disc);
                const safeQty = !isNaN(qtyNum) && qtyNum >= 0 ? qtyNum : 0;
                const safeRate = !isNaN(rateNum) && rateNum >= 0 ? rateNum : 0;
                const safeDisc = !isNaN(discNum) ? Math.max(0, Math.min(100, discNum)) : 0;
                const calcAmt = safeQty * safeRate * (1 - safeDisc / 100);

                return {
                  id: it.id || idx + 1,
                  description: it.description || '',
                  hsn: it.hsn_sac || '73090090',
                  quantity: qty,
                  rate: rate,
                  per: it.per || 'Nos',
                  discount: disc,
                  amount: it.amount !== undefined && it.amount !== null && Number(it.amount) !== 0 ? Number(it.amount) : calcAmt
                };
              }));
            }
          }
        } catch (err) {
          console.error('Error fetching existing invoice for edit:', err);
        }
      } else {
        // NEW Mode: Auto-generate incremented invoice_no
        try {
          const { data: latestInvoices, error: fetchErr } = await supabase
            .from('invoices')
            .select('invoice_no')
            .order('created_at', { ascending: false })
            .limit(1);

          if (fetchErr) throw fetchErr;

          let nextSeq = 1;
          if (latestInvoices && latestInvoices.length > 0 && latestInvoices[0]?.invoice_no) {
            const latestNo = latestInvoices[0].invoice_no;
            const match = latestNo.match(/^(\d+)/) || latestNo.match(/(\d+)/);
            if (match) {
              nextSeq = parseInt(match[0], 10) + 1;
            }
          }

          const fy = getIndianFinancialYear();
          const autoInvoiceNo = `${nextSeq}(${fy})`;
          setInvoiceNo(autoInvoiceNo);
        } catch (err) {
          console.error('Error auto-generating invoice number:', err);
          const fy = getIndianFinancialYear();
          setInvoiceNo(`1(${fy})`);
        }

        // PREFILL FROM DELIVERY CHALLAN (Conversion Flow)
        if (challanId) {
          try {
            const { data: challanData, error: chErr } = await supabase
              .from('delivery_challans')
              .select('*, clients(*), delivery_challan_items(*)')
              .eq('id', challanId)
              .single();

            if (chErr) {
              console.error('Error fetching source delivery challan:', chErr);
            } else if (challanData) {
              setSourceChallan(challanData);

              const cName = challanData.clients?.name || challanData.client_name || '';
              if (cName) setBuyerName(cName);
              if (challanData.clients?.address) setBuyerAddress(challanData.clients.address);
              if (challanData.clients?.gstin) setBuyerGstin(challanData.clients.gstin);
              if (challanData.clients?.email) setBuyerEmail(challanData.clients.email);

              if (challanData.buyer_order_no) setBuyerOrderNo(challanData.buyer_order_no);
              if (challanData.dispatch_through) setDispatchThrough(challanData.dispatch_through);
              if (challanData.destination) setDestination(challanData.destination);
              if (challanData.challan_no) {
                setSupplierRef(`DC: ${challanData.challan_no}`);
                setDeliveryNote(challanData.challan_no);
              }

              if (challanData.delivery_challan_items && challanData.delivery_challan_items.length > 0) {
                setItems(challanData.delivery_challan_items.map((it, idx) => ({
                  id: idx + 1,
                  mode: 'manual',
                  selectedMaterialId: '',
                  description: it.description || '',
                  hsn: it.hsn_sac || '8302',
                  quantity: it.quantity !== undefined && it.quantity !== null ? Number(it.quantity) : 1,
                  rate: 0,
                  per: it.per || 'NOS',
                  discount: 0,
                  amount: 0
                })));
              }
            }
          } catch (err) {
            console.error('Error pre-filling invoice from delivery challan:', err);
          }
        }

        // PREFILL FROM DUPLICATE INVOICE (Duplication Flow)
        const duplicateStateData = location.state?.duplicateData;
        if (duplicateStateData) {
          applyDuplicateData(duplicateStateData);
        } else if (duplicateFromId) {
          setIsLoadingDuplicate(true);
          try {
            const { data: sourceData, error: srcErr } = await supabase
              .from('invoices')
              .select('*, clients(*), invoice_items(*)')
              .eq('id', duplicateFromId)
              .single();

            if (srcErr || !sourceData) {
              console.error('Error fetching source invoice for duplication:', srcErr);
              setDuplicateError(srcErr?.message || 'Source invoice could not be found for duplication.');
            } else {
              applyDuplicateData(sourceData);
            }
          } catch (err) {
            console.error('Exception fetching source invoice for duplication:', err);
            setDuplicateError('Failed to fetch source invoice. Please check your network connection.');
          } finally {
            setIsLoadingDuplicate(false);
          }
        }
      }
    };

    initializeForm();
  }, [id, challanId, duplicateFromId, location.state]);

  // Row Amount & Invoice Totals Calculations
  const computeRowAmount = (qtyVal, rateVal, discVal) => {
    const qty = parseFloat(qtyVal);
    const rate = parseFloat(rateVal);
    const disc = parseFloat(discVal);

    const safeQty = !isNaN(qty) && qty >= 0 ? qty : 0;
    const safeRate = !isNaN(rate) && rate >= 0 ? rate : 0;
    const safeDisc = !isNaN(disc) ? Math.max(0, Math.min(100, disc)) : 0;

    return safeQty * safeRate * (1 - safeDisc / 100);
  };

  const activeTaxType = resolveTaxType(placeOfSupplyCode, supplierStateCode);

  // Recalculate Totals on line items, Place of Supply, or Supplier State update
  useEffect(() => {
    let currentSubtotal = 0;
    items.forEach((item) => {
      const amt =
        typeof item.amount === 'number' && !isNaN(item.amount)
          ? item.amount
          : computeRowAmount(item.quantity, item.rate, item.discount);
      currentSubtotal += amt;
    });

    const breakdown = calculateGstBreakdown({
      subtotal: currentSubtotal,
      gstRate,
      taxType: activeTaxType
    });

    setSubtotal(currentSubtotal);
    setCgst(breakdown.cgst);
    setSgst(breakdown.sgst);
    setIgst(breakdown.igst);
    setTotalTax(breakdown.totalTax);
    setRoundOff(breakdown.roundOff);
    setGrandTotal(breakdown.grandTotal);
  }, [items, activeTaxType, gstRate]);

  // Line Item Handlers
  const handleToggleRowMode = (itemId, newMode) => {
    setItems((prevItems) =>
      prevItems.map((item) => (item.id === itemId ? { ...item, mode: newMode } : item))
    );
  };

  const handleSelectMaterial = (itemId, materialId) => {
    const matched = materialsCatalog.find((m) => String(m.id) === String(materialId));

    setItems((prevItems) =>
      prevItems.map((item) => {
        if (item.id !== itemId) return item;

        if (!matched) {
          return {
            ...item,
            selectedMaterialId: '',
            description: '',
            hsn: '73090090',
            rate: 0,
            amount: 0,
          };
        }

        const newRate = matched.default_rate !== undefined && matched.default_rate !== null ? matched.default_rate : 0;
        const newHsn = matched.hsn_sac || '73090090';
        const newPer = matched.default_unit || 'Nos';

        const newAmount = computeRowAmount(item.quantity, newRate, item.discount);

        return {
          ...item,
          selectedMaterialId: materialId,
          description: matched.name,
          hsn: newHsn,
          rate: newRate,
          per: newPer,
          amount: newAmount,
        };
      })
    );
  };

  const handleItemChange = (itemId, field, value) => {
    setItems((prevItems) =>
      prevItems.map((item) => {
        if (item.id !== itemId) return item;

        let newValue = value;

        // Validation for Disc % field (0-100, prevent malformed entries like '012')
        if (field === 'discount') {
          if (value === '' || value === undefined || value === null) {
            newValue = '';
          } else {
            const parsedDisc = parseFloat(value);
            if (isNaN(parsedDisc)) {
              newValue = '';
            } else {
              const clampedDisc = Math.max(0, Math.min(100, parsedDisc));
              if (
                typeof value === 'string' &&
                value.length > 1 &&
                value.startsWith('0') &&
                !value.startsWith('0.')
              ) {
                newValue = clampedDisc;
              } else {
                newValue = clampedDisc > 100 ? 100 : (clampedDisc < 0 ? 0 : value);
              }
            }
          }
        }

        const updatedItem = { ...item, [field]: newValue };

        // Immediately recalculate this row's amount on every change
        const newAmount = computeRowAmount(
          updatedItem.quantity,
          updatedItem.rate,
          updatedItem.discount
        );

        return {
          ...updatedItem,
          amount: newAmount,
        };
      })
    );
  };

  const handleAddItem = () => {
    const newItem = {
      id: Date.now(),
      mode: 'existing',
      selectedMaterialId: '',
      description: '',
      hsn: '73090090',
      quantity: 1,
      rate: 0,
      per: 'Nos',
      discount: 0,
      amount: 0,
    };
    setItems((prevItems) => [...prevItems, newItem]);
  };

  const handleRemoveItem = (itemId) => {
    if (items.length > 1) {
      setItems((prevItems) => prevItems.filter((item) => item.id !== itemId));
    }
  };

  // Supabase Save (CREATE vs EDIT mode router)
  const saveInvoiceToSupabase = async (isPrintAfterSave = false) => {
    setValidationError('');
    setSaveError(null);

    // Client-side Validation
    if (!buyerName.trim()) {
      setValidationError('Buyer Name is required before saving.');
      return false;
    }

    if (!invoiceNo.trim()) {
      setValidationError('Invoice No. is required before saving.');
      return false;
    }

    const validItems = items.filter(
      (item) => item.description.trim() && parseFloat(item.quantity) > 0
    );

    if (validItems.length === 0) {
      setValidationError('Please provide at least one valid line item with a description and quantity > 0.');
      return false;
    }

    setIsSaving(true);

    try {
      // Step 1: Resolve client_id without mutating an already-selected saved buyer
      let resolvedClientId = selectedClientId || null;
      if (!resolvedClientId && saveAsNewBuyer) {
        try {
          const clientData = await saveBuyerToClients(
            {
              name: buyerName.trim(),
              address: buyerAddress.trim(),
              gstin: buyerGstin.trim().toUpperCase(),
              state_code: placeOfSupplyCode,
              state_name: placeOfSupplyName,
              phone: buyerPhone.trim(),
              email: buyerEmail.trim()
            },
            { mode: 'upsert' }
          );
          if (clientData?.id) {
            resolvedClientId = clientData.id;
          }
        } catch (clientSaveErr) {
          console.warn('Could not auto-save buyer to clients:', clientSaveErr.message);
        }
      }

      // Snapshot buyer fields directly on the invoice row so later edits to the buyer master don't alter saved invoices
      const invoicePayload = {
        invoice_no: invoiceNo.trim(),
        invoice_date: invoiceDate,
        client_id: resolvedClientId,
        buyer_name: buyerName.trim(),
        buyer_address: buyerAddress.trim(),
        buyer_gstin: buyerGstin.trim().toUpperCase(),
        buyer_order_no: buyerOrderNo,
        buyer_order_date: buyerOrderDate || null,
        dispatch_doc_no: dispatchDocNo,
        delivery_note_date: deliveryNoteDate || null,
        dispatch_through: dispatchThrough,
        destination: destination,
        payment_mode: paymentTerms,
        supplier_ref: supplierRef,
        tax_type: activeTaxType,
        cgst_amount: cgst,
        sgst_amount: sgst,
        igst_amount: igst,
        place_of_supply_code: placeOfSupplyCode || null,
        place_of_supply_name: placeOfSupplyName || null,
        rounded_off: roundOff,
        total_amount: grandTotal,
        status: 'pending'
      };

      const activeChallanId = sourceChallan?.id || challanId;
      if (activeChallanId) {
        invoicePayload.challan_id = activeChallanId;
      }

      let targetInvoiceId = id;

      const stripMissingInvoiceCol = (err, payloadObj) => {
        const msg = String(err?.message || '');
        if (err?.code === '42703' || err?.code === 'PGRST204' || msg.includes('schema cache') || msg.includes('does not exist')) {
          for (const col of [
            'challan_id',
            'buyer_name',
            'buyer_address',
            'buyer_gstin',
            'tax_type',
            'igst_amount',
            'place_of_supply_code',
            'place_of_supply_name'
          ]) {
            if (msg.includes(col) && Object.prototype.hasOwnProperty.call(payloadObj, col)) {
              delete payloadObj[col];
              return true;
            }
          }
        }
        return false;
      };

      if (id) {
        // EDIT MODE: Update existing invoice using .eq('id', id)
        let workingPayload = { ...invoicePayload };
        let updateErr = null;
        for (let attempt = 0; attempt < 9; attempt++) {
          const res = await supabase
            .from('invoices')
            .update(workingPayload)
            .eq('id', id);
          updateErr = res.error;
          if (!updateErr || !stripMissingInvoiceCol(updateErr, workingPayload)) break;
        }

        if (updateErr) {
          console.error('Invoice update error:', updateErr);
          throw new Error(updateErr.message || 'Failed to update invoice in Supabase.');
        }

        // Delete previous line items first for this invoice_id
        const { error: deleteErr } = await supabase
          .from('invoice_items')
          .delete()
          .eq('invoice_id', id);

        if (deleteErr) {
          console.warn('Line items delete notice during edit:', deleteErr.message);
        }
      } else {
        // CREATE MODE: Insert new invoice record
        let workingPayload = { ...invoicePayload };
        let invoiceData = null;
        let insertErr = null;
        for (let attempt = 0; attempt < 9; attempt++) {
          const res = await supabase
            .from('invoices')
            .insert(workingPayload)
            .select()
            .single();
          invoiceData = res.data;
          insertErr = res.error;
          if (!insertErr || !stripMissingInvoiceCol(insertErr, workingPayload)) break;
        }

        if (insertErr) {
          console.error('Invoice insert error:', insertErr);
          throw new Error(insertErr.message || 'Failed to save new invoice to Supabase.');
        }

        if (invoiceData && invoiceData.id) {
          targetInvoiceId = invoiceData.id;
        }

        // Update source Delivery Challan status to 'converted'
        if (activeChallanId) {
          try {
            await supabase
              .from('delivery_challans')
              .update({ status: 'converted' })
              .eq('id', activeChallanId);
          } catch (statusErr) {
            console.warn('Notice updating delivery challan status:', statusErr);
          }
        }
      }

      // Insert updated line items into invoice_items table
      if (targetInvoiceId) {
        const lineItemsArray = validItems.map((item) => ({
          invoice_id: targetInvoiceId,
          description: item.description.trim(),
          hsn_sac: item.hsn,
          quantity: parseFloat(item.quantity) || 0,
          rate: parseFloat(item.rate) || 0,
          per: item.per,
          discount: parseFloat(item.discount) || 0,
          amount: parseFloat(item.amount) || 0
        }));

        const { error: itemsErr } = await supabase
          .from('invoice_items')
          .insert(lineItemsArray);

        if (itemsErr) {
          console.warn('Invoice items insert notice:', itemsErr.message);
        }
      }

      setIsSaved(true);
      setIsSaving(false);

      if (isPrintAfterSave) {
        window.print();
      }

      // Redirect to Invoice History on success
      setTimeout(() => {
        navigate('/invoices');
      }, 1200);

      return true;
    } catch (err) {
      console.error('Invoice save exception:', err);
      setIsSaving(false);
      setSaveError(err.message || 'Error saving/updating invoice. All form inputs have been preserved.');
      return false;
    }
  };

  const handleSaveDraft = () => {
    saveInvoiceToSupabase(false);
  };

  const handleDownloadPdf = () => {
    saveInvoiceToSupabase(true);
  };

  if (isLoadingDuplicate) {
    return (
      <div className="min-h-screen bg-[var(--page-bg)] flex flex-col items-center justify-center p-6 text-[var(--text)]">
        <div className="flex items-center gap-3 mb-3">
          <img src="/logo.png" alt="Krishna Engineering" className="w-10 h-10 object-contain rounded-xl shadow-md bg-[var(--card-bg)] p-0.5" />
          <span className="font-bold text-lg text-[var(--text)]">Krishna Engineering</span>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-muted)]">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--primary)]" />
          <span>Loading invoice to duplicate...</span>
        </div>
      </div>
    );
  }

  if (duplicateError) {
    return (
      <div className="min-h-screen bg-[var(--page-bg)] flex flex-col font-sans">
        <Navbar activeTab="create" />
        <main className="flex-1 max-w-lg w-full mx-auto px-4 py-16 flex flex-col items-center justify-center text-center">
          <div className="bg-[var(--card-bg)] p-8 rounded-2xl shadow-xl border border-[var(--border)] w-full space-y-4">
            <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/45 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto border border-rose-200 dark:border-rose-800/70">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-[var(--text)]">Failed to Duplicate Invoice</h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">{duplicateError}</p>
            <div className="pt-2 flex justify-center gap-3">
              <Link
                to="/invoices"
                className="px-4 py-2 rounded-xl bg-[var(--navbar-bg)] hover:bg-gray-600 text-[var(--navbar-text)] text-xs font-bold transition-colors"
              >
                Back to Invoices
              </Link>
              <Link
                to="/invoice/new"
                className="px-4 py-2 rounded-xl bg-[var(--hover)] hover:bg-[var(--border)] text-[var(--text-muted)] text-xs font-bold transition-colors"
              >
                Create Blank Invoice
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen bg-[var(--page-bg)] text-[var(--text)] flex flex-col font-sans pb-16 overflow-x-hidden"
    >
      
      {/* Responsive Top Navbar */}
      <Navbar activeTab="create" />

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Duplicate Invoice Notification Banner */}
        {duplicateSourceNo && (
          <div className="bg-purple-50 dark:bg-purple-950/45 border border-purple-200 dark:border-purple-700/60 p-4 rounded-xl shadow-xs flex items-center justify-between text-xs text-purple-900 dark:text-purple-200 font-semibold print:hidden animate-fade-in">
            <div className="flex items-center gap-2.5">
              <Copy className="w-5 h-5 text-purple-600 dark:text-purple-300 shrink-0" />
              <div>
                <span className="font-bold text-purple-950">
                  Duplicated from Invoice {duplicateSourceNo}. Review and save.
                </span>
                <span className="block text-[11px] text-purple-700 dark:text-purple-300 font-normal mt-0.5">
                  Buyer details, payment terms, dispatch settings, and line items have been copied. A new sequential invoice number and today's date have been assigned.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDuplicateSourceNo(null)}
              className="text-purple-700 dark:text-purple-300 hover:text-purple-900 dark:hover:text-purple-100 dark:text-purple-200 font-bold ml-2 text-xs cursor-pointer p-1 rounded-lg hover:bg-purple-100 dark:hover:bg-purple-500/25 dark:bg-purple-500/20 transition-colors"
              title="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Challan Conversion Banner */}
        {sourceChallan && (
          <div className="bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-700/60 p-4 rounded-xl shadow-xs flex items-center justify-between text-xs text-indigo-900 dark:text-[#93C5FD] font-semibold print:hidden animate-fade-in">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-300 shrink-0" />
              <div>
                <span className="font-bold text-indigo-950">Converting from Delivery Challan: {sourceChallan.challan_no}</span>
                <span className="block text-[11px] text-indigo-700 dark:text-[#93C5FD] font-normal">
                  Buyer details and {sourceChallan.delivery_challan_items?.length || 0} line items pre-filled for {sourceChallan.purpose || 'goods movement'}. Please enter the Rate (₹) and Discount (%) to generate GST totals.
                </span>
              </div>
            </div>
          </div>
        )}
        
        {/* Validation Error Alert Banner */}
        {validationError && (
          <div className="bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-700/60 p-4 rounded-xl shadow-xs flex items-center justify-between text-xs text-amber-900 dark:text-amber-200 font-semibold animate-shake print:hidden">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-[#FBBF24] shrink-0" />
              <span>{validationError}</span>
            </div>
            <button 
              onClick={() => setValidationError('')} 
              className="text-amber-700 dark:text-[#FBBF24] hover:text-amber-900 dark:hover:text-amber-200 dark:text-amber-200 font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Supabase Save Error Alert Banner */}
        {saveError && (
          <div className="bg-rose-50 dark:bg-rose-950/45 border border-rose-200 dark:border-rose-800/70 p-4 rounded-xl shadow-xs flex items-center justify-between text-xs text-rose-900 dark:text-rose-200 font-semibold animate-shake print:hidden">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{saveError}</span>
            </div>
            <button 
              onClick={() => setSaveError(null)} 
              className="text-rose-700 dark:text-rose-300 hover:text-rose-900 dark:hover:text-rose-100 dark:text-rose-200 font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Success Alert Banner */}
        {isSaved && (
          <div className="bg-emerald-500 text-white px-5 py-3 rounded-xl shadow-md flex items-center justify-between animate-fade-in print:hidden">
            <div className="flex items-center gap-2 text-sm font-bold">
              <CheckCircle2 className="w-5 h-5" />
              <span>{id ? 'GST Tax Invoice Updated Successfully!' : 'GST Tax Invoice Saved to Supabase & History Updated!'}</span>
            </div>
            <span className="text-xs opacity-80">Invoice No: {invoiceNo}</span>
          </div>
        )}

        {/* Invoice Title Card */}
        <div className="bg-[var(--card-bg)] rounded-2xl p-6 shadow-xs border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-[var(--primary)] flex items-center justify-center border border-amber-200 dark:border-amber-700/60/60 dark:border-amber-500/30">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--primary)]" /> GSTIN: 33AKDPD9814C1ZN
              </div>
              <h2 className="text-2xl font-bold text-[var(--text)] font-heading">
                TAX INVOICE {id ? `(Edit Mode)` : ''}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto bg-[var(--hover)] px-4 py-2 rounded-xl border border-[var(--border)]">
            <span className="text-xs text-[var(--text-muted)] font-bold">INVOICE NO:</span>
            <span className="text-sm font-bold font-mono text-[var(--text)]">{invoiceNo || 'Pending'}</span>
          </div>
        </div>

        {/* SECTION 1: Header Metadata Grid */}
        <section className="bg-[var(--card-bg)] rounded-2xl p-6 shadow-xs border border-[var(--border)] space-y-4">
          <h3 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
            <Calendar className="w-4 h-4 text-[var(--primary)]" /> 1. Header & Reference Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            
            {/* Invoice No (Pre-filled FY Format, Editable) */}
            <div>
              <label className="block font-semibold text-[var(--text)] mb-1">
                Invoice No. <span className="text-rose-500 dark:text-rose-400">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. 42(2026-27)"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-mono font-bold text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
              />
            </div>

            {/* Date */}
            <div>
              <label className="block font-semibold text-[var(--text)] mb-1">
                Invoice Date <span className="text-rose-500 dark:text-rose-400">*</span>
              </label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
              />
            </div>

            {/* Delivery Note */}
            <div>
              <label className="block font-semibold text-[var(--text)] mb-1">
                Delivery Note
              </label>
              <input
                type="text"
                placeholder="e.g. DN-8829/2026"
                value={deliveryNote}
                onChange={(e) => setDeliveryNote(e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
              />
            </div>

            {/* Mode / Terms of Payment */}
            <div>
              <label className="block font-semibold text-[var(--text)] mb-1">
                Mode / Terms of Payment
              </label>
              <select
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none cursor-pointer"
              >
                <option value="30 Days Net">30 Days Net</option>
                <option value="Immediate / Cash">Immediate / Cash</option>
                <option value="50% Advance Balance on Dispatch">50% Advance Balance on Dispatch</option>
                <option value="Against Delivery">Against Delivery</option>
              </select>
            </div>

            {/* Supplier's Ref */}
            <div>
              <label className="block font-semibold text-[var(--text)] mb-1">
                Supplier's Ref.
              </label>
              <input
                type="text"
                placeholder="e.g. KE/QUO/2026/412"
                value={supplierRef}
                onChange={(e) => setSupplierRef(e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
              />
            </div>

            {/* Other Reference */}
            <div>
              <label className="block font-semibold text-[var(--text)] mb-1">
                Other Reference
              </label>
              <input
                type="text"
                placeholder="e.g. PO-88491-REV2"
                value={otherRef}
                onChange={(e) => setOtherRef(e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
              />
            </div>

          </div>
        </section>

        {/* SECTION 2 & 3: Buyer & Dispatch Details (Two Columns Grid) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Buyer Details Card */}
          <section className="bg-[var(--card-bg)] rounded-2xl p-6 shadow-xs border border-[var(--border)] space-y-4">
            <h3 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
              <UserCheck className="w-4 h-4 text-[var(--primary)]" /> 2. Buyer (Billed To) Details
            </h3>

            <div className="space-y-3 text-xs">
              <BuyerPicker
                label="Buyer Name"
                value={buyerName}
                onChange={(val) => {
                  setBuyerName(val);
                  setSelectedClientId(null);
                }}
                onSelectBuyer={(buyer) => {
                  setSelectedClientId(buyer.id || null);
                  setBuyerName(buyer.name || '');
                  setBuyerAddress(buyer.address || '');
                  const upperGstin = (buyer.gstin || '').toUpperCase();
                  setBuyerGstin(upperGstin);
                  setBuyerPhone(buyer.phone || '');
                  setBuyerEmail(buyer.email || '');

                  // Pre-fill Place of Supply from buyer's saved state or GSTIN
                  const derived = extractStateFromGstin(upperGstin);
                  const bCode = normalizeStateCode(buyer.state_code) || derived?.code || '';
                  const bName = buyer.state_name || getStateByCode(bCode)?.name || derived?.name || '';
                  setPlaceOfSupplyCode(bCode);
                  setPlaceOfSupplyName(bName);
                  setHasManualPlaceOfSupply(false);
                }}
                saveAsNew={saveAsNewBuyer}
                onSaveAsNewChange={setSaveAsNewBuyer}
                placeholder="Search saved buyers or type new name..."
              />

              <div>
                <label className="block font-semibold text-[var(--text)] mb-1">
                  Billing Address <span className="text-rose-500 dark:text-rose-400">*</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Full billing address with Pincode"
                  value={buyerAddress}
                  onChange={(e) => setBuyerAddress(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--text)] mb-1">
                    GSTIN / UIN
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="24AAAAA0000A1Z5"
                    value={buyerGstin}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setBuyerGstin(val);
                      if (!hasManualPlaceOfSupply) {
                        const extracted = extractStateFromGstin(val);
                        if (extracted) {
                          setPlaceOfSupplyCode(extracted.code);
                          setPlaceOfSupplyName(extracted.name);
                        }
                      }
                    }}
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

                <div>
                  <label className="block font-semibold text-[var(--text)] mb-1">
                    Buyer Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="buyer@company.com"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Place of Supply */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-[var(--text)]">
                    Place of Supply (Delivery State)
                  </label>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      activeTaxType === 'igst'
                        ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-700/60'
                        : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-[#4ADE80] border border-emerald-200 dark:border-emerald-800/70'
                    }`}
                  >
                    {activeTaxType === 'igst' ? 'Inter-state: IGST' : 'Intra-state: CGST + SGST'}
                  </span>
                </div>
                <StateDropdown
                  valueCode={placeOfSupplyCode}
                  valueName={placeOfSupplyName}
                  onChange={(st) => {
                    setPlaceOfSupplyCode(st.code);
                    setPlaceOfSupplyName(st.name);
                    setHasManualPlaceOfSupply(true);
                  }}
                  placeholder={
                    !buyerGstin.trim()
                      ? 'Unregistered buyer — pick Place of Supply state...'
                      : 'Select Place of Supply state...'
                  }
                />
              </div>

                <div>
                  <label className="block font-semibold text-[var(--text)] mb-1">
                    Buyer's Order No.
                  </label>
                  <input
                    type="text"
                    placeholder="PO Number"
                    value={buyerOrderNo}
                    onChange={(e) => setBuyerOrderNo(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[var(--text)] mb-1">
                    Order Date
                  </label>
                  <input
                    type="date"
                    value={buyerOrderDate}
                    onChange={(e) => setBuyerOrderDate(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>

            </section>

          {/* Dispatch Details Card */}
          <section className="bg-[var(--card-bg)] rounded-2xl p-6 shadow-xs border border-[var(--border)] space-y-4">
            <h3 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
              <Truck className="w-4 h-4 text-[var(--primary)]" /> 3. Dispatch & Transport Details
            </h3>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--text)] mb-1">
                    Dispatch Document No. (LR)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. LR-994182"
                    value={dispatchDocNo}
                    onChange={(e) => setDispatchDocNo(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[var(--text)] mb-1">
                    Delivery Note Date
                  </label>
                  <input
                    type="date"
                    value={deliveryNoteDate}
                    onChange={(e) => setDeliveryNoteDate(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--text)] mb-1">
                  Dispatched Through
                </label>
                <input
                  type="text"
                  placeholder="e.g. VRL Logistics Transport"
                  value={dispatchThrough}
                  onChange={(e) => setDispatchThrough(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--text)] mb-1">
                  Destination / Delivery Site
                </label>
                <input
                  type="text"
                  placeholder="e.g. Hazira Works, Surat, Gujarat"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl font-medium text-[var(--text)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none"
                />
              </div>
            </div>
          </section>

        </div>

        {/* SECTION 4: Dynamic Line Items Table */}
        <section className="bg-[var(--card-bg)] rounded-2xl p-6 shadow-xs border border-[var(--border)] space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
            <h3 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[var(--primary)]" /> 4. Particulars of Goods & Services
            </h3>
            <span className="text-[11px] text-[var(--text-muted)]">
              {items.length} {items.length === 1 ? 'item' : 'items'} added
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
            <table className="w-full min-w-[750px] text-left text-xs">
              <thead className="bg-[var(--table-header-bg)] text-[var(--text-muted)] border-b border-[var(--border)] uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-3 py-3 text-center w-12">Sl No.</th>
                  <th className="px-4 py-3 min-w-[240px]">Description of Goods</th>
                  <th className="px-3 py-3 w-28">HSN/SAC</th>
                  <th className="px-3 py-3 w-24 text-center">Quantity</th>
                  <th className="px-3 py-3 w-28 text-right">Rate (₹)</th>
                  <th className="px-3 py-3 w-20 text-center">Per</th>
                  <th className="px-3 py-3 w-20 text-center">Disc %</th>
                  <th className="px-4 py-3 w-32 text-right">Amount (₹)</th>
                  <th className="px-3 py-3 text-center w-12">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] bg-[var(--card-bg)]">
                <AnimatePresence initial={false}>
                  {items.map((item, index) => (
                    <motion.tr 
                      key={item.id} 
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2, ease: "easeInOut" }}
                      className="hover:bg-[var(--hover)] transition-colors"
                    >
                      
                      {/* Sl No. */}
                      <td className="px-3 py-3 text-center font-bold text-[var(--text-muted)]">
                        {index + 1}
                      </td>

                      {/* Description of Goods */}
                      <td className="px-3 py-2.5">
                        <div className="space-y-1.5">
                          
                          {/* Mode Toggle Switch: Select Existing vs Type New */}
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
                              Select Existing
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

                          {/* Mode 1: Select Existing Dropdown */}
                          {(item.mode || 'existing') === 'existing' ? (
                            <div className="space-y-1">
                              <select
                                value={item.selectedMaterialId || ''}
                                onChange={(e) => handleSelectMaterial(item.id, e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-[var(--hover)] border border-[var(--border)] rounded-lg text-xs font-semibold text-[var(--text)] focus:bg-[var(--card-bg)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none cursor-pointer transition-colors duration-150"
                              >
                                <option value="">-- Choose Material from Catalog --</option>
                                {materialsCatalog.map((mat) => (
                                  <option key={mat.id} value={mat.id}>
                                    {mat.name} ({mat.hsn_sac ? `HSN: ${mat.hsn_sac}, ` : ''}₹{mat.default_rate} / {mat.default_unit})
                                  </option>
                                ))}
                              </select>
                              {item.description && (
                                <textarea
                                  rows={2}
                                  placeholder="Edit selected description..."
                                  value={item.description}
                                  onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                                  className="w-full px-2.5 py-1.5 bg-[var(--hover)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text)] focus:bg-[var(--card-bg)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none resize-none transition-colors duration-150"
                                />
                              )}
                            </div>
                          ) : (
                            /* Mode 2: Type New Free Text */
                            <textarea
                              rows={2}
                              placeholder="Enter custom item name & specifications..."
                              value={item.description}
                              onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-[var(--hover)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text)] focus:bg-[var(--card-bg)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none resize-none transition-colors duration-150"
                            />
                          )}

                        </div>
                      </td>

                      {/* HSN/SAC */}
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          placeholder="73090090"
                          value={item.hsn}
                          onChange={(e) => handleItemChange(item.id, 'hsn', e.target.value)}
                          className="w-full px-2 py-1.5 bg-[var(--hover)] border border-[var(--border)] rounded-lg text-xs font-mono text-[var(--text)] text-center focus:bg-[var(--card-bg)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none transition-colors duration-150"
                        />
                      </td>

                      {/* Quantity */}
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(item.id, 'quantity', e.target.value)}
                          className="w-full px-2 py-1.5 bg-[var(--hover)] border border-[var(--border)] rounded-lg text-xs font-bold text-[var(--text)] text-center focus:bg-[var(--card-bg)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none transition-colors duration-150"
                        />
                      </td>

                      {/* Rate */}
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.rate}
                          onChange={(e) => handleItemChange(item.id, 'rate', e.target.value)}
                          className="w-full px-2 py-1.5 bg-[var(--hover)] border border-[var(--border)] rounded-lg text-xs font-mono font-bold text-[var(--text)] text-right focus:bg-[var(--card-bg)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none transition-colors duration-150"
                        />
                      </td>

                      {/* Per */}
                      <td className="px-2 py-2">
                        <select
                          value={item.per}
                          onChange={(e) => handleItemChange(item.id, 'per', e.target.value)}
                          className="w-full px-1.5 py-1.5 bg-[var(--hover)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] text-center focus:bg-[var(--card-bg)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none cursor-pointer transition-colors duration-150"
                        >
                          <option value="Nos">Nos</option>
                          <option value="Sets">Sets</option>
                          <option value="MT">MT</option>
                          <option value="Kgs">Kgs</option>
                          <option value="Mtr">Mtr</option>
                          <option value="Hrs">Hrs</option>
                        </select>
                      </td>

                      {/* Disc % */}
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={item.discount}
                          onChange={(e) => handleItemChange(item.id, 'discount', e.target.value)}
                          className="w-full px-2 py-1.5 bg-[var(--hover)] border border-[var(--border)] rounded-lg text-xs font-mono text-[var(--text)] text-center focus:bg-[var(--card-bg)] focus:ring-2 focus:ring-[var(--primary)] focus:outline-none transition-colors duration-150"
                        />
                      </td>

                      {/* Amount (Calculated) */}
                      <td className="px-4 py-3 text-right font-mono font-bold text-[var(--text)]">
                        ₹ {item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Action Remove */}
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          disabled={items.length === 1}
                          className={`p-1.5 rounded-lg transition-all duration-150 active:scale-90 ${
                            items.length === 1
                              ? 'text-[var(--text-muted)] cursor-not-allowed'
                              : 'text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/45 dark:bg-rose-950/45 cursor-pointer'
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

          {/* Add Row Button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleAddItem}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--hover)] hover:bg-[var(--navbar-bg)] text-[var(--text-muted)] hover:text-white font-bold text-xs transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer border border-[var(--border)]"
            >
              <Plus className="w-4 h-4" />
              <span>Add Row</span>
            </button>
          </div>
        </section>

        {/* SECTION 5 & 6: Read-only Text Boxes (Words) & Right-Aligned Totals Box */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column: Read-Only Text Boxes in Words & Bank Details */}
          <div className="lg:col-span-7 space-y-4">
            
            {/* Amount Chargeable in Words */}
            <div className="bg-[var(--card-bg)] rounded-2xl p-4 shadow-xs border border-[var(--border)] space-y-1.5">
              <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[var(--primary)]" /> Amount Chargeable in Words
              </label>
              <div className="bg-[var(--hover)] p-3 rounded-xl border border-[var(--border)] font-bold text-xs text-[var(--text)] leading-relaxed">
                {numberToWords(grandTotal)}
              </div>
            </div>

            {/* Tax Amount in Words */}
            <div className="bg-[var(--card-bg)] rounded-2xl p-4 shadow-xs border border-[var(--border)] space-y-1.5">
              <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[var(--primary)]" /> Tax Amount in Words (18% Total GST)
              </label>
              <div className="bg-[var(--hover)] p-3 rounded-xl border border-[var(--border)] font-semibold text-xs text-[var(--text-muted)] leading-relaxed">
                {numberToWords(totalTax)}
              </div>
            </div>

            {/* Bank Payment Details */}
            <div className="bg-[var(--card-bg)] rounded-2xl p-4 shadow-xs border border-[var(--border)] text-xs space-y-2">
              <h4 className="font-bold text-[var(--text)] font-heading flex items-center gap-1.5">
                Company Bank Details for RTGS/NEFT:
              </h4>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-[var(--text-muted)] font-medium bg-[var(--hover)] p-3 rounded-xl">
                <div>Bank: <span className="font-bold text-[var(--text)]">State Bank of India</span></div>
                <div>Branch: <span className="font-bold text-[var(--text)]">Industrial Estate Vadodara</span></div>
                <div>A/C No: <span className="font-mono font-bold text-[var(--text)]">389920104829</span></div>
                <div>IFSC: <span className="font-mono font-bold text-[var(--text)]">SBIN0004128</span></div>
              </div>
            </div>

          </div>

          {/* Right Column: Visually Distinct Totals Section */}
          <div className="lg:col-span-5">
            <div className="bg-[var(--navbar-bg)] text-[var(--navbar-text)] rounded-2xl p-6 shadow-md border border-[var(--border)] space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <h3 className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider">
                  Tax & Calculation Summary
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTaxType === 'igst'
                      ? 'bg-indigo-500/30 text-indigo-200 border border-indigo-400/40'
                      : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                  }`}
                >
                  {activeTaxType === 'igst' ? 'Inter-state: IGST' : 'Intra-state: CGST + SGST'}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                
                {/* Taxable Subtotal */}
                <div className="flex justify-between items-center text-gray-200">
                  <span>Taxable Value (Subtotal)</span>
                  <span className="font-mono font-semibold text-white">
                    ₹ {subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                {activeTaxType === 'igst' ? (
                  /* IGST */
                  <div className="flex justify-between items-center text-gray-200">
                    <span>Integrated Tax (IGST @ {gstRate}%)</span>
                    <span className="font-mono font-semibold text-white">
                      ₹ {igst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                ) : (
                  <>
                    {/* CGST */}
                    <div className="flex justify-between items-center text-gray-200">
                      <span>Central Tax (CGST @ {gstRate / 2}%)</span>
                      <span className="font-mono font-semibold text-white">
                        ₹ {cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    {/* SGST */}
                    <div className="flex justify-between items-center text-gray-200">
                      <span>State Tax (SGST @ {gstRate / 2}%)</span>
                      <span className="font-mono font-semibold text-white">
                        ₹ {sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </>
                )}

                {/* Total Tax Amount */}
                <div className="flex justify-between items-center text-gray-300 pt-1 border-t border-white/10 text-[11px]">
                  <span>Total Tax Amount ({gstRate}%)</span>
                  <span className="font-mono font-semibold text-gray-100">
                    ₹ {totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                {/* Round Off */}
                <div className="flex justify-between items-center text-gray-300 text-[11px]">
                  <span>Round-off Adjustment</span>
                  <span className="font-mono">
                    {roundOff >= 0 ? '+' : ''}{roundOff.toFixed(2)}
                  </span>
                </div>

                {/* Grand Total */}
                <div className="pt-3 border-t-2 border-[var(--primary)] flex justify-between items-end">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider font-bold text-[var(--primary)]">
                      Grand Total (INR)
                    </span>
                    <span className="text-[10px] text-gray-300">Inclusive of all GST taxes</span>
                  </div>
                  <div className="text-2xl font-extrabold font-mono text-[var(--primary)] font-heading">
                    ₹ {grandTotal.toLocaleString('en-IN')}
                  </div>
                </div>

              </div>
            </div>
          </div>

        </div>

        {/* SECTION 7: Declaration & Signature Block */}
        <section className="bg-[var(--card-bg)] rounded-2xl p-6 shadow-xs border border-[var(--border)]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
            
            {/* Declaration Terms */}
            <div className="text-[11px] text-[var(--text-muted)] space-y-1.5 border-l-2 border-[var(--border)] pl-3 py-1">
              <h4 className="font-bold text-[var(--text)] text-xs uppercase tracking-wider">
                Declaration & Terms:
              </h4>
              <p>1. We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.</p>
              <p>2. Goods once sold will not be taken back or exchanged.</p>
              <p>3. Interest @ 18% p.a. will be levied if invoice is not settled within stipulated payment terms.</p>
              <p>4. Subject to Coimbatore / Tamil Nadu Jurisdiction only.</p>
            </div>

            {/* Signature Block (Bottom-Right Bordered Box) */}
            <div className="border-2 border-dashed border-[var(--border)] rounded-xl p-4 bg-[var(--hover)] text-center space-y-3 md:w-80 md:ml-auto">
              <div className="text-xs font-bold text-[var(--text)] uppercase tracking-wider">
                For KRISHNA ENGINEERING
              </div>

              {/* Scanned Stamp/Signature Placeholder Image Area */}
              <div className="h-20 bg-[var(--card-bg)] rounded-lg border border-[var(--border)] flex flex-col items-center justify-center relative overflow-hidden group">
                <div className="w-12 h-12 rounded-full border-2 border-[var(--border)]/40 flex items-center justify-center text-[var(--text-muted)] rotate-[-12deg] opacity-70">
                  <div className="text-[8px] font-bold text-center leading-tight">
                    KRISHNA<br />ENGG<br />STAMP
                  </div>
                </div>
                <span className="text-[9px] text-[var(--text-muted)] font-mono mt-1">Digital Stamp & Sign</span>
              </div>

              <div className="text-[11px] font-bold text-[var(--text-muted)] border-t border-[var(--border)] pt-1">
                Authorised Signatory
              </div>
            </div>

          </div>
        </section>

        {/* SECTION 8: Bottom Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-4 pt-4 border-t border-[var(--border)] print:hidden">
          
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={isSaving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] rounded-xl border-2 border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--navbar-bg)] hover:text-white font-bold text-xs transition-all duration-200 cursor-pointer shadow-2xs disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[var(--text-muted)]" />
                <span>{id ? 'Updating...' : 'Saving...'}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{id ? 'Update Invoice' : 'Save Draft'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isSaving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 min-h-[44px] rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[#111827] font-extrabold text-xs shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[var(--text)]" />
                <span>Saving & Downloading...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </>
            )}
          </button>

        </div>

      </main>

      {/* Footer */}
      <footer className="bg-[var(--card-bg)] border-t border-[var(--border)] py-4 mt-auto print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-xs text-[var(--text-muted)]">
          © {new Date().getFullYear()} Krishna Engineering · Tax Invoice Generator Compliant with GST Act 2017
        </div>
      </footer>

    </motion.div>
  );
}
