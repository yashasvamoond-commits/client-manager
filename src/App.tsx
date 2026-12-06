import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Home, Users, CalendarDays, Wallet, LayoutGrid, Plus, ChevronLeft, WifiOff, Scale, Share, X, CheckCircle2 } from 'lucide-react';
import { AdvocateProfile, ClientMatter, SavedDocument } from './types';
import {
  DEFAULT_ADVOCATE_PROFILE,
  INITIAL_SAMPLE_CLIENTS,
  LAST_BACKUP_KEY,
  downloadTextFile,
  normalizeClients,
  todayISO
} from './utils';
import { ClientsModule } from './components/ClientsModule';
import { DrafterModule } from './components/DrafterModule';
import { ConverterModule } from './components/ConverterModule';
import { LawCorpusModule } from './components/LawCorpusModule';
import { ToolsAndInstallModule } from './components/ToolsAndInstallModule';
import { HomeModule } from './components/HomeModule';
import { DiaryModule } from './components/DiaryModule';
import { MoneyModule } from './components/MoneyModule';
import { MoreModule, MoreTarget } from './components/MoreModule';
import { SheetState, Sheets } from './components/Sheets';

type MainTab = 'home' | 'clients' | 'diary' | 'money' | 'more';
type SubTab = 'drafter' | 'converter' | 'laws' | 'tools';
type Tab = MainTab | SubTab;
type ToolId = 'limitation' | 'interest' | 'court_fee' | 'chamber_profile' | 'mobile_install';

const CLIENTS_KEY = 'nyayadesk_clients_v1';
const PROFILE_KEY = 'nyayadesk_profile_v1';
const DOCS_KEY = 'nyayadesk_docs_v1';
const INSTALL_HINT_KEY = 'nyayadesk_install_hint_dismissed';

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const TITLES: Record<Tab, string> = {
  home: 'NyayaDesk',
  clients: 'Clients',
  diary: 'Diary',
  money: 'Money',
  more: 'More',
  drafter: 'Drafts',
  converter: 'Converter',
  laws: 'Bare Acts',
  tools: 'Tools'
};

