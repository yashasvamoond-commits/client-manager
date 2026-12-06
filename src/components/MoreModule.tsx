import React, { useRef } from 'react';
import {
  FileText,
  ArrowLeftRight,
  BookOpen,
  Calculator,
  UserCog,
  Smartphone,
  ChevronRight,
  Download,
  Upload,
  ShieldCheck
} from 'lucide-react';
import { LAST_BACKUP_KEY, daysFromToday } from '../utils';
import { Card, SectionTitle } from './ui';

export type MoreTarget = 'drafter' | 'converter' | 'laws' | 'tools:limitation' | 'tools:chamber_profile' | 'tools:mobile_install';

interface Props {
  go: (t: MoreTarget) => void;
  onBackup: () => void;
  onRestore: (file: File) => void;
  clientCount: number;
}

export const MoreModule: React.FC<Props> = ({ go, onBackup, onRestore, clientCount }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const last = localStorage.getItem(LAST_BACKUP_KEY);
  const age = last ? daysFromToday(last.slice(0, 10)) : null;

  const groups: Array<{ title: string; items: Array<{ icon: React.ReactNode; tone: string; title: string; text: string; to: MoreTarget }> }> = [
    {
      title: 'Drafting & law',
      items: [
        { icon: <FileText className="w-5 h-5" />, tone: 'bg-indigo-500', title: 'Agreements & quotations', text: 'Retainer, quotation, vakalatnama, notice', to: 'drafter' },
        { icon: <ArrowLeftRight className="w-5 h-5" />, tone: 'bg-violet-500', title: 'IPC ↔ BNS converter', text: 'CrPC ↔ BNSS · IEA ↔ BSA', to: 'converter' },
        { icon: <BookOpen className="w-5 h-5" />, tone: 'bg-sky-500', title: 'Bare Acts & case laws', text: '103 Acts · section search', to: 'laws' },
        { icon: <Calculator className="w-5 h-5" />, tone: 'bg-amber-500', title: 'Calculators', text: 'Limitation, interest, court fee', to: 'tools:limitation' }
      ]
    },
    {
      title: 'Settings',
      items: [
        { icon: <UserCog className="w-5 h-5" />, tone: 'bg-slate-600', title: 'My chamber profile', text: 'Name, enrolment, bank & UPI for receipts', to: 'tools:chamber_profile' },
        { icon: <Smartphone className="w-5 h-5" />, tone: 'bg-emerald-500', title: 'Install on iPhone / Android', text: 'Add to Home Screen guide & QR', to: 'tools:mobile_install' }
      ]
    }
  ];

  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <div key={g.title}>
          <SectionTitle>{g.title}</SectionTitle>
          <Card className="divide-y divide-slate-100 overflow-hidden">
            {g.items.map((it) => (
              <button key={it.title} onClick={() => go(it.to)} className="w-full flex items-center gap-3.5 px-4 py-3.5 text-left active:bg-slate-50">
                <span className={`w-9 h-9 rounded-xl ${it.tone} text-white flex items-center justify-center shrink-0`}>{it.icon}</span>
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-[15px] text-slate-900">{it.title}</span>
                  <span className="block text-[13px] text-slate-500 truncate">{it.text}</span>
                </span>
                <ChevronRight className="w-5 h-5 text-slate-300" />
              </button>
            ))}
          </Card>
        </div>
      ))}

      <div>
        <SectionTitle>Your data</SectionTitle>
        <Card className="p-4 space-y-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
            <p className="text-[14px] text-slate-600">
              All {clientCount} client records are stored privately on this device only. Save a backup file regularly (to iCloud Drive / Files / WhatsApp) — you can restore it on any phone.
              <span className="block mt-1 text-[13px] font-semibold text-slate-500">
                {age === null ? 'No backup taken yet.' : age === 0 ? 'Last backup: today' : `Last backup: ${Math.abs(age)} days ago`}
              </span>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button onClick={onBackup} className="h-12 rounded-2xl bg-slate-900 text-white font-semibold inline-flex items-center justify-center gap-2">
              <Download className="w-5 h-5" /> Backup
            </button>
            <button onClick={() => fileRef.current?.click()} className="h-12 rounded-2xl bg-slate-100 text-slate-800 font-semibold inline-flex items-center justify-center gap-2">
              <Upload className="w-5 h-5" /> Restore
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onRestore(f);
              e.target.value = '';
            }}
          />
        </Card>
      </div>

      <p className="text-center text-[12px] text-slate-400 pb-2">NyayaDesk v1.1 · Works offline · No login, no cloud</p>
    </div>
  );
};
