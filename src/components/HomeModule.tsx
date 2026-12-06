import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarPlus,
  CalendarDays,
  AlertTriangle,
  ChevronRight,
  MessageCircle,
  ShieldCheck,
  Wallet
} from 'lucide-react';
import { AdvocateProfile, ClientMatter } from '../types';
import {
  LAST_BACKUP_KEY,
  daysFromToday,
  formatDate,
  formatINR,
  getBalanceDue,
  getNetProfit,
  getOutOfPocket,
  getOutOfPocketPending,
  getTotalPaid,
  getTotalQuoted,
  openWhatsApp,
  relativeDayLabel
} from '../utils';
import { Period, periodRange, totalsBetween } from '../finance';
import { Avatar, Card, SectionTitle } from './ui';
import { SheetState } from './Sheets';

interface Props {
  clients: ClientMatter[];
  profile: AdvocateProfile;
  setSheet: (s: SheetState) => void;
  openClient: (id: string) => void;
  goTo: (tab: 'clients' | 'diary' | 'money' | 'more' | 'tools') => void;
  onBackup: () => void;
}

export const HomeModule: React.FC<Props> = ({ clients, profile, setSheet, openClient, goTo, onBackup }) => {
  const [period, setPeriod] = useState<Period>('month');
  const range = periodRange(period);

  const stats = useMemo(() => {
    if (period === 'all') {
      const fee = clients.reduce((s, c) => s + getTotalQuoted(c), 0);
      const oop = clients.reduce((s, c) => s + getOutOfPocket(c), 0);
      const received = clients.reduce((s, c) => s + getTotalPaid(c), 0);
      const due = clients.reduce((s, c) => s + getBalanceDue(c), 0);
      return { headline: fee - oop, received, paidOut: oop, due, headlineLabel: 'Total profit (fees − proxy & out-of-pocket)' };
    }
    const t = totalsBetween(clients, range.from, range.to);
    const due = clients.reduce((s, c) => s + getBalanceDue(c), 0);
    return { headline: t.net, received: t.received, paidOut: t.paidOut, due, headlineLabel: `My earnings · ${range.label}` };
  }, [clients, period, range.from, range.to, range.label]);

  const upcoming = useMemo(
    () =>
      clients
        .filter((c) => c.status === 'Active' && c.nextHearingDate)
        .map((c) => ({ c, d: daysFromToday(c.nextHearingDate) as number }))
        .filter((x) => x.d >= 0 && x.d <= 7)
        .sort((a, b) => a.d - b.d),
    [clients]
  );
  const stale = useMemo(
    () => clients.filter((c) => c.status === 'Active' && c.nextHearingDate && (daysFromToday(c.nextHearingDate) as number) < 0),
    [clients]
  );
  const dues = useMemo(
    () => clients.filter((c) => getBalanceDue(c) > 0).sort((a, b) => getBalanceDue(b) - getBalanceDue(a)).slice(0, 4),
    [clients]
  );
  const proxyPending = clients.reduce((s, c) => s + getOutOfPocketPending(c), 0);

  const lastBackup = localStorage.getItem(LAST_BACKUP_KEY);
  const backupAge = lastBackup ? daysFromToday(lastBackup.slice(0, 10)) : null;
  const needsBackup = clients.length > 0 && (backupAge === null || backupAge < -14);

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-slate-500">{formatDate(new Date().toISOString().slice(0, 10))}</p>
        <h2 className="text-[26px] font-bold tracking-tight text-slate-900 leading-tight">
          {greet}, {profile.advocateName.replace(/^Adv\.?\s*/i, '').split(' ')[0] || 'Advocate'}
        </h2>
      </div>

      {/* Earnings hero */}
      <div className="rounded-3xl p-5 text-white bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 shadow-lg shadow-indigo-600/20">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-medium text-indigo-100 truncate">{stats.headlineLabel}</p>
          <Wallet className="w-5 h-5 text-indigo-200 shrink-0" />
        </div>
        <p className="text-[34px] font-bold tracking-tight mt-1">{formatINR(stats.headline)}</p>
        <div className="grid grid-cols-3 gap-2 mt-4">
          <MiniStat label="Received" value={formatINR(stats.received)} />
          <MiniStat label={period === 'all' ? 'Proxy & OOP' : 'Paid proxies'} value={`− ${formatINR(stats.paidOut)}`} />
          <MiniStat label="To collect" value={formatINR(stats.due)} />
        </div>
        <div className="mt-4">
          <div className="flex p-1 rounded-xl bg-white/15">
            {(
              [
                ['month', 'This month'],
                ['lastMonth', 'Last month'],
                ['fy', 'This FY'],
                ['all', 'All']
              ] as Array<[Period, string]>
            ).map(([v, l]) => (
              <button
                key={v}
                onClick={() => setPeriod(v)}
                className={`flex-1 py-1.5 rounded-lg text-[12px] font-semibold ${period === v ? 'bg-white text-indigo-700' : 'text-indigo-100'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quick add */}
      <div className="grid grid-cols-4 gap-2.5">
        <Quick icon={<UserPlus className="w-6 h-6" />} label="Client" tone="bg-indigo-50 text-indigo-600" onClick={() => setSheet({ kind: 'client' })} />
        <Quick icon={<ArrowDownLeft className="w-6 h-6" />} label="Fee in" tone="bg-emerald-50 text-emerald-600" onClick={() => setSheet({ kind: 'payment' })} disabled={!clients.length} />
        <Quick icon={<ArrowUpRight className="w-6 h-6" />} label="Paid proxy" tone="bg-rose-50 text-rose-600" onClick={() => setSheet({ kind: 'expense' })} disabled={!clients.length} />
        <Quick icon={<CalendarPlus className="w-6 h-6" />} label="Hearing" tone="bg-amber-50 text-amber-700" onClick={() => setSheet({ kind: 'hearing' })} disabled={!clients.length} />
      </div>

      {needsBackup && (
        <button onClick={onBackup} className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-sky-50 border border-sky-100 text-left">
          <ShieldCheck className="w-6 h-6 text-sky-600 shrink-0" />
          <span className="flex-1">
            <span className="block font-semibold text-sky-900 text-[15px]">Back up your data</span>
            <span className="block text-[13px] text-sky-700">
              {backupAge === null ? 'No backup yet.' : `Last backup ${Math.abs(backupAge)} days ago.`} Data lives only on this phone — tap to save a copy.
            </span>
          </span>
        </button>
      )}

      {/* Hearings */}
      <div>
        <SectionTitle
          action={
            <button onClick={() => goTo('diary')} className="text-[14px] font-semibold text-brand-600">
              Diary
            </button>
          }
        >
          Hearings this week
        </SectionTitle>
        <Card className="divide-y divide-slate-100">
          {upcoming.length === 0 && stale.length === 0 && (
            <p className="px-4 py-5 text-center text-[14px] text-slate-500">No hearings in the next 7 days.</p>
          )}
          {upcoming.map(({ c, d }) => (
            <button key={c.id} onClick={() => openClient(c.id)} className="w-full flex items-center gap-3 px-4 py-3 text-left active:bg-slate-50">
              <div className={`w-12 shrink-0 text-center rounded-xl py-1.5 ${d === 0 ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700'}`}>
                <p className="text-[10px] font-bold uppercase leading-none">{d === 0 ? 'Today' : d === 1 ? 'Tmrw' : formatDate(c.nextHearingDate, false).split(' ')[1]}</p>
                <p className="text-[18px] font-bold leading-tight">{c.nextHearingDate?.slice(8, 10)}</p>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 truncate">{c.clientName}</p>
                <p className="text-[13px] text-slate-500 truncate">{c.courtName || c.matterTitle}</p>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-300" />
            </button>
          ))}
          {stale.length > 0 && (
            <button onClick={() => goTo('diary')} className="w-full flex items-center gap-3 px-4 py-3 text-left bg-rose-50/50 active:bg-rose-50">
              <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
              <span className="flex-1 text-[14px] text-rose-700 font-semibold">
                {stale.length} case{stale.length > 1 ? 's' : ''} need a new next date
              </span>
              <ChevronRight className="w-5 h-5 text-rose-300" />
            </button>
          )}
        </Card>
      </div>

      {/* Dues */}
      {dues.length > 0 && (
        <div>
          <SectionTitle
            action={
              <button onClick={() => goTo('money')} className="text-[14px] font-semibold text-brand-600">
                Money
              </button>
            }
          >
            Fee to collect
          </SectionTitle>
          <Card className="divide-y divide-slate-100">
            {dues.map((c) => (
              <div key={c.id} className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => openClient(c.id)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
                  <Avatar name={c.clientName} size="sm" />
                  <span className="min-w-0">
                    <span className="block font-semibold text-slate-900 truncate">{c.clientName}</span>
                    <span className="block text-[13px] text-slate-500">
                      Profit {formatINR(getNetProfit(c))}
                      {c.nextHearingDate ? ` · ${relativeDayLabel(c.nextHearingDate)}` : ''}
                    </span>
                  </span>
                </button>
                <span className="font-bold text-amber-600 text-[15px]">{formatINR(getBalanceDue(c))}</span>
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
                    <MessageCircle className="w-4.5 h-4.5" />
                  </button>
                )}
              </div>
            ))}
          </Card>
        </div>
      )}

      {proxyPending > 0 && (
        <button onClick={() => goTo('money')} className="w-full flex items-center gap-3 p-4 rounded-2xl bg-white border border-rose-100 text-left">
          <span className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-5 h-5" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold text-slate-900">Proxy / counsel to pay</span>
            <span className="block text-[13px] text-slate-500">Promised but not yet handed over</span>
          </span>
          <span className="font-bold text-rose-600">{formatINR(proxyPending)}</span>
        </button>
      )}

      {clients.length === 0 && (
        <Card className="p-6 text-center">
          <CalendarDays className="w-10 h-10 text-indigo-400 mx-auto" />
          <p className="font-semibold text-slate-800 mt-2">Welcome to NyayaDesk</p>
          <p className="text-[14px] text-slate-500 mt-1">Tap “Client” above to add your first case.</p>
        </Card>
      )}
    </div>
  );
};

const MiniStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-2xl bg-white/10 px-2.5 py-2">
    <p className="text-[11px] text-indigo-100 font-medium truncate">{label}</p>
    <p className="text-[14px] font-bold truncate">{value}</p>
  </div>
);

const Quick: React.FC<{ icon: React.ReactNode; label: string; tone: string; onClick: () => void; disabled?: boolean }> = ({
  icon,
  label,
  tone,
  onClick,
  disabled
}) => (
  <button onClick={onClick} disabled={disabled} className="flex flex-col items-center gap-1.5 disabled:opacity-40">
    <span className={`w-full aspect-square max-w-[72px] rounded-[22px] flex items-center justify-center ${tone} active:scale-95 transition`}>{icon}</span>
    <span className="text-[12px] font-semibold text-slate-600">{label}</span>
  </button>
);

