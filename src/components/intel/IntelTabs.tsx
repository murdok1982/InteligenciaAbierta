'use client';

// Accessible tab strip (WAI-ARIA tabs pattern):
// role=tablist / role=tab / aria-selected / roving tabindex and Left, Right,
// Home, End keyboard navigation. Panels live in the workbench and are linked
// through aria-controls / aria-labelledby.

import { useRef } from 'react';
import type { KeyboardEvent } from 'react';

export interface IntelTabDef {
  id: string;
  label: string;
}

export function IntelTabs({
  tabs,
  active,
  onChange,
  ariaLabel,
}: {
  tabs: readonly IntelTabDef[];
  active: string;
  onChange: (id: string) => void;
  ariaLabel: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const focusTab = (index: number) => {
    const bounded = (index + tabs.length) % tabs.length;
    onChange(tabs[bounded].id);
    refs.current[bounded]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault();
        focusTab(index + 1);
        break;
      case 'ArrowLeft':
        event.preventDefault();
        focusTab(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusTab(0);
        break;
      case 'End':
        event.preventDefault();
        focusTab(tabs.length - 1);
        break;
      default:
        break;
    }
  };

  return (
    <div className="intel-tablist" role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab, index) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            ref={element => {
              refs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            className="intel-tab"
            onClick={event => {
              onChange(tab.id);
              // Keep the active tab fully visible when the strip scrolls (mobile).
              const element = event.currentTarget;
              const strip = element.parentElement;
              if (!strip) return;
              const stripRect = strip.getBoundingClientRect();
              const rect = element.getBoundingClientRect();
              const pad = 8;
              if (rect.right > stripRect.right - pad) {
                strip.scrollLeft += rect.right - stripRect.right + pad;
              } else if (rect.left < stripRect.left + pad) {
                strip.scrollLeft -= stripRect.left + pad - rect.left;
              }
            }}
            onKeyDown={event => handleKeyDown(event, index)}
          >
            <span className="intel-tab-index" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
