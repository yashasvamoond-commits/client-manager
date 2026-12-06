import React, { useMemo, useState } from 'react';
import {
  Search,
  Phone,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  FileText,
  Scale,
  IndianRupee,
  CalendarDays,
  Plus,
  Users,
  CheckCircle2,
  BookOpen,
  FileSpreadsheet,
  Send,
  HandCoins
} from 'lucide-react';
import { AdvocateProfile, ClientMatter, ExpenseRecord, PaymentRecord } from '../types';
import {
  daysFromToday,
  formatDate,
  formatINR,
  getBalanceDue,
  getNetInHand,
  getNetProfit,
  getOutOfPocket,
  getOutOfPocketPending,
  getProfitMargin,
  getTotalPaid,
  getTotalQuoted,
  openExternal,
  openWhatsApp,
  printLegalDocument,
  relativeDayLabel
} from '../utils';
import { buildClientStatementHtml, buildProfitSheetHtml, buildReceiptHtml } from '../statements';
import { Avatar, Card, EmptyState, SectionTitle, Segmented } from './ui';
import { SheetState } from './Sheets';

interface ClientsModuleProps {
  clients: ClientMatter[];
  setClients: React.Dispatch<React.SetStateAction<ClientMatter[]>>;
  profile: AdvocateProfile;
  openClientId: string | null;
  setOpenClientId: (id: string | null) => void;
  setSheet: (s: SheetState) => void;
  notify: (msg: string) => void;
  onOpenDrafterForClient: (
    client: ClientMatter,
    docType: 'Fee Quotation' | 'Engagement / Retainer Agreement' | 'Vakalatnama'
  ) => void;
  onJumpToSectionSearch?: (query: string) => void;
}

type Filter = 'Active' | 'Dues' | 'ToPay' | 'Closed' | 'All';

export const ClientsModule: React.FC<ClientsModuleProps> = (props) => {
  const { clients, openClientId } = props;
  const client = clients.find((c) => c.id === openClientId) || null;
  if (client) return <ClientDetail {...props} client={client} />;
  return <ClientList {...props} />;
};

/* ============================================================================= */
/*  LIST                                                                          */
/* ============================================================================= */
const ClientList: React.FC<ClientsModuleProps> = ({ clients, setOpenClientId, setSheet }) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('Active');

  const counts = useMemo(
    () => ({
      Active: clients.filter((c) => c.status === 'Active').length,
      Dues: clients.filter((c) => getBalanceDue(c) > 0).length,
      ToPay: clients.filter((c) => getOutOfPocketPending(c) > 0).length,
      Closed: clients.filter((c) => c.status === 'Closed').length,
      All: clients.length
    }),
    [clients]
  );

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients
      .filter((c) => {
        if (filter === 'Active' && c.status !== 'Active') return false;
        if (filter === 'Closed' && c.status !== 'Closed') return false;
        if (filter === 'Dues' && getBalanceDue(c) <= 0) return false;
        if (filter === 'ToPay' && getOutOfPocketPending(c) <= 0) return false;
        if (!q) return true;
        return [c.clientName, c.matterTitle, c.courtName, c.caseNumber, c.phone, c.sectionsInvolved, c.proxyName, c.opposingParty]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      })
      .sort((a, b) => {
        // Upcoming hearings first, then name
        const da = daysFromToday(a.nextHearingDate);
        const db = daysFromToday(b.nextHearingDate);
        const ka = da === null || da < 0 ? 9999 : da;
        const kb = db === null || db < 0 ? 9999 : db;
        return ka - kb || a.clientName.localeCompare(b.clientName);
      });
  }, [clients, search, filter]);

  const chips: Array<{ id: Filter; label: string }> = [
    { id: 'Active', label: 'Active' },
    { id: 'Dues', label: 'Fee due' },
    { id: 'ToPay', label: 'Proxy to pay' },
    { id: 'Closed', label: 'Closed' },
    { id: 'All', label: 'All' }
  ];

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, case no., court, proxy…"
          className="w-full h-12 pl-11 pr-4 rounded-2xl bg-white border border-slate-200/70 text-[16px] placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-brand-100 focus:border-brand-500"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
        {chips.map((ch) => (
          <button
            key={ch.id}
            onClick={() => setFilter(ch.id)}
            className={`shrink-0 px-3.5 py-2 rounded-full text-[13px] font-semibold transition ${
              filter === ch.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 border border-slate-200/70'
            }`}
          >
            {ch.label} <span className={filter === ch.id ? 'text-slate-400' : 'text-slate-400'}>{counts[ch.id]}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users className="w-7 h-7" />}
            title={clients.length === 0 ? 'No clients yet' : 'Nothing here'}
            text={clients.length === 0 ? 'Add your first client in a few seconds.' : 'Try another filter or search.'}
            action={
              <button
                onClick={() => setSheet({ kind: 'client' })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-brand-600 text-white font-semibold"
              >
                <Plus className="w-5 h-5" /> New client
              </button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {list.map((c) => (
            <ClientCard key={c.id} c={c} onOpen={() => setOpenClientId(c.id)} />
          ))}
        </div>
      )}
    </div>
  );
};

