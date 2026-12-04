'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CONFLICTS, CONFLICT_KEYS, isConflictKey } from '@/lib/conflicts';
import { useConflict } from '@/lib/conflicts/context';
import { IntelTabs } from './IntelTabs';
import { OverviewTab } from './OverviewTab';
import { FusionTab } from './FusionTab';
import { SourcesTab } from './SourcesTab';
import { GraphTab } from './GraphTab';
import { CasesTab } from './CasesTab';
import { AiTab } from './AiTab';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'fusion', label: 'Fusion' },
  { id: 'sources', label: 'Sources' },
  { id: 'graph', label: 'Graph' },
  { id: 'cases', label: 'Cases' },
  { id: 'ai', label: 'AI' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function renderPanel(id: TabId) {
  switch (id) {
    case 'overview':
      return <OverviewTab />;
    case 'fusion':
      return <FusionTab />;
    case 'sources':
      return <SourcesTab />;
    case 'graph':
      return <GraphTab />;
    case 'cases':
      return <CasesTab />;
    case 'ai':
      return <AiTab />;
    default:
      return null;
  }
}

export function IntelWorkbench() {
  const { key, config, setConflict } = useConflict();
  const [active, setActive] = useState<TabId>('overview');
  const [visited, setVisited] = useState<TabId[]>(['overview']);

  const changeTab = (id: string) => {
    const match = TABS.find(tab => tab.id === id);
    if (!match) return;
    setActive(match.id);
    setVisited(previous => (previous.includes(match.id) ? previous : [...previous, match.id]));
  };

  return (
    <div className="intel-shell">
      <header className="intel-header">
        <div className="intel-brand">
          <Link href="/" className="intel-brand-link">
            INTELIGENCIA ABIERTA
          </Link>
          <div>
            <h1>Analyst Workbench</h1>
            <p>Evidencia trazable · derivados marcados · IA solo con citas</p>
          </div>
        </div>
        <div className="intel-header-tools">
          <label className="intel-field-inline" htmlFor="intel-conflict">
            Teatro
            <select
              id="intel-conflict"
              className="intel-select"
              value={key}
              onChange={event => {
                if (isConflictKey(event.target.value)) setConflict(event.target.value);
              }}
            >
              {CONFLICT_KEYS.map(conflictKey => (
                <option key={conflictKey} value={conflictKey}>
                  {CONFLICTS[conflictKey].label}
                </option>
              ))}
            </select>
          </label>
          <Link href="/replay" className="intel-link">
            Replay
          </Link>
          <Link href="/" className="intel-link">
            Dashboard
          </Link>
        </div>
      </header>

      <IntelTabs
        tabs={TABS}
        active={active}
        onChange={changeTab}
        ariaLabel="Secciones del Analyst Workbench"
      />

      <main className="intel-main">
        {TABS.map(tab =>
          visited.includes(tab.id) ? (
            <div
              key={tab.id}
              role="tabpanel"
              id={`panel-${tab.id}`}
              aria-labelledby={`tab-${tab.id}`}
              hidden={active !== tab.id}
              tabIndex={0}
              className="intel-tabpanel"
            >
              {renderPanel(tab.id)}
            </div>
          ) : null,
        )}
      </main>

      <footer className="intel-footer">
        <span>FUENTES PÚBLICAS / OSINT · CALIDAD = COMPLETITUD, NO VERACIDAD · CONFIANZA NO CALIBRADA</span>
        <span>
          {config.label} · {config.theater}
        </span>
      </footer>
    </div>
  );
}

export default IntelWorkbench;
