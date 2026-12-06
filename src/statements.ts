import { AdvocateProfile, ClientMatter, PaymentRecord } from './types';
import {
  escapeHtml as e,
  formatDate,
  formatINR,
  getBalanceDue,
  getNetInHand,
  getNetProfit,
  getOutOfPocket,
  getOutOfPocketPending,
  getTotalPaid,
  getTotalQuoted,
  numberToIndianWords,
  todayISO
} from './utils';

function letterhead(p: AdvocateProfile) {
  return `
  <div class="header-box">
    <h2 style="margin:0;">${e(p.chamberName)}</h2>
    <p style="margin:4px 0 0 0;font-size:10pt;color:#334155;">
      <strong>${e(p.advocateName)}</strong> (Enrl. No. ${e(p.enrollmentNo)})<br/>
      ${e(p.address)}, ${e(p.city)} | Phone: ${e(p.phone)} | Email: ${e(p.email)}
    </p>
  </div>`;
}

export function buildReceiptHtml(p: AdvocateProfile, c: ClientMatter, pay: PaymentRecord) {
  // Paid up to & including this receipt (chronological)
  const sorted = c.payments
    .map((x, i) => ({ x, i }))
    .sort((a, b) => a.x.date.localeCompare(b.x.date) || a.i - b.i);
  const idx = sorted.findIndex((s) => s.x.id === pay.id);
  const paidSoFar = sorted.slice(0, idx + 1).reduce((s, { x }) => s + Number(x.amount || 0), 0);
  const balance = Math.max(0, getTotalQuoted(c) - paidSoFar);
  return `
  ${letterhead(p)}
  <h2 style="text-align:center;text-decoration:underline;letter-spacing:0.5px;">FEE RECEIPT</h2>
  <p style="display:flex;justify-content:space-between;">
    <span><strong>Receipt No.:</strong> ${e(pay.receiptNo)}</span>
    <span><strong>Date:</strong> ${formatDate(pay.date)}</span>
  </p>
  <p>Received with thanks from <strong>${e(c.clientName)}</strong> ${c.fatherOrSpouseName ? `(${e(c.fatherOrSpouseName)})` : ''}${c.address ? `, R/o ${e(c.address)}` : ''}, a sum of <strong>${formatINR(pay.amount)}</strong> (<em>${numberToIndianWords(pay.amount)}</em>) towards <strong>${e(pay.milestone || 'Professional Legal Fees')}</strong>.</p>
  <table>
    <tr><th>Matter</th><td>${e(c.matterTitle)}</td></tr>
    <tr><th>Court & Case Ref.</th><td>${e(c.courtName)} ${c.caseNumber ? `— ${e(c.caseNumber)}` : ''}</td></tr>
    <tr><th>Payment Mode & Ref.</th><td>${e(pay.mode)} ${pay.reference ? `(${e(pay.reference)})` : ''}</td></tr>
    <tr><th>Total Fee Agreed</th><td>${formatINR(getTotalQuoted(c))}</td></tr>
    <tr><th>Total Paid (incl. this receipt)</th><td>${formatINR(paidSoFar)}</td></tr>
    <tr><th>Balance Fee Payable</th><td><strong>${formatINR(balance)}</strong></td></tr>
  </table>
  <div class="sig-grid">
    <div class="sig-box">Client / Payer</div>
    <div class="sig-box" style="text-align:right;">
      <strong>${e(p.advocateName)}</strong><br/>Advocate (${e(p.enrollmentNo)})
    </div>
  </div>`;
}

