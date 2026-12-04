import type { Metadata } from 'next';
import { IntelWorkbench } from '@/components/intel/IntelWorkbench';

export const metadata: Metadata = {
  title: 'Analyst Workbench // INTELIGENCIA ABIERTA (IAO-X)',
  description:
    'Analyst Workbench de Inteligencia Abierta (IAO-X) con evidencia trazable: fusión explicable, registro de fuentes, grafo derivado, casos de analista y análisis local con citas verificadas.',
};

export default function IntelligencePage() {
  return <IntelWorkbench />;
}
