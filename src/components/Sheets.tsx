import React, { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  IndianRupee,
  HandCoins,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  MessageCircle
} from 'lucide-react';
import {
  AdvocateProfile,
  CaseStage,
  CaseType,
  ClientMatter,
  ExpenseRecord,
  HearingNote,
  PayeeRole,
  PaymentMode,
  PaymentRecord
} from '../types';
import {
  PAYEE_ROLES,
  formatDate,
  formatINR,
  getBalanceDue,
  getNetProfit,
  getOutOfPocket,
  getTotalQuoted,
  nextReceiptNo,
  openWhatsApp,
  todayISO,
  uid
} from '../utils';
import { AmountInput, Field, PrimaryButton, Segmented, Sheet, inputCls, textareaCls } from './ui';

export type SheetState =
  | { kind: 'quick' }
  | { kind: 'client'; editId?: string }
  | { kind: 'payment'; clientId?: string }
  | { kind: 'expense'; clientId?: string; editId?: string }
  | { kind: 'hearing'; clientId?: string }
  | null;

export const CASE_TYPES: CaseType[] = [
  'Criminal (BNS / BNSS / IPC)',
  'Civil Suit / Property',
  'Matrimonial / Family',
  'Cheque Bounce (Sec. 138 NIA)',
  'Constitutional / Writ',
  'Commercial / Arbitration',
  'Corporate / NCLT / IBC',
  'Consumer / RERA',
  'Advisory / Transactional'
];

export const CASE_STAGES: CaseStage[] = [
  'Consultation / Pre-Litigation',
  'Notice / Drafting Stage',
  'Filing / Scrutiny',
  'Summons / Appearance',
  'Bail / Interim Relief',
  'Pleadings / Written Statement',
  'Evidence / Cross-Examination',
  'Final Arguments',
  'Reserved for Judgment',
  'Decreed / Disposed'
];

const PAY_MODES: Array<{ value: PaymentMode; label: string }> = [
  { value: 'UPI', label: 'UPI' },
  { value: 'Cash', label: 'Cash' },
  { value: 'Bank Transfer (NEFT/RTGS/IMPS)', label: 'Bank' },
  { value: 'Cheque', label: 'Cheque' }
];

interface CommonProps {
  clients: ClientMatter[];
  setClients: React.Dispatch<React.SetStateAction<ClientMatter[]>>;
  profile: AdvocateProfile;
  notify: (msg: string) => void;
}

/* ----------------------------------------------------------------------------- */
/*  Root that renders whichever sheet is open                                     */
/* ----------------------------------------------------------------------------- */
export const Sheets: React.FC<
  CommonProps & {
    sheet: SheetState;
    setSheet: (s: SheetState) => void;
    onClientCreated: (id: string) => void;
  }
> = ({ sheet, setSheet, onClientCreated, ...common }) => {
  const close = () => setSheet(null);
  if (!sheet) return null;
  return <SheetSwitch key={JSON.stringify(sheet)} sheet={sheet} setSheet={setSheet} onClientCreated={onClientCreated} close={close} {...common} />;
};

const SheetSwitch: React.FC<
  CommonProps & {
    sheet: NonNullable<SheetState>;
    setSheet: (s: SheetState) => void;
    onClientCreated: (id: string) => void;
    close: () => void;
  }
> = ({ sheet, setSheet, onClientCreated, close, ...common }) => {
  if (sheet.kind === 'quick') return <QuickAddSheet onPick={setSheet} onClose={close} hasClients={common.clients.length > 0} />;
  if (sheet.kind === 'client')
    return <ClientFormSheet {...common} editId={sheet.editId} onClose={close} onCreated={onClientCreated} />;
  if (sheet.kind === 'payment') return <PaymentSheet {...common} clientId={sheet.clientId} onClose={close} />;
  if (sheet.kind === 'expense')
    return <ExpenseSheet {...common} clientId={sheet.clientId} editId={sheet.editId} onClose={close} />;
  if (sheet.kind === 'hearing') return <HearingSheet {...common} clientId={sheet.clientId} onClose={close} />;
  return null;
};

