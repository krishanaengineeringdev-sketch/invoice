import { supabase } from '../lib/supabaseClient';

export const DEFAULT_GST_RATE = 18;

/**
 * Official list of Indian States and Union Territories with 2-digit GST State Codes.
 */
export const INDIAN_STATES = [
  { code: '01', name: 'Jammu and Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '25', name: 'Daman and Diu (Old)' },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman and Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
  { code: '97', name: 'Other Territory' }
];

export function normalizeStateCode(code) {
  const cleaned = String(code || '').trim();
  if (!cleaned) return '';
  return cleaned.length === 1 ? `0${cleaned}` : cleaned.slice(0, 2);
}

export function getStateByCode(code) {
  const norm = normalizeStateCode(code);
  if (!norm) return null;
  return INDIAN_STATES.find((s) => s.code === norm) || null;
}

/**
 * Extracts the 2-digit GST state code and state name from a GSTIN prefix.
 * Returns { code, name } if the prefix matches an official GST state code, else null.
 */
export function extractStateFromGstin(gstin) {
  const cleaned = String(gstin || '').trim().toUpperCase();
  if (cleaned.length < 2) return null;
  const prefix = cleaned.slice(0, 2);
  if (!/^[0-9]{2}$/.test(prefix)) return null;
  return getStateByCode(prefix);
}

/**
 * Extracts supplier state code from company_profile.gstin (first 2 digits).
 */
export function extractSupplierStateCode(companyProfile) {
  const gstin = String(companyProfile?.gstin || '').trim().toUpperCase();
  if (gstin.length >= 2 && /^[0-9]{2}/.test(gstin)) {
    return gstin.slice(0, 2);
  }
  return '';
}

/**
 * Fetches company_profile from Supabase for supplier GSTIN, email, and GST rate.
 */
export async function fetchSupplierCompanyProfile() {
  try {
    const { data, error } = await supabase
      .from('company_profile')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return null;
    }
    return data;
  } catch (err) {
    console.warn('Could not load company_profile:', err);
    return null;
  }
}

/**
 * Resolves GST tax type:
 * - Place of Supply code == Supplier state code -> 'cgst_sgst'
 * - Different -> 'igst'
 */
export function resolveTaxType(placeOfSupplyCode, supplierStateCode) {
  const pos = normalizeStateCode(placeOfSupplyCode);
  const sup = normalizeStateCode(supplierStateCode);
  if (!pos || !sup) return 'cgst_sgst';
  return pos === sup ? 'cgst_sgst' : 'igst';
}

/**
 * Calculates CGST, SGST, IGST, total tax, round-off, and grand total.
 * Supports rate as percentage (e.g. 18 for 18%).
 */
export function calculateGstBreakdown({
  subtotal = 0,
  gstRate = DEFAULT_GST_RATE,
  taxType = 'cgst_sgst'
}) {
  const taxable = Number(subtotal) || 0;
  const parsedRate = Number(gstRate);
  const ratePct = !isNaN(parsedRate) && parsedRate > 0 ? parsedRate : DEFAULT_GST_RATE;
  const halfRatePct = ratePct / 2;

  const isIgst = taxType === 'igst';
  const cgst = isIgst ? 0 : taxable * (halfRatePct / 100);
  const sgst = isIgst ? 0 : taxable * (halfRatePct / 100);
  const igst = isIgst ? taxable * (ratePct / 100) : 0;

  const totalTax = cgst + sgst + igst;
  const exactGrandTotal = taxable + totalTax;
  const grandTotal = Math.round(exactGrandTotal);
  const roundOff = grandTotal - exactGrandTotal;

  return {
    taxType: isIgst ? 'igst' : 'cgst_sgst',
    ratePct,
    halfRatePct,
    cgst,
    sgst,
    igst,
    totalTax,
    exactGrandTotal,
    grandTotal,
    roundOff
  };
}
