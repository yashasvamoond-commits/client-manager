import { ClientMatter } from './types';
import { todayISO } from './utils';

export type Period = 'month' | 'lastMonth' | 'fy' | 'all';

export function periodRange(p: Period): { from: string; to: string; label: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-based
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (p === 'month') {
    return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)), label: now.toLocaleString('en-IN', { month: 'long', year: 'numeric' }) };
  }
  if (p === 'lastMonth') {
    const d = new Date(y, m - 1, 1);
    return { from: iso(d), to: iso(new Date(y, m, 0)), label: d.toLocaleString('en-IN', { month: 'long', year: 'numeric' }) };
  }
  if (p === 'fy') {
    const startYear = m >= 3 ? y : y - 1; // Indian FY: 1 Apr – 31 Mar
    return { from: `${startYear}-04-01`, to: `${startYear + 1}-03-31`, label: `FY ${startYear}-${String(startYear + 1).slice(2)}` };
  }
  return { from: '0000-01-01', to: '9999-12-31', label: 'All time' };
}

export interface PeriodTotals {
  received: number; // from clients
  paidOut: number; // to proxies etc. (status Paid)
  net: number; // received − paidOut
  count: number;
}

export function totalsBetween(clients: ClientMatter[], from: string, to: string): PeriodTotals {
  let received = 0;
  let paidOut = 0;
  let count = 0;
  clients.forEach((c) => {
    c.payments.forEach((p) => {
      if (p.date >= from && p.date <= to) {
        received += Number(p.amount || 0);
        count++;
      }
    });
    c.expenses.forEach((e) => {
      if (e.status !== 'To Pay' && e.date >= from && e.date <= to) {
        paidOut += Number(e.amount || 0);
        count++;
      }
    });
  });
  return { received, paidOut, net: received - paidOut, count };
}

export function lastNMonths(clients: ClientMatter[], n = 6) {
  const now = new Date();
  const out: Array<{ key: string; label: string } & PeriodTotals> = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    const to = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
    out.push({ key: from, label: d.toLocaleString('en-IN', { month: 'short' }), ...totalsBetween(clients, from, to) });
  }
  return out;
}

export interface PayeeSummary {
  name: string;
  role?: string;
  phone?: string;
  paid: number;
  pending: number;
  matters: Set<string>;
  entries: number;
}

export function payeeSummaries(clients: ClientMatter[]): PayeeSummary[] {
  const map = new Map<string, PayeeSummary>();
  clients.forEach((c) =>
    c.expenses.forEach((e) => {
      const name = (e.paidTo || e.payeeRole || 'Other').trim();
      const key = name.toLowerCase();
      const s = map.get(key) || { name, role: e.payeeRole, phone: e.payeePhone, paid: 0, pending: 0, matters: new Set<string>(), entries: 0 };
      if (e.status === 'To Pay') s.pending += Number(e.amount || 0);
      else s.paid += Number(e.amount || 0);
      s.phone = s.phone || e.payeePhone;
      s.matters.add(c.clientName);
      s.entries++;
      map.set(key, s);
    })
  );
  return [...map.values()].sort((a, b) => b.pending - a.pending || b.paid - a.paid);
}

/** Full ledger as CSV — opens in Excel / Numbers / Google Sheets. */
export function ledgerCsv(clients: ClientMatter[]): string {
  const rows: string[][] = [['Date', 'Type', 'Client', 'Matter', 'Party / Payee', 'Role', 'Particulars', 'Mode', 'Status', 'Receipt No.', 'Amount In (₹)', 'Amount Out (₹)']];
  const all: Array<{ date: string; row: string[] }> = [];
  clients.forEach((c) => {
    c.payments.forEach((p) =>
      all.push({
        date: p.date,
        row: [p.date, 'Fee received', c.clientName, c.matterTitle, c.clientName, 'Client', p.milestone || '', p.mode, 'Received', p.receiptNo, String(p.amount), '']
      })
    );
    c.expenses.forEach((e) =>
      all.push({
        date: e.date,
        row: [e.date, 'Out-of-pocket', c.clientName, c.matterTitle, e.paidTo || '', e.payeeRole || '', e.description, e.mode || '', e.status || 'Paid', '', '', String(e.amount)]
      })
    );
  });
  all.sort((a, b) => a.date.localeCompare(b.date)).forEach((r) => rows.push(r.row));
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\n');
}

export const TODAY = () => todayISO();