export function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [prevTab, setPrevTab] = useState<Tab>('more');
  const [toolId, setToolId] = useState<ToolId>('limitation');
  const [openClientId, setOpenClientId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const [clients, setClients] = useState<ClientMatter[]>(() => normalizeClients(load(CLIENTS_KEY, INITIAL_SAMPLE_CLIENTS)));
  const [profile, setProfile] = useState<AdvocateProfile>(() => ({ ...DEFAULT_ADVOCATE_PROFILE, ...load(PROFILE_KEY, {}) }));
  const [savedDocs, setSavedDocs] = useState<SavedDocument[]>(() => load(DOCS_KEY, []));

  const [drafterPreselect, setDrafterPreselect] = useState<{ clientId: string; docType: SavedDocument['docType'] } | null>(null);
  const [corpusTarget, setCorpusTarget] = useState<{ actCode: string; sectionNum?: string; query?: string } | null>(null);

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);

  const isStandalone =
    typeof window !== 'undefined' &&
    ((window.navigator as any).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches);
  const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
  const [showInstallHint, setShowInstallHint] = useState(() => !isStandalone && isIOS && !localStorage.getItem(INSTALL_HINT_KEY));

  /* ---------- persistence ---------- */
  useEffect(() => {
    try {
      localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients));
    } catch {
      /* storage full */
    }
  }, [clients]);
  useEffect(() => localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)), [profile]);
  useEffect(() => localStorage.setItem(DOCS_KEY, JSON.stringify(savedDocs)), [savedDocs]);

  useEffect(() => {
    // Ask the browser not to evict our data (helps on iOS Safari)
    (navigator as any).storage?.persist?.().catch?.(() => undefined);
    const onBIP = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('beforeinstallprompt', onBIP);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBIP);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  /* ---------- helpers ---------- */
  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const navigate = (t: Tab) => {
    if (['drafter', 'converter', 'laws', 'tools'].includes(t)) setPrevTab(tab);
    if (t === 'clients' && tab === 'clients') setOpenClientId(null); // tapping tab again returns to list
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const openClient = (id: string) => {
    setOpenClientId(id);
    setTab('clients');
    window.scrollTo({ top: 0 });
  };

  const triggerInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } else {
      setToolId('mobile_install');
      navigate('tools');
    }
  };

  const backup = () => {
    const payload = { exportedAt: new Date().toISOString(), app: 'NyayaDesk', version: '1.1', profile, clients, savedDocs };
    downloadTextFile(`NyayaDesk_Backup_${todayISO()}.json`, JSON.stringify(payload, null, 2), 'application/json');
    localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString());
    notify('Backup file saved');
  };

  const restore = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.clients)) throw new Error('bad');
        if (!window.confirm(`Restore ${parsed.clients.length} clients from this backup? Current data on this device will be replaced.`)) return;
        setClients(normalizeClients(parsed.clients));
        if (parsed.profile) setProfile({ ...DEFAULT_ADVOCATE_PROFILE, ...parsed.profile });
        if (Array.isArray(parsed.savedDocs)) setSavedDocs(parsed.savedDocs);
        setOpenClientId(null);
        notify('Backup restored');
      } catch {
        alert('This file is not a valid NyayaDesk backup.');
      }
    };
    reader.readAsText(file);
  };

  const goMore = (t: MoreTarget) => {
    if (t.startsWith('tools:')) {
      setToolId(t.split(':')[1] as ToolId);
      navigate('tools');
    } else navigate(t as SubTab);
  };

  const isSub = tab === 'drafter' || tab === 'converter' || tab === 'laws' || tab === 'tools';
  const mainTab: MainTab = isSub ? 'more' : (tab as MainTab);
  const showFab = !isSub && tab !== 'more' && !(tab === 'clients' && openClientId);
  const wide = isSub;

  const NAV: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="w-6 h-6" /> },
    { id: 'clients', label: 'Clients', icon: <Users className="w-6 h-6" /> },
    { id: 'diary', label: 'Diary', icon: <CalendarDays className="w-6 h-6" /> },
    { id: 'money', label: 'Money', icon: <Wallet className="w-6 h-6" /> },
    { id: 'more', label: 'More', icon: <LayoutGrid className="w-6 h-6" /> }
  ];

  return (
    <div className="min-h-dvh pb-[calc(84px+env(safe-area-inset-bottom))] md:pb-10">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#f4f5f9]/85 backdrop-blur-xl border-b border-slate-200/60 pt-safe">
        <div className={`${wide ? 'max-w-6xl' : 'max-w-3xl'} mx-auto px-4 h-14 flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-2 min-w-0">
            {isSub ? (
              <button onClick={() => navigate(prevTab === tab ? 'more' : prevTab)} className="inline-flex items-center text-brand-600 font-semibold text-[16px] -ml-1.5">
                <ChevronLeft className="w-6 h-6" /> Back
              </button>
            ) : tab === 'home' ? (
              <>
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center">
                  <Scale className="w-4.5 h-4.5" />
                </span>
                <h1 className="text-[19px] font-bold tracking-tight">NyayaDesk</h1>
              </>
            ) : (
              <h1 className="text-[22px] font-bold tracking-tight">{TITLES[tab]}</h1>
            )}
            {isSub && <h1 className="text-[17px] font-bold ml-2 truncate">{TITLES[tab]}</h1>}
          </div>

          <div className="flex items-center gap-2">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                <WifiOff className="w-3.5 h-3.5" /> Offline
              </span>
            )}
            {/* Desktop nav */}
            <nav className="hidden md:flex items-center gap-1 bg-white rounded-xl p-1 border border-slate-200/70">
              {NAV.map((n) => (
                <button
                  key={n.id}
                  onClick={() => navigate(n.id)}
                  className={`px-3 py-1.5 rounded-lg text-[13px] font-semibold ${mainTab === n.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  {n.label}
                </button>
              ))}
            </nav>
            <button
              onClick={() => setSheet({ kind: 'quick' })}
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 text-white text-[13px] font-semibold"
            >
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>
        </div>
      </header>

      <main className={`${wide ? 'max-w-6xl' : 'max-w-3xl'} mx-auto px-4 pt-4`}>
        {showInstallHint && tab === 'home' && (
          <div className="mb-4 flex items-start gap-3 p-3.5 rounded-2xl bg-white border border-indigo-100 shadow-sm">
            <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Share className="w-5 h-5" />
            </span>
            <p className="flex-1 text-[14px] text-slate-600">
              <strong className="text-slate-900">Add to Home Screen</strong> for a full-screen app that keeps your data safe: tap{' '}
              <strong>Share</strong> <Share className="inline w-3.5 h-3.5 -mt-0.5" /> below, then <strong>“Add to Home Screen”</strong>.
            </p>
            <button
              onClick={() => {
                localStorage.setItem(INSTALL_HINT_KEY, '1');
                setShowInstallHint(false);
              }}
              className="p-1 text-slate-400"
              aria-label="Dismiss"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {tab === 'home' && (
          <HomeModule
            clients={clients}
            profile={profile}
            setSheet={setSheet}
            openClient={openClient}
            onBackup={backup}
            goTo={(t) => {
              if (t === 'tools') {
                setToolId('chamber_profile');
                navigate('tools');
              } else {
                if (t === 'clients') setOpenClientId(null);
                navigate(t);
              }
            }}
          />
        )}

        {tab === 'clients' && (
          <ClientsModule
            clients={clients}
            setClients={setClients}
            profile={profile}
            openClientId={openClientId}
            setOpenClientId={(id) => {
              setOpenClientId(id);
              window.scrollTo({ top: 0 });
            }}
            setSheet={setSheet}
            notify={notify}
            onOpenDrafterForClient={(client, docType) => {
              setDrafterPreselect({ clientId: client.id, docType });
              navigate('drafter');
            }}
            onJumpToSectionSearch={(query) => {
              setCorpusTarget({ actCode: '', query });
              navigate('laws');
            }}
          />
        )}

        {tab === 'diary' && <DiaryModule clients={clients} profile={profile} openClient={openClient} setSheet={setSheet} notify={notify} />}

        {tab === 'money' && <MoneyModule clients={clients} profile={profile} openClient={openClient} />}

        {tab === 'more' && <MoreModule go={goMore} onBackup={backup} onRestore={restore} clientCount={clients.length} />}

        {tab === 'drafter' && (
          <DrafterModule
            clients={clients}
            profile={profile}
            savedDocs={savedDocs}
            setSavedDocs={setSavedDocs}
            preselectedClientId={drafterPreselect?.clientId}
            preselectedDocType={drafterPreselect?.docType}
          />
        )}

        {tab === 'converter' && (
          <ConverterModule
            onOpenSectionInCorpus={(actCode, sectionNum) => {
              setCorpusTarget({ actCode, sectionNum });
              navigate('laws');
            }}
          />
        )}

        {tab === 'laws' && <LawCorpusModule externalTarget={corpusTarget} onClearExternalTarget={() => setCorpusTarget(null)} />}

        {tab === 'tools' && (
          <ToolsAndInstallModule
            key={toolId}
            initialTool={toolId}
            profile={profile}
            setProfile={setProfile}
            clients={clients}
            setClients={setClients}
            savedDocs={savedDocs}
            setSavedDocs={setSavedDocs}
            deferredInstallPrompt={deferredPrompt}
            onTriggerInstall={triggerInstall}
          />
        )}
      </main>

      {/* Floating add button (phones) */}
      {showFab && (
        <button
          onClick={() => setSheet({ kind: 'quick' })}
          aria-label="Add"
          className="md:hidden fixed right-4 z-40 w-[60px] h-[60px] rounded-full bg-brand-600 text-white shadow-xl shadow-indigo-600/30 flex items-center justify-center active:scale-95 transition"
          style={{ bottom: 'calc(84px + env(safe-area-inset-bottom))' }}
        >
          <Plus className="w-7 h-7" strokeWidth={2.5} />
        </button>
      )}

      {/* Bottom tab bar (phones) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/90 backdrop-blur-xl border-t border-slate-200/70 pb-safe">
        <div className="grid grid-cols-5 h-[64px]">
          {NAV.map((n) => {
            const active = mainTab === n.id;
            return (
              <button
                key={n.id}
                onClick={() => {
                  if (n.id === 'clients' && tab !== 'clients') setOpenClientId(null);
                  navigate(n.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 ${active ? 'text-brand-600' : 'text-slate-400'}`}
              >
                {n.icon}
                <span className="text-[11px] font-semibold">{n.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <Sheets
        sheet={sheet}
        setSheet={setSheet}
        clients={clients}
        setClients={setClients}
        profile={profile}
        notify={notify}
        onClientCreated={(id) => openClient(id)}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed left-1/2 -translate-x-1/2 z-[120] nd-fade" style={{ top: 'calc(12px + env(safe-area-inset-top))' }}>
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-slate-900 text-white text-[14px] font-medium shadow-xl max-w-[90vw]">
            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400 shrink-0" />
            <span className="truncate">{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
