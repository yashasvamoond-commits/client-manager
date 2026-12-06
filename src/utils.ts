import { AdvocateProfile, ClientMatter, ExpenseRecord, PayeeRole } from './types';

export const DATA_BASE_URL =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'file:' ||
    window.location.protocol === 'blob:' ||
    window.location.protocol === 'data:' ||
    window.location.hostname.includes('htmlpreview') ||
    window.location.hostname.includes('githack') ||
    window.location.hostname.includes('jsdelivr') ||
    window.location.hostname.includes('github.io'))
    ? 'https://raw.githubusercontent.com/yashasvamoond-commits/client-manager/arena/d78b3f56-client-manager/public/data'
    : './data';

/**
 * Formats a number in the Indian numbering system (₹1,50,000)
 */
export function formatINR(amount: number | undefined | null): string {
  const n = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(n);
}

/**
 * Converts a number into Indian Legal Rupees in words (e.g., "Rupees One Lakh Fifty Thousand Only")
 */
export function numberToIndianWords(num: number): string {
  if (!num || num <= 0) return 'Rupees Zero Only';
  const a = [
    '',
    'One ',
    'Two ',
    'Three ',
    'Four ',
    'Five ',
    'Six ',
    'Seven ',
    'Eight ',
    'Nine ',
    'Ten ',
    'Eleven ',
    'Twelve ',
    'Thirteen ',
    'Fourteen ',
    'Fifteen ',
    'Sixteen ',
    'Seventeen ',
    'Eighteen ',
    'Nineteen '
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const n = Math.floor(num);
  if (n > 999999999) return `Rupees ${n.toLocaleString('en-IN')} Only`;

  const str = ('000000000' + n).slice(-9);
  const crore = Number(str.slice(0, 2));
  const lakh = Number(str.slice(2, 4));
  const thousand = Number(str.slice(4, 6));
  const hundred = Number(str.slice(6, 7));
  const rest = Number(str.slice(7, 9));

  const twoDigits = (val: number) => {
    if (val === 0) return '';
    if (val < 20) return a[val];
    const tens = Math.floor(val / 10);
    const ones = val % 10;
    return `${b[tens]}${ones ? ' ' + a[ones] : ' '}`;
  };

  let out = '';
  if (crore > 0) out += `${twoDigits(crore)}Crore `;
  if (lakh > 0) out += `${twoDigits(lakh)}Lakh `;
  if (thousand > 0) out += `${twoDigits(thousand)}Thousand `;
  if (hundred > 0) out += `${a[hundred]}Hundred `;
  if (rest > 0) {
    if (out !== '') out += 'and ';
    out += twoDigits(rest);
  }
  return `Rupees ${out.trim()} Only`;
}

/* ------------------------------------------------------------------ */
/*  FEE & PROFIT MATHS                                                 */
/*  Fee agreed (quoted + clerkage)                                     */
/*    − Out-of-pocket (proxy / on-ground counsel, clerk, filing…)      */
/*    = YOUR PROFIT                                                    */
/* ------------------------------------------------------------------ */

/** Total amount received from the client so far. */
export function getTotalPaid(client: ClientMatter): number {
  return (client.payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

/** Total fee agreed with the client (professional fee + clerkage/misc). */
export function getTotalQuoted(client: ClientMatter): number {
  return Number(client.quotedFee || 0) + Number(client.clerkageAndMiscQuoted || 0);
}

/** What the client still owes. */
export function getBalanceDue(client: ClientMatter): number {
  return Math.max(0, getTotalQuoted(client) - getTotalPaid(client));
}

/** All out-of-pocket payouts (proxy / on-ground counsel etc.) — paid or promised. */
export function getOutOfPocket(client: ClientMatter): number {
  return (client.expenses || []).reduce((sum, e) => sum + Number(e.amount || 0), 0);
}

/** Out-of-pocket amounts actually handed over. */
export function getOutOfPocketPaid(client: ClientMatter): number {
  return (client.expenses || [])
    .filter((e) => e.status !== 'To Pay')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
}

/** Out-of-pocket amounts still to be given to proxy / on-ground counsel. */
export function getOutOfPocketPending(client: ClientMatter): number {
  return (client.expenses || [])
    .filter((e) => e.status === 'To Pay')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
}

/** Expected profit on the matter = fee agreed − all out-of-pocket deductions. */
export function getNetProfit(client: ClientMatter): number {
  return getTotalQuoted(client) - getOutOfPocket(client);
}

/** Money actually in your pocket today = received from client − paid out. */
export function getNetInHand(client: ClientMatter): number {
  return getTotalPaid(client) - getOutOfPocketPaid(client);
}

/** Profit margin % on the agreed fee. */
export function getProfitMargin(client: ClientMatter): number {
  const fee = getTotalQuoted(client);
  return fee > 0 ? Math.round((getNetProfit(client) / fee) * 100) : 0;
}

/** @deprecated kept for backwards compatibility — now returns all out-of-pocket. */
export function getReimbursableExpenses(client: ClientMatter): number {
  return getOutOfPocket(client);
}

export const PAYEE_ROLES: PayeeRole[] = [
  'Proxy Counsel',
  'On-ground Counsel',
  'Clerk / Munshi',
  'Court / Filing Fee',
  'Travel',
  'Other'
];

/** Upgrades records saved by older versions so the app never crashes on old data. */
export function normalizeClient(raw: any): ClientMatter {
  const c = { ...(raw || {}) } as ClientMatter;
  c.id = c.id || uid('cli');
  c.clientName = c.clientName || 'Unnamed Client';
  c.phone = c.phone || '';
  c.address = c.address || '';
  c.matterTitle = c.matterTitle || '';
  c.courtName = c.courtName || '';
  c.caseType = c.caseType || 'Criminal (BNS / BNSS / IPC)';
  c.stage = c.stage || 'Consultation / Pre-Litigation';
  c.status = c.status || 'Active';
  c.notes = c.notes || '';
  c.createdAt = c.createdAt || todayISO();
  c.quotedFee = Number(c.quotedFee || 0);
  c.clerkageAndMiscQuoted = Number(c.clerkageAndMiscQuoted || 0);
  c.payments = Array.isArray(c.payments) ? c.payments : [];
  c.hearings = Array.isArray(c.hearings) ? c.hearings : [];
  c.expenses = (Array.isArray(c.expenses) ? c.expenses : []).map(
    (e: ExpenseRecord): ExpenseRecord => ({
      ...e,
      amount: Number(e.amount || 0),
      payeeRole: e.payeeRole || 'Other',
      status: e.status === 'To Pay' ? 'To Pay' : 'Paid'
    })
  );
  return c;
}

export function normalizeClients(list: any): ClientMatter[] {
  return Array.isArray(list) ? list.map(normalizeClient) : [];
}

/* ------------------------------------------------------------------ */
/*  SMALL HELPERS                                                      */
/* ------------------------------------------------------------------ */

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Local (not UTC) yyyy-mm-dd — so "today" is correct in IST late at night. */
export function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** "2026-12-06" -> "6 Dec 2026" */
export function formatDate(iso?: string, withYear = true): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1]}${withYear ? ` ${y}` : ''}`;
}

/** Days from today (negative = past). */
export function daysFromToday(iso?: string): number | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86400000);
}

export function relativeDayLabel(iso?: string): string {
  const n = daysFromToday(iso);
  if (n === null) return '';
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n < 0) return `${Math.abs(n)} days ago`;
  if (n < 7) return `In ${n} days`;
  return formatDate(iso);
}

/** Compact INR — ₹1.5L, ₹2.3Cr — for small stat tiles. */
export function formatINRShort(amount: number): string {
  const n = Number(amount || 0);
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(abs >= 100000000 ? 0 : 1).replace(/\.0$/, '')}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${sign}₹${abs}`;
}

