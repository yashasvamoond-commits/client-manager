import React, { useMemo, useState } from 'react';
import { Download, MessageCircle, ArrowDownLeft, ArrowUpRight, TrendingUp, Users2, ChevronRight } from 'lucide-react';
import { AdvocateProfile, ClientMatter } from '../types';
import {
  downloadTextFile,
  formatINR,
  formatINRShort,
  getBalanceDue,
  getNetProfit,
  getOutOfPocket,
  getTotalPaid,
  getTotalQuoted,
  openWhatsApp,
  todayISO
} from '../utils';
import { Period, lastNMonths, ledgerCsv, payeeSummaries, periodRange, totalsBetween } from '../finance';
import { Avatar, Card, SectionTitle, Segmented } from './ui';

interface Props {
  clients: ClientMatter[];
  profile: AdvocateProfile;
  openClient: (id: string) => void;
}

export const MoneyModule: React.FC<Props> = ({ clients, profile, openClient }) => {
  const [period, setPeriod] = useState<Period>('month');
  const [view, setView] = useState<'collect' | 'proxies' | 'matters'>('collect');
  const range = periodRange(period);
  const t = useMemo(() => totalsBetween(clients, range.from, range.to), [clients, range.from, range.to]);
  const months = useMemo(() => lastNMonths(clients, 6), [clients]);
  const maxBar = Math.max(1, ...months.map((m) => Math.max(m.received, m.paidOut)));
  const payees = useMemo(() => payeeSummaries(clients), [clients]);

  const portfolio = useMemo(() => {
    const fee = clients.reduce((s, c) => s + getTotalQuoted(c), 0);
    const oop = clients.reduce((s, c) => s + getOutOfPocket(c), 0);
    return { fee, oop, profit: fee - oop, due: clients.reduce((s, c) => s + getBalanceDue(c), 0) };
  }, [clients]);

  const dues = clients.filter((c) => getBalanceDue(c) > 0).sort((a, b) => getBalanceDue(b) - getBalanceDue(a));
  const byProfit = [...clients].sort((a, b) => getNetProfit(b) - getNetProfit(a));

  return (
    <div className="space-y-5">
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'month', label: 'Month' },
          { value: 'lastMonth', label: 'Last mo.' },
          { value: 'fy', label: 'FY' },
          { value: 'all', label: 'All' }
        ]}
      />

      {/* Period summary */}
      <Card className="p-5">
        <p className="text-[13px] font-medium text-slate-500">{range.label} · money actually received & paid</p>
        <div className="mt-3 space-y-2.5 text-[15px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-slate-600">
              <ArrowDownLeft className="w-4 h-4 text-emerald-600" /> Fees received
            </span>
            <span className="font-semibold text-emerald-600">{formatINR(t.received)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-slate-600">
              <ArrowUpRight className="w-4 h-4 text-rose-600" /> Paid to proxies / out-of-pocket
            </span>
            <span className="font-semibold text-rose-600">− {formatINR(t.paidOut)}</span>
          </div>
          <div className="flex items-center justify-between pt-2.5 border-t border-dashed border-slate-200">
            <span className="font-bold text-slate-900">My earnings</span>
            <span className={`text-[24px] font-bold ${t.net >= 0 ? 'text-slate-900' : 'text-rose-600'}`}>{formatINR(t.net)}</span>
          </div>
        </div>
      </Card>

      {/* 6-month chart */}
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <p className="font-semibold text-slate-900 inline-flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-500" /> Last 6 months
          </p>
          <span className="text-[12px] text-slate-400 inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" /> In</span>
            <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-rose-300 inline-block" /> Out</span>
          </span>
        </div>
        <div className="flex items-end justify-between gap-2 h-36 mt-4">
          {months.map((m) => (
            <div key={m.key} className="flex-1 flex flex-col items-center gap-1 min-w-0">
              <span className="text-[10px] font-semibold text-slate-500 truncate">{m.net ? formatINRShort(m.net) : ''}</span>
              <div className="flex items-end gap-0.5 h-24 w-full justify-center">
                <div className="w-3.5 rounded-t-md bg-indigo-500" style={{ height: `${(m.received / maxBar) * 100}%`, minHeight: m.received ? 3 : 0 }} />
                <div className="w-3.5 rounded-t-md bg-rose-300" style={{ height: `${(m.paidOut / maxBar) * 100}%`, minHeight: m.paidOut ? 3 : 0 }} />
              </div>
              <span className="text-[11px] text-slate-500">{m.label}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Portfolio */}
      <div className="grid grid-cols-2 gap-2.5">
        <Tile label="Total fees agreed" value={formatINR(portfolio.fee)} />
        <Tile label="Proxy & out-of-pocket" value={`− ${formatINR(portfolio.oop)}`} cls="text-rose-600" />
        <Tile label="Total profit" value={formatINR(portfolio.profit)} cls="text-emerald-600" />
        <Tile label="Still to collect" value={formatINR(portfolio.due)} cls="text-amber-600" />
      </div>

      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'collect', label: `To collect (${dues.length})` },
          { value: 'proxies', label: `Proxies (${payees.length})` },
          { value: 'matters', label: 'By matter' }
        ]}
      />

      {view === 'collect' && (
        <Card className="divide-y divide-slate-100">
          {dues.length === 0 && <p className="px-4 py-6 text-center text-slate-500 text-[14px]">All fees collected 🎉</p>}
          {dues.map((c) => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-3">
              <button onClick={() => openClient(c.id)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
                <Avatar name={c.clientName} size="sm" />
                <span className="min-w-0">
                  <span className="block font-semibold text-slate-900 truncate">{c.clientName}</span>
                  <span className="block text-[13px] text-slate-500">
                    {formatINR(getTotalPaid(c))} of {formatINR(getTotalQuoted(c))} received
                  </span>
                </span>
              </button>
              <span className="font-bold text-amber-600">{formatINR(getBalanceDue(c))}</span>
              {c.phone && (
                <button
                  onClick={() =>
                    openWhatsApp(
                      c.phone,
                      `Dear ${c.clientName},\n\nA gentle reminder: balance fee of ${formatINR(getBalanceDue(c))} is pending for "${c.matterTitle}".${profile.upiId ? `\nUPI: ${profile.upiId}` : ''}\n\nRegards,\n${profile.advocateName}`
                    )
                  }
                  className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"
                  aria-label="WhatsApp reminder"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </Card>
      )}

      {view === 'proxies' && (
        <div>
          <SectionTitle>Proxy & on-ground counsel ledger</SectionTitle>
          <Card className="divide-y divide-slate-100">
            {payees.length === 0 && (
              <div className="px-4 py-6 text-center text-slate-500 text-[14px]">
                <Users2 className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                No payouts yet. Use “Paid proxy” on a client to add one.
              </div>
            )}
            {payees.map((p) => (
              <div key={p.name} className="flex items-center gap-3 px-4 py-3">
                <Avatar name={p.name} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{p.name}</p>
                  <p className="text-[13px] text-slate-500 truncate">
                    {p.role} · {p.matters.size} matter{p.matters.size > 1 ? 's' : ''} · {p.entries} entr{p.entries > 1 ? 'ies' : 'y'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-slate-800">{formatINR(p.paid)}</p>
                  {p.pending > 0 && <p className="text-[12px] font-bold text-rose-600">{formatINR(p.pending)} to pay</p>}
                </div>
                {p.phone && (
                  <button
                    onClick={() =>
                      openWhatsApp(
                        p.phone,
                        `Dear ${p.name},\n\nAccount summary from ${profile.advocateName}:\n• Paid so far: ${formatINR(p.paid)}${p.pending ? `\n• Pending: ${formatINR(p.pending)} (will be cleared shortly)` : ''}\n• Matters: ${[...p.matters].join(', ')}\n\nRegards`
                      )
                    }
                    className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"
                    aria-label="WhatsApp"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </Card>
        </div>
      )}

      {view === 'matters' && (
        <Card className="divide-y divide-slate-100">
          {byProfit.map((c) => {
            const fee = getTotalQuoted(c);
            const oop = getOutOfPocket(c);
            const keep = fee > 0 ? Math.max(0, Math.min(100, ((fee - oop) / fee) * 100)) : 0;
            return (
              <button key={c.id} onClick={() => openClient(c.id)} className="w-full px-4 py-3 text-left active:bg-slate-50">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 truncate">{c.clientName}</span>
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-600 shrink-0">
                    {formatINR(getNetProfit(c))} <ChevronRight className="w-4 h-4 text-slate-300" />
                  </span>
                </div>
                <div className="flex h-2 rounded-full overflow-hidden bg-slate-100 mt-2">
                  <div className="bg-emerald-500" style={{ width: `${keep}%` }} />
                  <div className="bg-rose-300" style={{ width: `${fee > 0 ? 100 - keep : 0}%` }} />
                </div>
                <p className="text-[12px] text-slate-500 mt-1">
                  Fee {formatINR(fee)} · Proxy/OOP {formatINR(oop)}
                </p>
              </button>
            );
          })}
        </Card>
      )}

      <button
        onClick={() => downloadTextFile(`NyayaDesk_Ledger_${todayISO()}.csv`, ledgerCsv(clients), 'text/csv')}
        className="w-full h-12 rounded-2xl bg-white border border-slate-200 text-slate-800 font-semibold inline-flex items-center justify-center gap-2"
      >
        <Download className="w-5 h-5" /> Export full ledger (Excel / CSV)
      </button>
    </div>
  );
};

const Tile: React.FC<{ label: string; value: string; cls?: string }> = ({ label, value, cls }) => (
  <Card className="p-3.5">
    <p className="text-[12px] text-slate-500 font-medium">{label}</p>
    <p className={`text-[17px] font-bold mt-0.5 ${cls || 'text-slate-900'}`}>{value}</p>
  </Card>
);
