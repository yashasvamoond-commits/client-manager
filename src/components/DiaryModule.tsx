import React, { useMemo } from 'react';
import { CalendarDays, ChevronRight, Share2, AlertTriangle, CalendarPlus, Send } from 'lucide-react';
import { AdvocateProfile, ClientMatter } from '../types';
import { daysFromToday, formatDate, openWhatsApp, todayISO } from '../utils';
import { Card, EmptyState, SectionTitle } from './ui';
import { SheetState } from './Sheets';

interface Props {
  clients: ClientMatter[];
  profile: AdvocateProfile;
  openClient: (id: string) => void;
  setSheet: (s: SheetState) => void;
  notify: (msg: string) => void;
}

export const DiaryModule: React.FC<Props> = ({ clients, profile, openClient, setSheet, notify }) => {
  const groups = useMemo(() => {
    const active = clients.filter((c) => c.status !== 'Closed' && c.nextHearingDate);
    const withD = active.map((c) => ({ c, d: daysFromToday(c.nextHearingDate) as number })).sort((a, b) => a.d - b.d);
    return {
      overdue: withD.filter((x) => x.d < 0),
      today: withD.filter((x) => x.d === 0),
      tomorrow: withD.filter((x) => x.d === 1),
      week: withD.filter((x) => x.d >= 2 && x.d <= 7),
      later: withD.filter((x) => x.d > 7)
    };
  }, [clients]);
  const noDate = clients.filter((c) => c.status === 'Active' && !c.nextHearingDate);

  const shareList = async (items: Array<{ c: ClientMatter }>, title: string) => {
    const text =
      `${title}\n${profile.advocateName}\n\n` +
      items
        .map(
          ({ c }, i) =>
            `${i + 1}. ${c.clientName}${c.caseNumber ? ` — ${c.caseNumber}` : ''}\n   ${c.courtName || ''}${c.stage ? ` · ${c.stage}` : ''}${c.proxyName ? `\n   Proxy: ${c.proxyName}` : ''}`
        )
        .join('\n\n');
    try {
      if (navigator.share) {
        await navigator.share({ title, text });
        return;
      }
    } catch {
      return; // user cancelled
    }
    try {
      await navigator.clipboard.writeText(text);
      notify('Cause list copied');
    } catch {
      openWhatsApp('', text);
    }
  };

  const Group: React.FC<{ title: string; items: Array<{ c: ClientMatter; d: number }>; tone?: string; share?: boolean }> = ({
    title,
    items,
    tone,
    share
  }) =>
    items.length === 0 ? null : (
      <div>
        <SectionTitle
          action={
            share ? (
              <button onClick={() => shareList(items, `Cause list — ${title} (${formatDate(items[0].c.nextHearingDate)})`)} className="inline-flex items-center gap-1 text-[14px] font-semibold text-brand-600">
                <Share2 className="w-4 h-4" /> Share
              </button>
            ) : undefined
          }
        >
          <span className={tone}>{title}</span> <span className="text-slate-400">· {items.length}</span>
        </SectionTitle>
        <Card className="divide-y divide-slate-100">
          {items.map(({ c, d }) => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-3">
              <button onClick={() => openClient(c.id)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
                <div className={`w-12 shrink-0 text-center rounded-xl py-1.5 ${d < 0 ? 'bg-rose-50 text-rose-600' : d === 0 ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  <p className="text-[10px] font-bold uppercase leading-none">{formatDate(c.nextHearingDate, false).split(' ')[1]}</p>
                  <p className="text-[18px] font-bold leading-tight">{c.nextHearingDate?.slice(8, 10)}</p>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{c.clientName}</p>
                  <p className="text-[13px] text-slate-500 truncate">
                    {c.courtName || c.matterTitle}
                    {c.caseNumber ? ` · ${c.caseNumber}` : ''}
                  </p>
                  <p className="text-[12px] text-slate-400 truncate">{c.stage}</p>
                </div>
              </button>
              {d < 0 ? (
                <button onClick={() => setSheet({ kind: 'hearing', clientId: c.id })} className="px-3 py-2 rounded-xl bg-rose-600 text-white text-[13px] font-semibold shrink-0">
                  Update
                </button>
              ) : c.proxyPhone ? (
                <button
                  onClick={() =>
                    openWhatsApp(
                      c.proxyPhone,
                      `Dear ${c.proxyName || 'Counsel'},\n\nKindly appear on ${formatDate(c.nextHearingDate)}:\n• ${c.clientName}${c.caseNumber ? ` — ${c.caseNumber}` : ''}\n• ${c.courtName}\n• Stage: ${c.stage}\n\nPlease share the next date after the hearing.\n\nRegards,\n${profile.advocateName}`
                    )
                  }
                  className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0"
                  aria-label="Brief proxy"
                >
                  <Send className="w-4 h-4" />
                </button>
              ) : (
                <ChevronRight className="w-5 h-5 text-slate-300 shrink-0" />
              )}
            </div>
          ))}
        </Card>
      </div>
    );

  const total = groups.overdue.length + groups.today.length + groups.tomorrow.length + groups.week.length + groups.later.length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-[14px] text-slate-500">
          Today is <strong className="text-slate-800">{formatDate(todayISO())}</strong>
        </p>
        <button onClick={() => setSheet({ kind: 'hearing' })} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-[14px] font-semibold">
          <CalendarPlus className="w-4 h-4" /> Log hearing
        </button>
      </div>

      {groups.overdue.length > 0 && (
        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-rose-50 text-rose-800">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-[14px]">
            <strong>{groups.overdue.length}</strong> case{groups.overdue.length > 1 ? 's have' : ' has'} a past date. Tap <strong>Update</strong> to log what happened and the next date.
          </p>
        </div>
      )}

      {total === 0 ? (
        <Card>
          <EmptyState icon={<CalendarDays className="w-7 h-7" />} title="No dates in the diary" text="Add a next hearing date to a client and it will show here." />
        </Card>
      ) : (
        <>
          <Group title="Needs update" items={groups.overdue} tone="text-rose-600" />
          <Group title="Today" items={groups.today} tone="text-amber-600" share />
          <Group title="Tomorrow" items={groups.tomorrow} share />
          <Group title="This week" items={groups.week} />
          <Group title="Later" items={groups.later} />
        </>
      )}

      {noDate.length > 0 && (
        <div>
          <SectionTitle>Active — no date set · {noDate.length}</SectionTitle>
          <Card className="divide-y divide-slate-100">
            {noDate.map((c) => (
              <button key={c.id} onClick={() => setSheet({ kind: 'hearing', clientId: c.id })} className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left">
                <span className="min-w-0">
                  <span className="block font-semibold text-slate-900 truncate">{c.clientName}</span>
                  <span className="block text-[13px] text-slate-500 truncate">{c.matterTitle}</span>
                </span>
                <span className="text-[13px] font-semibold text-brand-600 shrink-0">Add date</span>
              </button>
            ))}
          </Card>
        </div>
      )}
    </div>
  );
};