/** Sequential receipt number for the current year: RCPT-2026-007 */
export function nextReceiptNo(clients: ClientMatter[]): string {
  const year = new Date().getFullYear();
  const prefix = `RCPT-${year}-`;
  let max = 0;
  clients.forEach((c) =>
    (c.payments || []).forEach((p) => {
      if (p.receiptNo?.startsWith(prefix)) {
        const n = parseInt(p.receiptNo.slice(prefix.length), 10);
        if (!isNaN(n)) max = Math.max(max, n);
      }
    })
  );
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
}

export function cleanPhone(phone?: string): string {
  let digits = (phone || '').replace(/[^0-9]/g, '');
  if (digits.length === 10) digits = `91${digits}`; // default to India
  return digits;
}

/** Opens a link in a way that works inside iOS home-screen web apps. */
export function openExternal(url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function openWhatsApp(phone: string | undefined, text: string) {
  const p = cleanPhone(phone);
  openExternal(`https://wa.me/${p}?text=${encodeURIComponent(text)}`);
}

/** Downloads text as a file (works on iOS Safari 13+ via the share/preview sheet). */
export function downloadTextFile(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const LAST_BACKUP_KEY = 'nyayadesk_last_backup';

export function escapeHtml(s?: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const DEFAULT_ADVOCATE_PROFILE: AdvocateProfile = {
  advocateName: 'Adv. Rajeshwar Sharma',
  enrollmentNo: 'R/1842/2016',
  chamberName: 'Sharma & Associates — Advocates & Legal Consultants',
  address: 'Chamber No. 214, High Court Chambers Block, Bhagwan Das Road',
  city: 'Jaipur, Rajasthan - 302005',
  phone: '+91 98290 12345',
  email: 'chambers@sharmalaw.in',
  panNo: 'ABCPS1234K',
  bankName: 'State Bank of India — High Court Branch',
  accountHolder: 'Rajeshwar Sharma',
  accountNo: '38912045678',
  ifscCode: 'SBIN0031042',
  upiId: 'sharmachambers@sbi'
};

export const INITIAL_SAMPLE_CLIENTS: ClientMatter[] = [
  {
    id: 'cli-101',
    clientName: 'Vikramaditya Singhania',
    fatherOrSpouseName: 'S/o Late Shri Mahendra Singhania',
    phone: '+91 98291 44550',
    email: 'vikram.singhania@example.com',
    address: 'B-42, Prithviraj Road, C-Scheme, Jaipur, Rajasthan - 302001',
    idProofRef: 'PAN: BDFPS8821M',
    matterTitle: 'Quashing of Commercial FIR & Anticipatory Bail in Supply Contract Dispute',
    caseType: 'Criminal (BNS / BNSS / IPC)',
    courtName: 'Rajasthan High Court, Jaipur Bench',
    caseNumber: 'S.B. Cr. Misc. Petition (u/s 528 BNSS) No. 4128/2026',
    opposingParty: 'State of Rajasthan & M/s Apex Infra Solutions Pvt. Ltd.',
    opposingCounsel: 'Public Prosecutor & Adv. M.K. Gupta',
    sectionsInvolved: 'BNS Sec. 318(4), 316(2), 61(2) [Old IPC Sec. 420, 406, 120B] & BNSS Sec. 482, 528',
    stage: 'Bail / Interim Relief',
    nextHearingDate: todayISO(1),
    quotedFee: 150000,
    clerkageAndMiscQuoted: 15000,
    proxyName: 'Adv. Rohit Meena',
    proxyPhone: '+91 98290 55667',
    payments: [
      {
        id: 'pay-1',
        date: '2026-10-14',
        amount: 75000,
        mode: 'UPI',
        reference: 'UTR 628719402112',
        milestone: 'Filing & Drafting Advance',
        receiptNo: 'RCPT-2026-001'
      },
      {
        id: 'pay-2',
        date: todayISO(-4),
        amount: 40000,
        mode: 'Bank Transfer (NEFT/RTGS/IMPS)',
        reference: 'NEFT SBIN263098812',
        milestone: 'Interim Stay Appearance',
        receiptNo: 'RCPT-2026-004'
      }
    ],
    expenses: [
      {
        id: 'exp-1',
        date: '2026-10-22',
        description: 'Appearance for admission & interim stay',
        amount: 5000,
        paidTo: 'Adv. Rohit Meena',
        payeeRole: 'Proxy Counsel',
        payeePhone: '+91 98290 55667',
        mode: 'UPI',
        status: 'Paid'
      },
      {
        id: 'exp-1b',
        date: '2026-10-16',
        description: 'Certified copy of FIR & e-filing',
        amount: 2450,
        paidTo: 'Ramesh (Munshi)',
        payeeRole: 'Clerk / Munshi',
        mode: 'Cash',
        status: 'Paid'
      }
    ],
    hearings: [
      {
        id: 'hr-1',
        date: '2026-10-22',
        purpose: 'Admission & Interim Stay Prayer u/s 528 BNSS',
        outcome: 'Notice issued to Respondent No. 2; interim protection granted citing Delhi Race Club (2024).',
        nextDate: todayISO(1)
      }
    ],
    notes:
      'Purely civil unpaid invoice dispute cloaked as criminal CBT + Cheating. Rely on Delhi Race Club (1940) Ltd. v. State of U.P. (2024) — S. 316 and S. 318 BNS cannot coexist on same facts.',
    createdAt: '2026-10-12',
    status: 'Active'
  },
  {
    id: 'cli-102',
    clientName: 'M/s Khandelwal Textiles Pvt. Ltd. (through Director Ankit Khandelwal)',
    fatherOrSpouseName: 'S/o Shri Rameshwar Khandelwal',
    phone: '+91 94140 77889',
    email: 'accounts@khandelwaltextiles.example.in',
    address: 'Plot G-118, Sitapura Industrial Area, Jaipur - 302022',
    idProofRef: 'GSTIN: 08AABCK4519L1Z2',
    matterTitle: 'Recovery of ₹28,50,000 Dishonoured Cheques (3 Cheques) + Interim Compensation',
    caseType: 'Cheque Bounce (Sec. 138 NIA)',
    courtName: 'Special Metropolitan Magistrate (NI Act Cases) No. 4, Jaipur Metro-I',
    caseNumber: 'Cr. Complaint No. 1892/2026',
    opposingParty: 'M/s Vogue Garments & Exports',
    opposingCounsel: 'Adv. S.R. Choudhary',
    sectionsInvolved: 'Negotiable Instruments Act Sec. 138, 141, 142, 143A & BSA Sec. 63(4)',
    stage: 'Summons / Appearance',
    nextHearingDate: todayISO(4),
    quotedFee: 85000,
    clerkageAndMiscQuoted: 8500,
    proxyName: 'Adv. Pooja Saini',
    proxyPhone: '+91 94140 22113',
    payments: [
      {
        id: 'pay-3',
        date: '2026-09-19',
        amount: 45000,
        mode: 'Cheque',
        reference: 'HDFC Chq #004512',
        milestone: 'Statutory Notice & Complaint Filing',
        receiptNo: 'RCPT-2026-002'
      }
    ],
    expenses: [
      {
        id: 'exp-2',
        date: '2026-10-10',
        description: 'On-ground appearance at cognizance hearing',
        amount: 3000,
        paidTo: 'Adv. Pooja Saini',
        payeeRole: 'On-ground Counsel',
        payeePhone: '+91 94140 22113',
        mode: 'UPI',
        status: 'Paid'
      },
      {
        id: 'exp-2b',
        date: '2026-12-03',
        description: 'Appearance on summons date',
        amount: 3000,
        paidTo: 'Adv. Pooja Saini',
        payeeRole: 'On-ground Counsel',
        payeePhone: '+91 94140 22113',
        mode: 'UPI',
        status: 'To Pay'
      }
    ],
    hearings: [
      {
        id: 'hr-2',
        date: '2026-10-10',
        purpose: 'Pre-summoning affidavit & cognizance',
        outcome: 'Cognizance taken; bailable warrants / summons issued to accused directors.',
        nextDate: todayISO(4)
      }
    ],
    notes:
      'Application u/s 143A NIA for 20% interim compensation ready for filing on appearance of accused. Invoice trail & WhatsApp acknowledgement backed by Sec. 63(4) BSA certificate.',
    createdAt: '2026-09-18',
    status: 'Active'
  },
  {
    id: 'cli-103',
    clientName: 'Dr. Meenakshi Rathore',
    fatherOrSpouseName: 'D/o Col. (Retd.) Pratap Singh Rathore',
    phone: '+91 99283 66110',
    email: 'dr.meenakshi@example.com',
    address: 'Flat 602, Emerald Residency, Vaishali Nagar, Jaipur - 302021',
    idProofRef: 'PAN: AULPR3390E',
    matterTitle: 'Mutual Consent Divorce Petition & Permanent Alimony Settlement Deed',
    caseType: 'Matrimonial / Family',
    courtName: 'Family Court No. 1, Jaipur Metropolitan',
    caseNumber: 'Matrimonial Case No. 745/2026',
    opposingParty: 'Dr. Siddharth Chauhan (Joint Petitioner)',
    opposingCounsel: 'Joint Mutual Consent Filing',
    sectionsInvolved: 'Hindu Marriage Act, 1955 Sec. 13B(1) & 13B(2) (Amardeep Singh Cooling-off Waiver)',
    stage: 'Final Arguments',
    nextHearingDate: todayISO(0),
    quotedFee: 60000,
    clerkageAndMiscQuoted: 5000,
    payments: [
      {
        id: 'pay-4',
        date: '2026-08-05',
        amount: 35000,
        mode: 'UPI',
        reference: 'UTR 621198330129',
        milestone: 'First Motion & MOU Drafting',
        receiptNo: 'RCPT-2026-003'
      },
      {
        id: 'pay-5',
        date: todayISO(-2),
        amount: 30000,
        mode: 'UPI',
        reference: 'UTR 631900248811',
        milestone: 'Second Motion & Waiver Application (Full Settlement)',
        receiptNo: 'RCPT-2026-005'
      }
    ],
    expenses: [],
    hearings: [
      {
        id: 'hr-3',
        date: '2026-08-18',
        purpose: 'First Motion Statement u/s 13B(1) HMA',
        outcome: 'First motion recorded; MOU exhibited.',
        nextDate: todayISO(0)
      }
    ],
    notes:
      'Parties living separately for 22 months. Demand Draft for permanent alimony ready to be handed over on 26 Nov 2026 during Second Motion statement.',
    createdAt: '2026-08-02',
    status: 'Active'
  }
];

/**
 * Shows a clean, print-ready A4 document in a full-screen in-app viewer.
 * Uses window.print() on the main page (no pop-up windows) so it works in
 * iPhone Safari AND in "Add to Home Screen" mode, where pop-ups are blocked.
 * On iPhone: Print → pinch-out the preview (or tap Share) → Save to Files as PDF.
 */
export function printLegalDocument(title: string, htmlContent: string) {
  document.getElementById('nd-print-overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'nd-print-overlay';
  overlay.innerHTML = `
    <div class="nd-print-bar">
      <button type="button" data-act="close" class="nd-btn-ghost">&larr; Back</button>
      <span class="nd-print-title">${escapeHtml(title.replace(/_/g, ' '))}</span>
      <button type="button" data-act="print" class="nd-btn-primary">Print / Save PDF</button>
    </div>
    <div class="nd-print-page">${htmlContent}</div>`;
  document.body.appendChild(overlay);
  document.body.classList.add('nd-printing');
  const originalTitle = document.title;

  const close = () => {
    overlay.remove();
    document.body.classList.remove('nd-printing');
    document.title = originalTitle;
  };
  overlay.querySelector('[data-act="close"]')?.addEventListener('click', close);
  overlay.querySelector('[data-act="print"]')?.addEventListener('click', () => {
    document.title = title; // becomes the PDF file name
    window.print();
    setTimeout(() => (document.title = originalTitle), 1500);
  });
}
