import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { ConflictProvider } from "@/lib/conflicts/context";

// Render pages per request so Next injects the per-request CSP nonce into its
// scripts. With a nonce + strict-dynamic, a statically prerendered page would
// ship scripts without the nonce and the browser would block them.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "INTELIGENCIA ABIERTA // IAO-X",
  description:
    "Plataforma OSINT de inteligencia: recopilación multidominio, procedencia trazable, modelo canónico, fusión de evidencias, grafo de conocimiento e IA local con abstención. Tres teatros (Irán/Israel, Rusia/Ucrania, Taiwán/China). Basada en IRONSIGHT (MIT) de Nobler Works; mantenida y ampliada por Gustavo Lobato. Los datos pertenecen a sus proveedores.",
  applicationName: "INTELIGENCIA ABIERTA",
  keywords: [
    "OSINT",
    "inteligencia",
    "procedencia",
    "grafo de conocimiento",
    "IA local",
    "Iran",
    "Israel",
    "Russia",
    "Ukraine",
    "Taiwan",
    "China",
  ],
  authors: [
    { name: "Gustavo Lobato", url: "https://github.com/murdok1982" },
    { name: "Nobler Works", url: "https://noblerworks.com/" },
  ],
  icons: [{ rel: "icon", url: "/favicon.svg", type: "image/svg+xml" }],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="scanlines antialiased">
        <ConflictProvider>
          {children}
        </ConflictProvider>
      </body>
    </html>
  );
}
