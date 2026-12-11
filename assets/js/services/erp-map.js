/**
 * erp-map.js — the one place the ERP's shape is known.
 *
 * Pure functions: no fetch, no DOM, no storage. Everything here turns what
 * Chalked sends into what data/site.js already describes, so every component
 * downstream keeps reading the shape it always read.
 *
 * `tools/sync-notices.py` holds a port of the two notice mappers in Python,
 * because the prerenderer needs them without a browser. The two stay honest by
 * staying trivial — the same bargain `roman()` in services/admission.js and
 * `classNumeral_()` in integrations/admission-sheet/Code.gs already strike.
 * Change one, change the other.
 */
import { allFields } from './admission.js';
import { formFor } from '../data/site.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `published_on` is a date or a datetime; only the date part is ever shown. */
function parts(publishedOn) {
  const [y, m, d] = String(publishedOn || '').slice(0, 10).split('-');
  const month = MONTHS[Number(m) - 1];
  return month && d && y
    ? { day: `${d} ${month}`, year: y, full: `${d} ${month} ${y}` }
    : { day: '', year: '', full: String(publishedOn || '') };
}

/**
 * PDFs the site already serves itself.
 *
 * An attachment on Chalked is a link into Chalked. Baked into a page that
 * Google indexes, that sends readers — and the crawler — off to another
 * domain for the school's own notice, and a link that is signed or rotated
 * rots the moment it changes. Where the office has uploaded a file we already
 * host, keep ours. Add a line when a notice PDF lands in assets/pdf/.
 */
const LOCAL_PDFS = {
  'admission-notice-2027-bengali-medium.pdf': 'assets/pdf/admission-notice-2027-bengali-medium.pdf',
  'admission-notice-2027-english-medium.pdf': 'assets/pdf/admission-notice-2027-english-medium.pdf',
};

/** The one attachment a row can link to, or null. The row has one button. */
export function primaryAttachment(notice) {
  const first = (notice.attachments || [])[0];
  if (!first) return null;
  return { ...first, url: LOCAL_PDFS[first.filename] || first.url };
}

/**
 * The category chip, guessed.
 *
 * Chalked has no category or tag on a notice, and the notice page filters by
 * one. So it is inferred from the wording, which is a guess and occasionally
 * a wrong one — a misfiled notice hides behind a filter nobody thinks to
 * clear. The filter defaults to "All", which keeps a wrong guess survivable.
 * Ask the ERP for a real `category` field and delete this.
 */
export function inferCategory(notice) {
  const text = `${notice.title || ''} ${notice.body || ''}`;
  if (/admission|ভর্তি/i.test(text)) return { category: 'Admission', tone: 'accent' };
  if (/result|ফলাফল/i.test(text)) return { category: 'Results', tone: 'accent' };
  if (/holiday|ছুটি/i.test(text)) return { category: 'Holidays', tone: 'neutral' };
  if (/exam|পরীক্ষা/i.test(text)) return { category: 'Examination', tone: 'neutral' };
  return { category: 'Notice', tone: 'neutral' };
}

/** ERP notice → a row of the home page strip. */
export function noticeStripRow(notice) {
  const when = parts(notice.published_on);
  const file = primaryAttachment(notice);
  const { category, tone } = inferCategory(notice);
  return {
    day: when.day,
    year: when.year,
    text: notice.title || '',
    tag: category,
    tone,
    /* No attachment means no document to open, so the row points at the
       notice page rather than nowhere. */
    href: file ? file.url : 'notice.html',
  };
}

/**
 * ERP notice → a row of the notice archive.
 *
 * Two fields cannot be carried and are worth naming. `ref` holds the school's
 * own file number ("Ref. PBAB/BMU/ADM2027/01 · Online form 5–25 Nov …") and
 * Chalked has nowhere to put it, so it is taken from the first line of the
 * body — which only works if the office writes it there. And the size in
 * "PDF · 333 KB" is not in the attachment shape at all, so the label degrades
 * to the type alone.
 */
export function noticeBoardRow(notice) {
  const when = parts(notice.published_on);
  const file = primaryAttachment(notice);
  const { category, tone } = inferCategory(notice);
  const firstLine = String(notice.body || '').split('\n').map((l) => l.trim()).find(Boolean) || '';
  return {
    date: when.full,
    year: when.year,
    title: notice.title || '',
    ref: firstLine,
    pdf: file ? 'PDF' : '',
    href: file ? file.url : '#',
    category,
    tone,
  };
}

/** ERP gallery → the shape photo-gallery.js draws. A caption with no file
    still renders, as the hatched plate the gallery already uses. */
export function galleryPhotos(items) {
  return (items || []).map((item) => ({ image: item.url || null, caption: item.caption || '' }));
}

/* ── submissions ────────────────────────────────────────────────────────── */

const digits = (value) => String(value || '').replace(/\D+/g, '');

/**
 * The form's question names, as the school's student fields are keyed in Chalked.
 *
 * Chalked refuses a whole application over one key it does not know
 * (`{"detail": "unknown field: …"}`), and the website's names were never its
 * names: the tenants carry `father_name`, `blood_group`, `address_pin`. A
 * question missing from this map is NOT sent — it stays in the sheet, which is
 * the register of record — so adding a question to data/site.js can never be
 * the reason an application bounces. To carry a new one, give it a student
 * field in BOTH tenants (Website → Admission form in Chalked) and add it here.
 *
 * Deliberately absent: `class` and `nameEn` — they are `class_name` and `name`
 * at the top of the body. Aadhaar, PEN and APAAR are unique identifiers in
 * Chalked; it accepts them from this form and checks them only for format,
 * never against other students, so the office meets a clash when it admits.
 */