/* ----------------------------------------------------------------------------- */
/*  "+" menu                                                                      */
/* ----------------------------------------------------------------------------- */
const QuickAddSheet: React.FC<{ onPick: (s: SheetState) => void; onClose: () => void; hasClients: boolean }> = ({
  onPick,
  onClose,
  hasClients
}) => {
  const items: Array<{ icon: React.ReactNode; title: string; text: string; tone: string; go: SheetState }> = [
    {
      icon: <UserPlus className="w-6 h-6" />,
      title: 'New client / case',
      text: 'Name, matter & fee — 20 seconds',
      tone: 'bg-indigo-100 text-indigo-700',
      go: { kind: 'client' }
    },
    {
      icon: <IndianRupee className="w-6 h-6" />,
      title: 'Fee received',
      text: 'Money you got from a client',
      tone: 'bg-emerald-100 text-emerald-700',
      go: { kind: 'payment' }
    },
    {
      icon: <HandCoins className="w-6 h-6" />,
      title: 'Paid proxy / out-of-pocket',
      text: 'Proxy or on-ground counsel, clerk, filing…',
      tone: 'bg-rose-100 text-rose-700',
      go: { kind: 'expense' }
    },
    {
      icon: <CalendarPlus className="w-6 h-6" />,
      title: 'Hearing / next date',
      text: 'What happened & when is the next date',
      tone: 'bg-amber-100 text-amber-800',
      go: { kind: 'hearing' }
    }
  ];
  return (
    <Sheet open title="Add" subtitle="What would you like to add?" onClose={onClose}>
      <div className="space-y-2.5 pb-2">
        {items.map((it, i) => {
          const disabled = i > 0 && !hasClients;
          return (
            <button
              key={it.title}
              type="button"
              disabled={disabled}
              onClick={() => onPick(it.go)}
              className="w-full flex items-center gap-4 p-3.5 rounded-2xl bg-slate-50 active:bg-slate-100 text-left disabled:opacity-40"
            >
              <span className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${it.tone}`}>{it.icon}</span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold text-slate-900">{it.title}</span>
                <span className="block text-[13px] text-slate-500">{disabled ? 'Add a client first' : it.text}</span>
              </span>
              <ArrowRight className="w-5 h-5 text-slate-300" />
            </button>
          );
        })}
      </div>
    </Sheet>
  );
};

/* ----------------------------------------------------------------------------- */
/*  Client picker (native select = iOS wheel picker)                              */
/* ----------------------------------------------------------------------------- */
const ClientPicker: React.FC<{ clients: ClientMatter[]; value: string; onChange: (id: string) => void }> = ({
  clients,
  value,
  onChange
}) => {
  const sorted = useMemo(
    () =>
      [...clients].sort((a, b) =>
        a.status === b.status ? a.clientName.localeCompare(b.clientName) : a.status === 'Active' ? -1 : 1
      ),
    [clients]
  );
  return (
    <Field label="Client">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${inputCls} appearance-none`}>
        <option value="">Select client…</option>
        {sorted.map((c) => (
          <option key={c.id} value={c.id}>
            {c.clientName}
            {c.matterTitle ? ` — ${c.matterTitle.slice(0, 40)}` : ''}
          </option>
        ))}
      </select>
    </Field>
  );
};

/* ----------------------------------------------------------------------------- */
/*  New / Edit client                                                             */
/* ----------------------------------------------------------------------------- */
const emptyForm = {
  clientName: '',
  phone: '',
  matterTitle: '',
  courtName: '',
  quotedFee: '',
  advance: '',
  advanceMode: 'UPI' as PaymentMode,
  nextHearingDate: '',
  fatherOrSpouseName: '',
  email: '',
  address: '',
  idProofRef: '',
  caseType: 'Criminal (BNS / BNSS / IPC)' as CaseType,
  stage: 'Consultation / Pre-Litigation' as CaseStage,
  caseNumber: '',
  opposingParty: '',
  opposingCounsel: '',
  sectionsInvolved: '',
  clerkageAndMiscQuoted: '',
  proxyName: '',
  proxyPhone: '',
  notes: '',
  status: 'Active' as ClientMatter['status']
};

const ClientFormSheet: React.FC<CommonProps & { editId?: string; onClose: () => void; onCreated: (id: string) => void }> = ({
  clients,
  setClients,
  notify,
  editId,
  onClose,
  onCreated
}) => {
  const editing = clients.find((c) => c.id === editId) || null;
  const [f, setF] = useState(emptyForm);
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (editing) {
      setF({
        ...emptyForm,
        clientName: editing.clientName,
        phone: editing.phone,
        matterTitle: editing.matterTitle,
        courtName: editing.courtName,
        quotedFee: editing.quotedFee ? String(editing.quotedFee) : '',
        nextHearingDate: editing.nextHearingDate || '',
        fatherOrSpouseName: editing.fatherOrSpouseName || '',
        email: editing.email || '',
        address: editing.address || '',
        idProofRef: editing.idProofRef || '',
        caseType: editing.caseType,
        stage: editing.stage,
        caseNumber: editing.caseNumber || '',
        opposingParty: editing.opposingParty || '',
        opposingCounsel: editing.opposingCounsel || '',
        sectionsInvolved: editing.sectionsInvolved || '',
        clerkageAndMiscQuoted: editing.clerkageAndMiscQuoted ? String(editing.clerkageAndMiscQuoted) : '',
        proxyName: editing.proxyName || '',
        proxyPhone: editing.proxyPhone || '',
        notes: editing.notes || '',
        status: editing.status
      });
      setMore(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  const set = (k: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((prev) => ({ ...prev, [k]: e.target.value }));

  const canSave = f.clientName.trim().length > 0;

  const save = () => {
    if (!canSave) return;
    const base = {
      clientName: f.clientName.trim(),
      phone: f.phone.trim(),
      matterTitle: f.matterTitle.trim() || 'General legal matter',
      courtName: f.courtName.trim(),
      quotedFee: Number(f.quotedFee || 0),
      nextHearingDate: f.nextHearingDate,
      fatherOrSpouseName: f.fatherOrSpouseName.trim(),
      email: f.email.trim(),
      address: f.address.trim(),
      idProofRef: f.idProofRef.trim(),
      caseType: f.caseType,
      stage: f.stage,
      caseNumber: f.caseNumber.trim(),
      opposingParty: f.opposingParty.trim(),
      opposingCounsel: f.opposingCounsel.trim(),
      sectionsInvolved: f.sectionsInvolved.trim(),
      clerkageAndMiscQuoted: Number(f.clerkageAndMiscQuoted || 0),
      proxyName: f.proxyName.trim(),
      proxyPhone: f.proxyPhone.trim(),
      notes: f.notes.trim(),
      status: f.status
    };
    if (editing) {
      setClients((prev) => prev.map((c) => (c.id === editing.id ? { ...c, ...base } : c)));
      notify('Client updated');
    } else {
      const id = uid('cli');
      const payments: PaymentRecord[] = [];
      const adv = Number(f.advance || 0);
      if (adv > 0) {
        payments.push({
          id: uid('pay'),
          date: todayISO(),
          amount: adv,
          mode: f.advanceMode,
          milestone: 'Advance / retainer',
          receiptNo: nextReceiptNo(clients)
        });
      }
      const newClient: ClientMatter = {
        id,
        ...base,
        payments,
        expenses: [],
        hearings: [],
        createdAt: todayISO()
      };
      setClients((prev) => [newClient, ...prev]);
      notify('Client added');
      onCreated(id);
    }
    onClose();
  };

  return (
    <Sheet
      open
      title={editing ? 'Edit client' : 'New client'}
      subtitle={editing ? editing.clientName : 'Only the name is required — add the rest any time'}
      onClose={onClose}
      footer={
        <PrimaryButton disabled={!canSave} onClick={save}>
          {editing ? 'Save changes' : 'Add client'}
        </PrimaryButton>
      }
    >
      <div className="space-y-3.5">
        <Field label="Client name *">
          <input autoFocus={!editing} value={f.clientName} onChange={set('clientName')} placeholder="e.g. Ramesh Kumar" className={inputCls} />
        </Field>
        <Field label="Mobile / WhatsApp">
          <input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="98XXXXXXXX" className={inputCls} />
        </Field>
        <Field label="Matter / case">
          <input value={f.matterTitle} onChange={set('matterTitle')} placeholder="e.g. Bail in FIR 112/2026, PS Vaishali Nagar" className={inputCls} />
        </Field>
        <Field label="Court">
          <input value={f.courtName} onChange={set('courtName')} placeholder="e.g. Rajasthan High Court, Jaipur" className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Total fee agreed (₹)">
            <input inputMode="decimal" value={f.quotedFee} onChange={(e) => setF({ ...f, quotedFee: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="50000" className={inputCls} />
          </Field>
          <Field label="Next hearing">
            <input type="date" value={f.nextHearingDate} onChange={set('nextHearingDate')} className={inputCls} />
          </Field>
        </div>
        {!editing && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Advance received (₹)">
              <input inputMode="decimal" value={f.advance} onChange={(e) => setF({ ...f, advance: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="0" className={inputCls} />
            </Field>
            <Field label="Mode">
              <select value={f.advanceMode} onChange={set('advanceMode')} className={inputCls}>
                {PAY_MODES.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </Field>
          </div>
        )}

        <button
          type="button"
          onClick={() => setMore(!more)}
          className="w-full flex items-center justify-between py-3 px-1 text-[15px] font-semibold text-brand-600"
        >
          {more ? 'Hide extra details' : 'More details (proxy, case no., address…)'}
          {more ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </button>

        {more && (
          <div className="space-y-3.5 pb-2">
            <div className="rounded-2xl bg-rose-50/70 p-3.5 space-y-3">
              <p className="text-[13px] font-semibold text-rose-700">Proxy / on-ground counsel for this case</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Name">
                  <input value={f.proxyName} onChange={set('proxyName')} placeholder="Adv. …" className={inputCls} />
                </Field>
                <Field label="Phone">
                  <input type="tel" inputMode="tel" value={f.proxyPhone} onChange={set('proxyPhone')} placeholder="98XXXXXXXX" className={inputCls} />
                </Field>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Case type">
                <select value={f.caseType} onChange={set('caseType')} className={inputCls}>
                  {CASE_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </Field>
              <Field label="Stage">
                <select value={f.stage} onChange={set('stage')} className={inputCls}>
                  {CASE_STAGES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Case / FIR / CNR no.">
              <input value={f.caseNumber} onChange={set('caseNumber')} placeholder="e.g. Cr. Misc. Bail 502/2026" className={inputCls} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Opposite party">
                <input value={f.opposingParty} onChange={set('opposingParty')} placeholder="State of Rajasthan" className={inputCls} />
              </Field>
              <Field label="Opposing counsel">
                <input value={f.opposingCounsel} onChange={set('opposingCounsel')} className={inputCls} />
              </Field>
            </div>
            <Field label="Acts & sections">
              <input value={f.sectionsInvolved} onChange={set('sectionsInvolved')} placeholder="BNS 318(4), BNSS 482" className={inputCls} />
            </Field>
            <Field label="Clerkage / misc. agreed (₹)" hint="Added on top of the fee agreed">
              <input inputMode="decimal" value={f.clerkageAndMiscQuoted} onChange={(e) => setF({ ...f, clerkageAndMiscQuoted: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="0" className={inputCls} />
            </Field>
            <Field label="Father's / spouse's name">
              <input value={f.fatherOrSpouseName} onChange={set('fatherOrSpouseName')} placeholder="S/o …" className={inputCls} />
            </Field>
            <Field label="Address">
              <input value={f.address} onChange={set('address')} placeholder="For vakalatnama & agreement" className={inputCls} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Email">
                <input type="email" value={f.email} onChange={set('email')} className={inputCls} />
              </Field>
              <Field label="PAN / Aadhaar ref.">
                <input value={f.idProofRef} onChange={set('idProofRef')} className={inputCls} />
              </Field>
            </div>
            <Field label="Notes">
              <textarea rows={3} value={f.notes} onChange={set('notes')} placeholder="Key facts, documents received…" className={textareaCls} />
            </Field>
            {editing && (
              <Field label="Status">
                <Segmented
                  value={f.status}
                  onChange={(v) => setF({ ...f, status: v })}
                  options={[
                    { value: 'Active', label: 'Active' },
                    { value: 'On Hold', label: 'On hold' },
                    { value: 'Closed', label: 'Closed' }
                  ]}
                />
              </Field>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
};

/* ----------------------------------------------------------------------------- */
/*  Fee received                                                                  */
/* ----------------------------------------------------------------------------- */
const PaymentSheet: React.FC<CommonProps & { clientId?: string; onClose: () => void }> = ({
  clients,
  setClients,
  notify,
  clientId,
  onClose
}) => {
  const [cid, setCid] = useState(clientId || '');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState<PaymentMode>('UPI');
  const [milestone, setMilestone] = useState('');
  const [reference, setReference] = useState('');
  const client = clients.find((c) => c.id === cid);
  const due = client ? getBalanceDue(client) : 0;

  const save = () => {
    if (!client || !Number(amount)) return;
    const receiptNo = nextReceiptNo(clients);
    const pay: PaymentRecord = {
      id: uid('pay'),
      date,
      amount: Number(amount),
      mode,
      reference: reference.trim(),
      milestone: milestone.trim() || 'Professional fee',
      receiptNo
    };
    setClients((prev) => prev.map((c) => (c.id === client.id ? { ...c, payments: [...c.payments, pay] } : c)));
    notify(`${formatINR(pay.amount)} received · ${receiptNo}`);
    onClose();
  };

  return (
    <Sheet
      open
      title="Fee received"
      subtitle={client ? `${client.clientName} · Balance ${formatINR(due)}` : 'Money received from a client'}
      onClose={onClose}
      footer={
        <PrimaryButton tone="green" disabled={!client || !Number(amount)} onClick={save}>
          Save payment
        </PrimaryButton>
      }
    >
      <div className="space-y-3.5">
        {!clientId && <ClientPicker clients={clients} value={cid} onChange={setCid} />}
        <Field label="Amount received">
          <AmountInput
            value={amount}
            onChange={setAmount}
            autoFocus={!!clientId}
            quick={due > 0 ? [due, Math.round(due / 2)].filter((v, i, a) => v > 0 && a.indexOf(v) === i) : []}
          />
          {due > 0 && <span className="block text-[12px] text-slate-400 mt-1">Tap a chip to fill the full / half balance</span>}
        </Field>
        <Field label="Mode">
          <Segmented value={mode} onChange={setMode} options={PAY_MODES} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </Field>
          <Field label="UTR / cheque no.">
            <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional" className={inputCls} />
          </Field>
        </div>
        <Field label="For (optional)">
          <input value={milestone} onChange={(e) => setMilestone(e.target.value)} placeholder="e.g. Filing / bail stage fee" className={inputCls} />
        </Field>
      </div>
    </Sheet>
  );
};

/* ----------------------------------------------------------------------------- */
/*  Paid to proxy / on-ground counsel / out-of-pocket                             */
/* ----------------------------------------------------------------------------- */
const EXPENSE_SUGGESTIONS = ['Appearance', 'Adjournment / date', 'Filing', 'Certified copy', 'Bail hearing', 'Arguments', 'Travel'];

const ExpenseSheet: React.FC<CommonProps & { clientId?: string; editId?: string; onClose: () => void }> = ({
  clients,
  setClients,
  notify,
  clientId,
  editId,
  onClose
}) => {
  const [cid, setCid] = useState(clientId || '');
  const client = clients.find((c) => c.id === cid);
  const editing = client?.expenses.find((e) => e.id === editId);

  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [paidTo, setPaidTo] = useState(editing?.paidTo || '');
  const [payeePhone, setPayeePhone] = useState(editing?.payeePhone || '');
  const [role, setRole] = useState<PayeeRole>(editing?.payeeRole || 'Proxy Counsel');
  const [desc, setDesc] = useState(editing?.description || '');
  const [date, setDate] = useState(editing?.date || todayISO());
  const [status, setStatus] = useState<'Paid' | 'To Pay'>(editing?.status || 'Paid');
  const [mode, setMode] = useState<PaymentMode>(editing?.mode || 'UPI');

  // Pre-fill this case's usual proxy
  useEffect(() => {
    if (!editing && client && !paidTo && client.proxyName) {
      setPaidTo(client.proxyName);
      setPayeePhone(client.proxyPhone || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cid]);

  // Every payee you've ever used — for one-tap autocomplete
  const knownPayees = useMemo(() => {
    const map = new Map<string, { phone?: string; role?: PayeeRole }>();
    clients.forEach((c) => {
      if (c.proxyName) map.set(c.proxyName, { phone: c.proxyPhone, role: 'Proxy Counsel' });
      c.expenses.forEach((e) => e.paidTo && map.set(e.paidTo, { phone: e.payeePhone || map.get(e.paidTo)?.phone, role: e.payeeRole }));
    });
    return map;
  }, [clients]);

  const onPayeeChange = (v: string) => {
    setPaidTo(v);
    const known = knownPayees.get(v);
    if (known) {
      if (known.phone) setPayeePhone(known.phone);
      if (known.role) setRole(known.role);
    }
  };

  const amt = Number(amount || 0);
  const profitBefore = client ? getNetProfit(client) + (editing ? editing.amount : 0) : 0;
  const profitAfter = profitBefore - amt;

  const save = () => {
    if (!client || !amt) return;
    const rec: ExpenseRecord = {
      id: editing?.id || uid('exp'),
      date,
      amount: amt,
      paidTo: paidTo.trim(),
      payeePhone: payeePhone.trim(),
      payeeRole: role,
      description: desc.trim() || role,
      status,
      mode
    };
    setClients((prev) =>
      prev.map((c) =>
        c.id === client.id
          ? {
              ...c,
              proxyName: c.proxyName || (role === 'Proxy Counsel' || role === 'On-ground Counsel' ? rec.paidTo : c.proxyName),
              proxyPhone: c.proxyPhone || (role === 'Proxy Counsel' || role === 'On-ground Counsel' ? rec.payeePhone : c.proxyPhone),
              expenses: editing ? c.expenses.map((e) => (e.id === rec.id ? rec : e)) : [...c.expenses, rec]
            }
          : c
      )
    );
    notify(`${formatINR(amt)} ${status === 'Paid' ? 'paid to' : 'to pay'} ${rec.paidTo || role} · deducted from fee`);
    onClose();
  };

  return (
    <Sheet
      open
      title={editing ? 'Edit payout' : 'Paid proxy / out-of-pocket'}
      subtitle={client ? client.clientName : 'Deducted from the fee — the rest is your profit'}
      onClose={onClose}
      footer={
        <PrimaryButton tone="rose" disabled={!client || !amt} onClick={save}>
          {editing ? 'Save changes' : status === 'Paid' ? 'Save — deduct from fee' : 'Save as “to pay”'}
        </PrimaryButton>
      }
    >
      <div className="space-y-3.5">
        {!clientId && <ClientPicker clients={clients} value={cid} onChange={setCid} />}
        <Field label="Amount">
          <AmountInput value={amount} onChange={setAmount} autoFocus={!!clientId && !editing} quick={[500, 1000, 2000, 3000, 5000, 10000]} />
        </Field>

        <Field label="Paid to">
          <input
            list="nd-known-payees"
            value={paidTo}
            onChange={(e) => onPayeeChange(e.target.value)}
            placeholder="e.g. Adv. Rohit Meena"
            className={inputCls}
          />
          <datalist id="nd-known-payees">
            {[...knownPayees.keys()].map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </Field>

        <div>
          <span className="block text-[13px] font-semibold text-slate-600 mb-1.5">Type</span>
          <div className="flex flex-wrap gap-2">
            {PAYEE_ROLES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`px-3 py-2 rounded-full text-[13px] font-semibold transition ${
                  role === r ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <Field label="For">
          <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. Appearance on 12 Dec" className={inputCls} />
          <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">
            {EXPENSE_SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => setDesc(s)} className="shrink-0 px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 text-[13px] font-medium">
                {s}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Status">
          <Segmented
            value={status}
            onChange={setStatus}
            options={[
              { value: 'Paid', label: 'Paid now' },
              { value: 'To Pay', label: 'To pay later' }
            ]}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Mode">
            <select value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)} className={inputCls}>
              {PAY_MODES.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Their phone (optional)">
          <input type="tel" inputMode="tel" value={payeePhone} onChange={(e) => setPayeePhone(e.target.value)} placeholder="For WhatsApp" className={inputCls} />
        </Field>

        {client && (
          <div className="rounded-2xl bg-slate-50 p-3.5 text-[14px]">
            <div className="flex justify-between text-slate-500">
              <span>Fee agreed</span>
              <span className="font-semibold text-slate-700">{formatINR(getTotalQuoted(client))}</span>
            </div>
            <div className="flex justify-between text-slate-500 mt-1">
              <span>Out-of-pocket (incl. this)</span>
              <span className="font-semibold text-rose-600">
                − {formatINR(getOutOfPocket(client) - (editing ? editing.amount : 0) + amt)}
              </span>
            </div>
            <div className="flex justify-between mt-2 pt-2 border-t border-slate-200">
              <span className="font-semibold text-slate-700">Your profit</span>
              <span className={`font-bold ${profitAfter >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatINR(profitAfter)}</span>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
};

/* ----------------------------------------------------------------------------- */
/*  Hearing / next date                                                           */
/* ----------------------------------------------------------------------------- */
const HEARING_SUGGESTIONS = ['Adjourned', 'Arguments heard', 'Reply filed', 'Evidence', 'Bail hearing', 'Order reserved', 'Notice issued'];

const HearingSheet: React.FC<CommonProps & { clientId?: string; onClose: () => void }> = ({
  clients,
  setClients,
  profile,
  notify,
  clientId,
  onClose
}) => {
  const [cid, setCid] = useState(clientId || '');
  const client = clients.find((c) => c.id === cid);
  const [date, setDate] = useState(todayISO());
  const [purpose, setPurpose] = useState('');
  const [outcome, setOutcome] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [stage, setStage] = useState<CaseStage | ''>('');
  const [tellClient, setTellClient] = useState(false);

  useEffect(() => {
    if (client) setStage(client.stage);
  }, [cid]); // eslint-disable-line react-hooks/exhaustive-deps

  const quickNext = (days: number) => {
    const base = new Date(date || todayISO());
    base.setDate(base.getDate() + days);
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const d = String(base.getDate()).padStart(2, '0');
    setNextDate(`${base.getFullYear()}-${m}-${d}`);
  };

  const save = () => {
    if (!client) return;
    const hr: HearingNote = {
      id: uid('hr'),
      date,
      purpose: purpose.trim() || 'Hearing',
      outcome: outcome.trim(),
      nextDate
    };
    setClients((prev) =>
      prev.map((c) =>
        c.id === client.id
          ? {
              ...c,
              stage: (stage || c.stage) as CaseStage,
              nextHearingDate: nextDate || c.nextHearingDate,
              hearings: [hr, ...c.hearings]
            }
          : c
      )
    );
    notify(nextDate ? `Next date saved: ${formatDate(nextDate)}` : 'Hearing logged');
    if (tellClient && client.phone) {
      openWhatsApp(
        client.phone,
        `Dear ${client.clientName},\n\nUpdate on your matter "${client.matterTitle}"${client.courtName ? ` (${client.courtName})` : ''}:\n\n• Today (${formatDate(date)}): ${hr.purpose}${hr.outcome ? `\n• ${hr.outcome}` : ''}${nextDate ? `\n• Next date: ${formatDate(nextDate)}` : ''}\n\nRegards,\n${profile.advocateName}`
      );
    }
    onClose();
  };

  return (
    <Sheet
      open
      title="Hearing / next date"
      subtitle={client ? client.clientName : 'Log what happened in court'}
      onClose={onClose}
      footer={
        <PrimaryButton tone="dark" disabled={!client} onClick={save}>
          Save
        </PrimaryButton>
      }
    >
      <div className="space-y-3.5">
        {!clientId && <ClientPicker clients={clients} value={cid} onChange={setCid} />}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Hearing date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Next date">
            <input type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} className={inputCls} />
          </Field>
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mt-1">
          {[7, 14, 30, 60].map((d) => (
            <button key={d} type="button" onClick={() => quickNext(d)} className="shrink-0 px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 text-[13px] font-semibold">
              +{d} days
            </button>
          ))}
        </div>
        <Field label="What happened">
          <input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. Arguments on bail" className={inputCls} />
          <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">
            {HEARING_SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => setPurpose(s)} className="shrink-0 px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 text-[13px] font-medium">
                {s}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Order / notes (optional)">
          <textarea rows={2} value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="e.g. Interim protection extended" className={textareaCls} />
        </Field>
        <Field label="Stage now">
          <select value={stage} onChange={(e) => setStage(e.target.value as CaseStage)} className={inputCls}>
            {CASE_STAGES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </Field>
        {client?.phone && (
          <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-emerald-50 text-emerald-800">
            <input type="checkbox" checked={tellClient} onChange={(e) => setTellClient(e.target.checked)} className="w-5 h-5 accent-emerald-600" />
            <MessageCircle className="w-5 h-5" />
            <span className="text-[14px] font-semibold">Send update to client on WhatsApp</span>
          </label>
        )}
      </div>
    </Sheet>
  );
};