const ClientCard: React.FC<{ c: ClientMatter; onOpen: () => void }> = ({ c, onOpen }) => {
  const fee = getTotalQuoted(c);
  const paid = getTotalPaid(c);
  const due = getBalanceDue(c);
  const profit = getNetProfit(c);
  const pct = fee > 0 ? Math.min(100, Math.round((paid / fee) * 100)) : 0;
  const dd = daysFromToday(c.nextHearingDate);
  const overdue = c.status === 'Active' && dd !== null && dd < 0;

  return (
    <Card onClick={onOpen} className="p-4">
      <div className="flex items-start gap-3">
        <Avatar name={c.clientName} />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-[16px] text-slate-900 leading-snug truncate">{c.clientName}</h3>
            <ChevronRight className="w-5 h-5 text-slate-300 shrink-0" />
          </div>
          <p className="text-[13px] text-slate-500 line-clamp-1">{c.matterTitle}</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {c.nextHearingDate && (
              <span
                className={`inline-flex items-center gap-1 text-[12px] font-semibold px-2 py-0.5 rounded-md ${
                  overdue ? 'bg-rose-50 text-rose-700' : dd !== null && dd <= 1 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                {overdue ? `Update date (${formatDate(c.nextHearingDate, false)})` : relativeDayLabel(c.nextHearingDate)}
              </span>
            )}
            {c.status !== 'Active' && (
              <span className="text-[12px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-500">{c.status}</span>
            )}
            {getOutOfPocketPending(c) > 0 && (
              <span className="text-[12px] font-semibold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700">
                Proxy {formatINR(getOutOfPocketPending(c))} to pay
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100 text-center">
        <div>
          <p className="text-[11px] text-slate-400 font-medium">Fee</p>
          <p className="text-[14px] font-semibold text-slate-800">{formatINR(fee)}</p>
        </div>
        <div>
          <p className="text-[11px] text-slate-400 font-medium">{due > 0 ? 'Due' : 'Received'}</p>
          <p className={`text-[14px] font-semibold ${due > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
            {due > 0 ? formatINR(due) : 'Full ✓'}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-400 font-medium">My profit</p>
          <p className="text-[14px] font-semibold text-emerald-600">{formatINR(profit)}</p>
        </div>
      </div>
      {fee > 0 && (
        <div className="h-1.5 rounded-full bg-slate-100 mt-2.5 overflow-hidden">
          <div className={`h-full rounded-full ${due === 0 ? 'bg-emerald-500' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} />
        </div>
      )}
    </Card>
  );
};

/* ============================================================================= */
/*  DETAIL                                                                        */
/* ============================================================================= */
type LedgerRow =
  | { kind: 'in'; date: string; rec: PaymentRecord }
  | { kind: 'out'; date: string; rec: ExpenseRecord };

const ClientDetail: React.FC<ClientsModuleProps & { client: ClientMatter }> = ({
  client: c,
  setClients,
  profile,
  setOpenClientId,
  setSheet,
  notify,
  onOpenDrafterForClient,
  onJumpToSectionSearch
}) => {
  const [tab, setTab] = useState<'money' | 'hearings' | 'details'>('money');
  const [expanded, setExpanded] = useState<string | null>(null);

  const fee = getTotalQuoted(c);
  const paid = getTotalPaid(c);
  const due = getBalanceDue(c);
  const oop = getOutOfPocket(c);
  const oopPending = getOutOfPocketPending(c);
  const profit = getNetProfit(c);
  const inHand = getNetInHand(c);
  const pct = fee > 0 ? Math.min(100, Math.round((paid / fee) * 100)) : 0;

  const ledger: LedgerRow[] = useMemo(
    () =>
      [
        ...c.payments.map((p) => ({ kind: 'in' as const, date: p.date, rec: p })),
        ...c.expenses.map((x) => ({ kind: 'out' as const, date: x.date, rec: x }))
      ].sort((a, b) => b.date.localeCompare(a.date)),
    [c.payments, c.expenses]
  );

  const update = (fn: (c: ClientMatter) => ClientMatter) =>
    setClients((prev) => prev.map((x) => (x.id === c.id ? fn(x) : x)));

  const deletePayment = (id: string) => {
    if (!window.confirm('Delete this payment entry?')) return;
    update((x) => ({ ...x, payments: x.payments.filter((p) => p.id !== id) }));
    notify('Payment deleted');
  };
  const deleteExpense = (id: string) => {
    if (!window.confirm('Delete this payout entry?')) return;
    update((x) => ({ ...x, expenses: x.expenses.filter((p) => p.id !== id) }));
    notify('Payout deleted');
  };
  const markExpensePaid = (id: string) => {
    update((x) => ({ ...x, expenses: x.expenses.map((p) => (p.id === id ? { ...p, status: 'Paid' } : p)) }));
    notify('Marked as paid');
  };
  const deleteHearing = (id: string) => {
    if (!window.confirm('Delete this hearing entry?')) return;
    update((x) => ({ ...x, hearings: x.hearings.filter((h) => h.id !== id) }));
  };
  const deleteClient = () => {
    if (!window.confirm(`Delete ${c.clientName} and all entries permanently?`)) return;
    setClients((prev) => prev.filter((x) => x.id !== c.id));
    setOpenClientId(null);
    notify('Client deleted');
  };

  const feeReminder = () =>
    openWhatsApp(
      c.phone,
      `Dear ${c.clientName},\n\nGreetings from ${profile.chamberName}.\n\nMatter: "${c.matterTitle}"${c.nextHearingDate ? `\nNext date: ${formatDate(c.nextHearingDate)}` : ''}\n\n• Total fee: ${formatINR(fee)}\n• Received: ${formatINR(paid)}\n• Balance: ${formatINR(due)}${profile.upiId ? `\n\nUPI: ${profile.upiId}` : ''}\n\nRegards,\n${profile.advocateName}`
    );

  const proxyBrief = () =>
    openWhatsApp(
      c.proxyPhone,
      `Dear ${c.proxyName || 'Counsel'},\n\nKindly appear on my behalf:\n\n• Client: ${c.clientName}\n• Matter: ${c.matterTitle}\n• Court: ${c.courtName || '—'}${c.caseNumber ? `\n• Case No.: ${c.caseNumber}` : ''}\n• Date: ${c.nextHearingDate ? formatDate(c.nextHearingDate) : '—'}\n• Stage: ${c.stage}${c.sectionsInvolved ? `\n• Sections: ${c.sectionsInvolved}` : ''}\n\nPlease share the next date & order after the hearing.\n\nRegards,\n${profile.advocateName}`
    );

  return (
    <div className="space-y-4 pb-4">
      {/* Top bar */}
      <div className="flex items-center justify-between -mt-1">
        <button onClick={() => setOpenClientId(null)} className="inline-flex items-center gap-0.5 text-brand-600 font-semibold text-[16px] py-1 -ml-1.5">
          <ChevronLeft className="w-6 h-6" /> Clients
        </button>
        <button
          onClick={() => setSheet({ kind: 'client', editId: c.id })}
          className="inline-flex items-center gap-1.5 text-brand-600 font-semibold text-[15px] px-2 py-1"
        >
          <Pencil className="w-4 h-4" /> Edit
        </button>
      </div>

      {/* Header */}
      <div className="flex items-start gap-3.5">
        <Avatar name={c.clientName} size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[22px] font-bold text-slate-900 leading-tight">{c.clientName}</h2>
          <p className="text-[14px] text-slate-500 mt-0.5">{c.matterTitle}</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <span className={`text-[12px] font-semibold px-2 py-0.5 rounded-md ${c.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
              {c.status}
            </span>
            <span className="text-[12px] font-semibold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">{c.stage}</span>
            {c.nextHearingDate && (
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                <CalendarDays className="w-3.5 h-3.5" /> {formatDate(c.nextHearingDate)} · {relativeDayLabel(c.nextHearingDate)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Contact actions */}
      <div className="grid grid-cols-4 gap-2">
        <ActionTile icon={<Phone className="w-5 h-5" />} label="Call" disabled={!c.phone} onClick={() => openExternal(`tel:${c.phone}`)} />
        <ActionTile icon={<MessageCircle className="w-5 h-5" />} label="WhatsApp" disabled={!c.phone} onClick={() => openWhatsApp(c.phone, `Dear ${c.clientName},\n\n`)} />
        <ActionTile icon={<IndianRupee className="w-5 h-5" />} label="Remind fee" disabled={!c.phone || due <= 0} onClick={feeReminder} />
        <ActionTile icon={<Send className="w-5 h-5" />} label="Brief proxy" disabled={!c.proxyPhone} onClick={proxyBrief} />
      </div>

      {/* Settlement card */}
      <Card className="p-4 overflow-hidden">
        <div className="space-y-2 text-[15px]">
          <Row label="Fee agreed with client" value={formatINR(fee)} />
          <Row
            label={
              <span>
                Proxy / out-of-pocket
                {oopPending > 0 && <span className="ml-1.5 text-[12px] font-semibold text-rose-600">({formatINR(oopPending)} to pay)</span>}
              </span>
            }
            value={`− ${formatINR(oop)}`}
            valueCls="text-rose-600"
          />
          <div className="flex items-center justify-between pt-2.5 border-t border-dashed border-slate-200">
            <span className="font-bold text-slate-900">Your profit</span>
            <span className="text-right">
              <span className={`text-[22px] font-bold ${profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatINR(profit)}</span>
              {fee > 0 && <span className="block text-[12px] text-slate-400 -mt-0.5">{getProfitMargin(c)}% of fee</span>}
            </span>
          </div>
        </div>

        <div className="mt-4 rounded-2xl bg-slate-50 p-3.5">
          <div className="flex justify-between text-[13px] font-medium">
            <span className="text-slate-500">
              Received <strong className="text-slate-800">{formatINR(paid)}</strong>
            </span>
            <span className={due > 0 ? 'text-amber-600 font-semibold' : 'text-emerald-600 font-semibold'}>
              {due > 0 ? `${formatINR(due)} due` : 'Fully paid ✓'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-200 mt-2 overflow-hidden">
            <div className={`h-full rounded-full ${due === 0 ? 'bg-emerald-500' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} />
          </div>
          <p className="text-[12px] text-slate-500 mt-2">
            In hand today (received − paid out): <strong className="text-slate-800">{formatINR(inHand)}</strong>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mt-3.5">
          <button
            onClick={() => setSheet({ kind: 'payment', clientId: c.id })}
            className="h-12 rounded-2xl bg-emerald-600 active:bg-emerald-700 text-white font-semibold text-[15px] inline-flex items-center justify-center gap-1.5"
          >
            <ArrowDownLeft className="w-5 h-5" /> Fee received
          </button>
          <button
            onClick={() => setSheet({ kind: 'expense', clientId: c.id })}
            className="h-12 rounded-2xl bg-rose-50 active:bg-rose-100 text-rose-700 font-semibold text-[15px] inline-flex items-center justify-center gap-1.5"
          >
            <ArrowUpRight className="w-5 h-5" /> Paid proxy
          </button>
        </div>
      </Card>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'money', label: `Money (${ledger.length})` },
          { value: 'hearings', label: `Hearings (${c.hearings.length})` },
          { value: 'details', label: 'Details & docs' }
        ]}
      />

      {/* MONEY */}
      {tab === 'money' && (
        <div className="space-y-3">
          <Card className="divide-y divide-slate-100">
            {ledger.length === 0 && (
              <EmptyState icon={<HandCoins className="w-7 h-7" />} title="No entries yet" text="Record fees received and proxy payouts here." />
            )}
            {ledger.map((row) => {
              const isIn = row.kind === 'in';
              const id = row.rec.id;
              const open = expanded === id;
              const pending = !isIn && (row.rec as ExpenseRecord).status === 'To Pay';
              return (
                <div key={id}>
                  <button onClick={() => setExpanded(open ? null : id)} className="w-full flex items-center gap-3 px-4 py-3.5 text-left active:bg-slate-50">
                    <span
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        isIn ? 'bg-emerald-50 text-emerald-600' : pending ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {isIn ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold text-[15px] text-slate-900 truncate">
                        {isIn
                          ? (row.rec as PaymentRecord).milestone || 'Fee received'
                          : (row.rec as ExpenseRecord).paidTo || (row.rec as ExpenseRecord).payeeRole || 'Out-of-pocket'}
                      </span>
                      <span className="block text-[13px] text-slate-500 truncate">
                        {formatDate(row.date)} ·{' '}
                        {isIn
                          ? `${(row.rec as PaymentRecord).mode.replace(' (NEFT/RTGS/IMPS)', '')}`
                          : `${(row.rec as ExpenseRecord).payeeRole} · ${(row.rec as ExpenseRecord).description}`}
                      </span>
                    </span>
                    <span className="text-right shrink-0">
                      <span className={`block font-bold text-[15px] ${isIn ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {isIn ? '+' : '−'} {formatINR(row.rec.amount)}
                      </span>
                      {pending && <span className="block text-[11px] font-bold text-amber-600 uppercase">To pay</span>}
                    </span>
                  </button>
                  {open && (
                    <div className="flex flex-wrap gap-2 px-4 pb-3.5 -mt-1 pl-[68px]">
                      {isIn ? (
                        <>
                          <SmallBtn onClick={() => printLegalDocument(`Receipt_${(row.rec as PaymentRecord).receiptNo}`, buildReceiptHtml(profile, c, row.rec as PaymentRecord))}>
                            <Receipt className="w-4 h-4" /> Receipt
                          </SmallBtn>
                          <SmallBtn tone="red" onClick={() => deletePayment(id)}>
                            <Trash2 className="w-4 h-4" /> Delete
                          </SmallBtn>
                        </>
                      ) : (
                        <>
                          {pending && (
                            <SmallBtn tone="green" onClick={() => markExpensePaid(id)}>
                              <CheckCircle2 className="w-4 h-4" /> Mark paid
                            </SmallBtn>
                          )}
                          <SmallBtn onClick={() => setSheet({ kind: 'expense', clientId: c.id, editId: id })}>
                            <Pencil className="w-4 h-4" /> Edit
                          </SmallBtn>
                          {(row.rec as ExpenseRecord).payeePhone && (
                            <SmallBtn
                              onClick={() =>
                                openWhatsApp(
                                  (row.rec as ExpenseRecord).payeePhone,
                                  `Dear ${(row.rec as ExpenseRecord).paidTo || ''},\n\n${pending ? 'Your fee of' : 'Sent'} ${formatINR(row.rec.amount)} for ${(row.rec as ExpenseRecord).description} in ${c.clientName} matter${pending ? ' will be paid shortly.' : '. Kindly confirm receipt.'}\n\nRegards,\n${profile.advocateName}`
                                )
                              }
                            >
                              <MessageCircle className="w-4 h-4" /> WhatsApp
                            </SmallBtn>
                          )}
                          <SmallBtn tone="red" onClick={() => deleteExpense(id)}>
                            <Trash2 className="w-4 h-4" /> Delete
                          </SmallBtn>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </Card>
          <div className="grid grid-cols-2 gap-2.5">
            <DocBtn icon={<FileText className="w-5 h-5" />} title="Client statement" text="Fee, paid & balance" onClick={() => printLegalDocument(`Statement_${c.clientName}`, buildClientStatementHtml(profile, c))} />
            <DocBtn icon={<FileSpreadsheet className="w-5 h-5" />} title="Profit sheet" text="Proxy payouts & profit" onClick={() => printLegalDocument(`Profit_Sheet_${c.clientName}`, buildProfitSheetHtml(profile, c))} />
          </div>
        </div>
      )}

      {/* HEARINGS */}
      {tab === 'hearings' && (
        <div className="space-y-3">
          <button
            onClick={() => setSheet({ kind: 'hearing', clientId: c.id })}
            className="w-full h-12 rounded-2xl bg-slate-900 text-white font-semibold inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-5 h-5" /> Log hearing / next date
          </button>
          {c.hearings.length === 0 ? (
            <Card>
              <EmptyState icon={<CalendarDays className="w-7 h-7" />} title="No hearings logged" />
            </Card>
          ) : (
            <Card className="p-4">
              <ol className="relative border-l-2 border-slate-100 ml-2 space-y-5">
                {c.hearings.map((h) => (
                  <li key={h.id} className="pl-5 relative">
                    <span className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-brand-500 ring-4 ring-white" />
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13px] text-slate-400 font-medium">{formatDate(h.date)}</p>
                        <p className="font-semibold text-slate-900">{h.purpose}</p>
                        {h.outcome && <p className="text-[14px] text-slate-600 mt-0.5">{h.outcome}</p>}
                        {h.nextDate && (
                          <p className="text-[13px] font-semibold text-amber-700 mt-1">Next date → {formatDate(h.nextDate)}</p>
                        )}
                      </div>
                      <button onClick={() => deleteHearing(h.id)} className="p-1.5 text-slate-300 active:text-rose-500" aria-label="Delete hearing">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      )}

      {/* DETAILS */}
      {tab === 'details' && (
        <div className="space-y-4">
          <Card className="divide-y divide-slate-100 text-[15px]">
            <Detail label="Court" value={c.courtName} />
            <Detail label="Case / FIR / CNR" value={c.caseNumber} />
            <Detail label="Case type" value={c.caseType} />
            <Detail label="Opposite party" value={c.opposingParty} />
            <Detail label="Opposing counsel" value={c.opposingCounsel} />
            <Detail label="Proxy / on-ground" value={[c.proxyName, c.proxyPhone].filter(Boolean).join(' · ')} />
            <Detail label="Phone" value={c.phone} />
            <Detail label="Email" value={c.email} />
            <Detail label="Address" value={c.address} />
            <Detail label="Relation" value={c.fatherOrSpouseName} />
            <Detail label="ID ref." value={c.idProofRef} />
            <Detail label="Client since" value={formatDate(c.createdAt)} />
            {c.sectionsInvolved && (
              <div className="px-4 py-3">
                <p className="text-[13px] text-slate-400">Acts & sections</p>
                <p className="font-medium text-slate-800">{c.sectionsInvolved}</p>
                {onJumpToSectionSearch && (
                  <button onClick={() => onJumpToSectionSearch(c.sectionsInvolved || '')} className="mt-1.5 inline-flex items-center gap-1 text-[14px] font-semibold text-brand-600">
                    <BookOpen className="w-4 h-4" /> Open in Bare Acts
                  </button>
                )}
              </div>
            )}
            {c.notes && (
              <div className="px-4 py-3">
                <p className="text-[13px] text-slate-400">Notes</p>
                <p className="text-slate-700 whitespace-pre-wrap">{c.notes}</p>
              </div>
            )}
          </Card>

          <div>
            <SectionTitle>Draft documents</SectionTitle>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <DocBtn icon={<FileText className="w-5 h-5" />} title="Engagement agreement" onClick={() => onOpenDrafterForClient(c, 'Engagement / Retainer Agreement')} />
              <DocBtn icon={<IndianRupee className="w-5 h-5" />} title="Fee quotation" onClick={() => onOpenDrafterForClient(c, 'Fee Quotation')} />
              <DocBtn icon={<Scale className="w-5 h-5" />} title="Vakalatnama" onClick={() => onOpenDrafterForClient(c, 'Vakalatnama')} />
            </div>
          </div>

          <button onClick={deleteClient} className="w-full h-12 rounded-2xl bg-white border border-rose-200 text-rose-600 font-semibold inline-flex items-center justify-center gap-2">
            <Trash2 className="w-5 h-5" /> Delete client
          </button>
        </div>
      )}
    </div>
  );
};

/* ---------------- small pieces ---------------- */
const ActionTile: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }> = ({ icon, label, onClick, disabled }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className="flex flex-col items-center justify-center gap-1 py-3 rounded-2xl bg-white border border-slate-200/60 text-brand-600 active:bg-slate-50 disabled:text-slate-300 disabled:bg-slate-50"
  >
    {icon}
    <span className="text-[12px] font-semibold">{label}</span>
  </button>
);

const Row: React.FC<{ label: React.ReactNode; value: string; valueCls?: string }> = ({ label, value, valueCls }) => (
  <div className="flex items-center justify-between gap-3">
    <span className="text-slate-500">{label}</span>
    <span className={`font-semibold ${valueCls || 'text-slate-800'}`}>{value}</span>
  </div>
);

const Detail: React.FC<{ label: string; value?: string }> = ({ label, value }) =>
  value ? (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <span className="text-slate-400 shrink-0">{label}</span>
      <span className="text-slate-800 font-medium text-right break-words min-w-0">{value}</span>
    </div>
  ) : null;

const SmallBtn: React.FC<{ onClick: () => void; children: React.ReactNode; tone?: 'red' | 'green' }> = ({ onClick, children, tone }) => (
  <button
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-semibold ${
      tone === 'red' ? 'bg-rose-50 text-rose-600' : tone === 'green' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'
    }`}
  >
    {children}
  </button>
);

const DocBtn: React.FC<{ icon: React.ReactNode; title: string; text?: string; onClick: () => void }> = ({ icon, title, text, onClick }) => (
  <button onClick={onClick} className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-slate-200/60 text-left active:bg-slate-50">
    <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">{icon}</span>
    <span className="min-w-0">
      <span className="block font-semibold text-[14px] text-slate-900 leading-tight">{title}</span>
      {text && <span className="block text-[12px] text-slate-500">{text}</span>}
    </span>
  </button>
);