/** Client-facing: fee, payments & balance only (no proxy / profit info). */
export function buildClientStatementHtml(p: AdvocateProfile, c: ClientMatter) {
  const rows = [...c.payments]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(
      (x) =>
        `<tr><td>${formatDate(x.date)}</td><td>${e(x.receiptNo)}</td><td>${e(x.milestone || 'Professional fee')}<br/><small>${e(x.mode)}${x.reference ? ` · ${e(x.reference)}` : ''}</small></td><td class="num">${formatINR(x.amount)}</td></tr>`
    )
    .join('');
  return `
  ${letterhead(p)}
  <h2 style="text-align:center;">STATEMENT OF FEE ACCOUNT</h2>
  <p style="text-align:right;margin:0;"><strong>Date:</strong> ${formatDate(todayISO())}</p>
  <table>
    <tr><th style="width:32%">Client</th><td>${e(c.clientName)}</td></tr>
    <tr><th>Matter</th><td>${e(c.matterTitle)}</td></tr>
    <tr><th>Court / Case No.</th><td>${e(c.courtName)}${c.caseNumber ? ` — ${e(c.caseNumber)}` : ''}</td></tr>
  </table>
  <table>
    <tr><th>Professional fee agreed</th><td class="num">${formatINR(c.quotedFee)}</td></tr>
    ${c.clerkageAndMiscQuoted ? `<tr><th>Clerkage / misc.</th><td class="num">${formatINR(c.clerkageAndMiscQuoted)}</td></tr>` : ''}
    <tr><th>Total fee</th><td class="num"><strong>${formatINR(getTotalQuoted(c))}</strong></td></tr>
  </table>
  <h3>Payments received</h3>
  ${
    rows
      ? `<table><tr><th>Date</th><th>Receipt</th><th>Particulars</th><th class="num">Amount</th></tr>${rows}
         <tr><th colspan="3">Total received</th><th class="num">${formatINR(getTotalPaid(c))}</th></tr></table>`
      : '<p><em>No payments received yet.</em></p>'
  }
  <table>
    <tr><th>Balance payable</th><td class="num"><strong>${formatINR(getBalanceDue(c))}</strong> (${numberToIndianWords(getBalanceDue(c))})</td></tr>
  </table>
  ${
    p.upiId || p.accountNo
      ? `<p style="font-size:10pt;color:#334155;"><strong>Payment details:</strong> ${p.upiId ? `UPI: ${e(p.upiId)}` : ''}${p.accountNo ? ` · A/c ${e(p.accountNo)} (${e(p.accountHolder || '')}), ${e(p.bankName || '')}, IFSC ${e(p.ifscCode || '')}` : ''}</p>`
      : ''
  }
  <div class="sig-grid"><div></div><div class="sig-box" style="text-align:right;"><strong>${e(p.advocateName)}</strong><br/>Advocate</div></div>`;
}

/** Internal: how much of the fee went to proxy / on-ground counsel and what you keep. */
export function buildProfitSheetHtml(p: AdvocateProfile, c: ClientMatter) {
  const exp = [...c.expenses]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(
      (x) =>
        `<tr><td>${formatDate(x.date)}</td><td>${e(x.paidTo || '—')}<br/><small>${e(x.payeeRole || '')}</small></td><td>${e(x.description)}</td><td>${x.status === 'To Pay' ? '<strong>To pay</strong>' : 'Paid'}</td><td class="num">${formatINR(x.amount)}</td></tr>`
    )
    .join('');
  return `
  ${letterhead(p)}
  <h2 style="text-align:center;">MATTER PROFIT SHEET <small style="font-weight:normal;">(internal)</small></h2>
  <table>
    <tr><th style="width:32%">Client</th><td>${e(c.clientName)}</td></tr>
    <tr><th>Matter</th><td>${e(c.matterTitle)}</td></tr>
    <tr><th>Court / Case No.</th><td>${e(c.courtName)}${c.caseNumber ? ` — ${e(c.caseNumber)}` : ''}</td></tr>
  </table>
  <h3>Out-of-pocket — proxy / on-ground counsel & other payouts</h3>
  ${
    exp
      ? `<table><tr><th>Date</th><th>Paid to</th><th>For</th><th>Status</th><th class="num">Amount</th></tr>${exp}
         <tr><th colspan="4">Total out-of-pocket</th><th class="num">${formatINR(getOutOfPocket(c))}</th></tr></table>`
      : '<p><em>No out-of-pocket payouts.</em></p>'
  }
  <h3>Settlement</h3>
  <table>
    <tr><th>Total fee agreed with client</th><td class="num">${formatINR(getTotalQuoted(c))}</td></tr>
    <tr><th>Less: out-of-pocket (proxy / on-ground etc.)</th><td class="num">− ${formatINR(getOutOfPocket(c))}</td></tr>
    <tr><th>Net profit on matter</th><td class="num"><strong>${formatINR(getNetProfit(c))}</strong></td></tr>
    <tr><th>Received from client so far</th><td class="num">${formatINR(getTotalPaid(c))}</td></tr>
    <tr><th>Still to collect from client</th><td class="num">${formatINR(getBalanceDue(c))}</td></tr>
    <tr><th>Still to pay proxies</th><td class="num">${formatINR(getOutOfPocketPending(c))}</td></tr>
    <tr><th>Net in hand today</th><td class="num"><strong>${formatINR(getNetInHand(c))}</strong></td></tr>
  </table>
  <p style="font-size:9.5pt;color:#64748b;">Generated on ${formatDate(todayISO())} — for chamber records only.</p>`;
}
