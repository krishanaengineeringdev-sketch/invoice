import { supabase } from '../lib/supabaseClient';
import { extractStateFromGstin, normalizeStateCode, getStateByCode } from './gstUtils';

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

/**
 * Validates and normalizes an Indian GSTIN.
 * Blank or "UNREGISTERED" is treated as unregistered (valid).
 */
export function validateGstin(rawGstin) {
  const cleaned = String(rawGstin || '').trim().toUpperCase();
  if (!cleaned || cleaned === 'UNREGISTERED') {
    return { valid: true, value: '' };
  }
  if (!GSTIN_REGEX.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'GSTIN must be 15 characters matching Indian GST format (e.g. 33AKDPD9814C1ZN).'
    };
  }
  return { valid: true, value: cleaned };
}

export function formatGstinDisplay(gstin) {
  const cleaned = String(gstin || '').trim().toUpperCase();
  return cleaned || 'UNREGISTERED';
}

export function isDuplicateBuyerError(err) {
  if (!err) return false;
  const msg = String(err.message || err.details || '').toLowerCase();
  return (
    err.code === '23505' ||
    err.status === 409 ||
    msg.includes('duplicate') ||
    msg.includes('unique constraint') ||
    msg.includes('409')
  );
}

/**
 * Strips any optional column that does not exist in the Postgres `clients` table yet
 * (e.g., phone, email, notes) so the app never crashes on schema mismatch.
 */
function extractMissingColumn(err) {
  if (!err) return null;
  const msg = String(err.message || '');
  if (err.code === '42703' || err.code === 'PGRST204' || msg.includes('schema cache') || msg.includes('does not exist')) {
    const optionalCols = ['phone', 'email', 'notes', 'state_code', 'state_name'];
    for (const col of optionalCols) {
      if (msg.includes(`'${col}'`) || msg.includes(`"${col}"`) || msg.includes(`.${col}`) || msg.includes(` ${col} `)) {
        return col;
      }
    }
  }
  return null;
}

/**
 * Saves a buyer to the Supabase `clients` table.
 * - mode 'create': checks for existing buyer with same name (case-insensitive) and uses upsert with onConflict: 'name',
 *   returning a friendly 'Buyer already exists' error on conflict/409.
 * - mode 'edit': updates the existing row by id.
 * - mode 'upsert': upserts by name (used when saving an invoice/quotation/challan).
 */
export async function saveBuyerToClients(rawBuyer, { mode = 'upsert', editingId = null } = {}) {
  const name = String(rawBuyer.name || '').trim();
  const address = String(rawBuyer.address || '').trim();
  const gstinCheck = validateGstin(rawBuyer.gstin);
  if (!name) {
    throw new Error('Buyer Name is required.');
  }
  if (!gstinCheck.valid) {
    throw new Error(gstinCheck.error);
  }

  const basePayload = {
    name,
    address,
    gstin: gstinCheck.value
  };

  if (rawBuyer.phone !== undefined) {
    const p = String(rawBuyer.phone || '').trim();
    if (p || mode === 'edit') basePayload.phone = p || null;
  }
  if (rawBuyer.email !== undefined) {
    const em = String(rawBuyer.email || '').trim();
    if (em || mode === 'edit') basePayload.email = em || null;
  }
  if (rawBuyer.notes !== undefined) {
    const nt = String(rawBuyer.notes || '').trim();
    if (nt || mode === 'edit') basePayload.notes = nt || null;
  }

  // State code & state name (auto-derive from GSTIN if not explicitly provided)
  const derivedState = extractStateFromGstin(gstinCheck.value);
  const explicitCode = normalizeStateCode(rawBuyer.state_code);
  const resolvedCode = explicitCode || derivedState?.code || '';
  const resolvedName = String(rawBuyer.state_name || '').trim()
    || getStateByCode(resolvedCode)?.name
    || derivedState?.name
    || '';

  if (resolvedCode || mode === 'edit') {
    basePayload.state_code = resolvedCode || null;
  }
  if (resolvedName || mode === 'edit') {
    basePayload.state_name = resolvedName || null;
  }

  if (mode === 'create') {
    // Prevent accidental overwrite when user explicitly clicks "Add Buyer" for a name that already exists
    const { data: existing } = await supabase
      .from('clients')
      .select('id, name')
      .ilike('name', name)
      .limit(1);

    if (existing && existing.length > 0) {
      const dupErr = new Error('Buyer already exists');
      dupErr.status = 409;
      throw dupErr;
    }
  }

  let workingPayload = { ...basePayload };
  const maxAttempts = 4;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let query;
    if (mode === 'edit' && editingId) {
      query = supabase
        .from('clients')
        .update(workingPayload)
        .eq('id', editingId)
        .select()
        .single();
    } else {
      query = supabase
        .from('clients')
        .upsert(workingPayload, { onConflict: 'name' })
        .select()
        .single();
    }

    const { data, error } = await query;

    if (!error && data) {
      return data;
    }

    if (isDuplicateBuyerError(error)) {
      const dupErr = new Error('Buyer already exists');
      dupErr.status = 409;
      throw dupErr;
    }

    const missingCol = extractMissingColumn(error);
    if (missingCol && Object.prototype.hasOwnProperty.call(workingPayload, missingCol)) {
      delete workingPayload[missingCol];
      continue;
    }

    // Retry once on transient network error
    if (attempt === 0 && !error?.code) {
      await new Promise((r) => setTimeout(r, 400));
      continue;
    }

    throw new Error(error?.message || 'Failed to save buyer.');
  }

  throw new Error('Failed to save buyer.');
}
