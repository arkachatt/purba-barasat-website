/**
 * erp-admission.js — an application goes to Chalked, and only to Chalked.
 *
 * Chalked is the school's register: the office reads applications in Website →
 * Applications and admits from there. The Google Sheet is no longer written
 * (`postToSheet` in admission.js remains only for a site with `features.erp`
 * off). So the reference a family prints is the one Chalked mints —
 * `ADM-20261206-7F3A` — and when Chalked cannot be reached the form falls back,
 * as it always has, to the website's `W-` reference, which tells the office the
 * printout never arrived online.
 *
 * Every question travels, Aadhaar, PEN, APAAR and MICR included. Chalked
 * checks those identifiers for format only — never whether another student
 * already holds one, which would tell a stranger who is enrolled — so the
 * office meets any clash when it admits the child.
 *
 * RETRIES. Chalked has no idempotency key, so a retry after a timeout may file
 * a second application for the same child. With Chalked the only register, a
 * missing application is worse than a duplicate the office can reject, so a
 * retry always sends.
 */
import { config } from '../config.js';
import { erpErrorKind, erpGet, erpPost } from './erp.js';
import { admissionPayload } from './erp-map.js';
import { setSubmitAdapter } from './admission.js';

/** Which register this medium belongs to. Unknown falls back the way the
    rest of the code does, to Bengali — a wrong guess here is the wrong
    TENANT, not just the wrong tab, so it is worth keeping in one place. */
function tenantFor(medium) {
  return config.erp.tenants[medium] || config.erp.tenants.bengali;
}

/* The keys each tenant's live admission form defines, fetched once per page
   load. Sending only these is what keeps one tenant's missing field from
   refusing a whole application. A failed read sends the full mapped set and
   lets Chalked judge it. */
const knownFields = {};
function fieldsOf(tenant) {
  if (!knownFields[tenant]) {
    knownFields[tenant] = erpGet(tenant, '/admission-form')
      .then((form) => new Set((form.fields || []).map((f) => f.key)))
      .catch(() => { delete knownFields[tenant]; return null; });
  }
  return knownFields[tenant];
}

/** The receipt's `syncError` for a failure, in the words admission.js uses. */
function syncErrorFor(err) {
  const kind = erpErrorKind(err);
  return kind === 'rejected' || kind === 'http-4xx' ? 'rejected' : 'unreachable';
}

export async function erpSubmitAdapter({ data, medium }) {
  const tenant = tenantFor(medium);
  try {
    const known = await fieldsOf(tenant);
    const out = await erpPost(tenant, '/admissions', admissionPayload({ data, medium, known }));
    if (!out?.reference) return { synced: false, syncError: 'rejected' };
    return { synced: true, syncError: null, reference: out.reference };
  } catch (err) {
    return { synced: false, syncError: syncErrorFor(err) };
  }
}

export function installErpSubmit() { setSubmitAdapter(erpSubmitAdapter); }
