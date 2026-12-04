// Escape untrusted text before embedding it in an HTML string.
// Leaflet popups, tooltips and divIcons render their content as innerHTML,
// so every value coming from an external feed MUST go through esc().

export function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