export const CHALKED_KEYS = {
  nameBn: 'name_bn',
  dob: 'dob',
  gender: 'gender',
  category: 'social_category',
  religion: 'religion',
  bloodGroup: 'blood_group',
  bpl: 'bpl',
  aadhaar: 'aadhaar',
  pen: 'pen_number',
  apaar: 'apaar_id',
  father: 'father_name',
  fatherOccupation: 'father_occupation',
  mother: 'mother_name',
  motherOccupation: 'mother_occupation',
  guardian: 'guardian_name',
  guardianOccupation: 'guardian_occupation',
  phone: 'guardian_phone',
  village: 'address_village',
  postOffice: 'address_post_office',
  policeStation: 'address_police_station',
  district: 'address_district',
  pin: 'address_pin',
  lastSchool: 'last_school',
  lastClass: 'last_class',
  bankAccount: 'bank_account',
  bankName: 'bank_name',
  branchName: 'bank_branch',
  ifsc: 'bank_ifsc',
  micr: 'bank_micr',
};

/** Where the form's wording of a choice is not Chalked's. Chalked matches a
    choice ignoring case (General = GENERAL), so only real differences live here. */
const CHALKED_VALUES = {
  religion: { Other: 'Others' },
  /* the form prints a true minus sign (−); Chalked's options use a hyphen */
  bloodGroup: (v) => v.replace(/\u2212/g, '-'),
  /* typed with spaces ("1234 5678 9012"); Chalked holds the digits — Aadhaar's
     field is twelve characters long */
  aadhaar: (v) => v.replace(/\D+/g, ''),
  apaar: (v) => v.replace(/\D+/g, ''),
  micr: (v) => v.replace(/\D+/g, ''),
  /* typed with spaces ("98765 43210"); Chalked's phone field keeps what it is
     sent, so send the digits — the same as the top-level `phone` */
  phone: (v) => digits(v),
};

const ROMAN = { I: 1, V: 5, X: 10 };

/** 'Class VI' → '6': Chalked's class names are the numbers. */
export function chalkedClass(label) {
  const roman = String(label || '').replace(/^class\s+/i, '').trim().toUpperCase();
  if (/^\d+$/.test(roman)) return roman;
  if (!/^[IVX]+$/.test(roman)) return '';
  let total = 0;
  for (let i = 0; i < roman.length; i += 1) {
    const here = ROMAN[roman[i]];
    const next = ROMAN[roman[i + 1]] || 0;
    total += here < next ? -here : here;
  }
  return String(total);
}

function chalkedValue(name, value) {
  const rule = CHALKED_VALUES[name];
  if (!rule) return value;
  return typeof rule === 'function' ? rule(value) : (rule[value] ?? value);
}

/**
 * One application, as Chalked wants it.
 *
 * `values` is built by walking the form schema, so a field a stream omits is
 * omitted here too, and translated through CHALKED_KEYS. `known`, when given,
 * is the set of keys the tenant's live admission form defines: anything else
 * is dropped too, so a field one tenant has and the other lacks costs that
 * field, not the application.
 *
 * Unanswered optional fields are left out rather than sent empty, so the ERP
 * sees "not asked" rather than "asked and blank".
 *
 * `clientRef` is the form's own random id for this application. Chalked keeps
 * it, and a second send with the same one gets the FIRST reference back and
 * files nothing — which is what makes a retry after a timeout safe.
 */
export function admissionPayload({ data, medium, known = null, clientRef = null }) {
  const values = {};
  for (const field of allFields(formFor(medium))) {
    const key = CHALKED_KEYS[field.name];
    if (!key || (known && !known.has(key))) continue;
    const value = (data[field.name] ?? '').toString().trim();
    if (value) values[key] = chalkedValue(field.name, value);
  }
  const className = chalkedClass(data.class);
  return {
    name: data.nameEn || '',
    phone: digits(data.phone),
    ...(className ? { class_name: className } : {}),
    ...(clientRef ? { client_ref: clientRef } : {}),
    values,
  };
}

/**
 * One enquiry, as Chalked wants it.
 *
 * The contact form asks who is writing and what about; `/queries` has room for
 * neither. Both are folded into the top of the message, which is lossy for a
 * machine and lossless for the person who reads it. Filtering enquiries by
 * subject in the ERP will not work until `/queries` grows the field.
 */
export function queryPayload(data) {
  const preface = [
    data.subject ? `Subject: ${data.subject}` : '',
    data.role ? `I am a: ${data.role}` : '',
  ].filter(Boolean).join('\n');

  const email = (data.email || '').trim();
  return {
    name: data.name || '',
    phone: digits(data.mobile),
    /* never `confirm_email`: on Chalked that is the bot trap, and anything in
       it refuses the enquiry as spam */
    ...(email ? { email } : {}),
    message: preface ? `${preface}\n\n${data.message || ''}` : (data.message || ''),
  };
}
