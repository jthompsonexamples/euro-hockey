/**
 * Small HTML-safe string helpers shared by the presentation and service layers.
 * Import these helpers into another browser project whenever untrusted text is
 * interpolated into markup or a stable, human-readable identifier is needed.
 */

/**
 * Escape a value for safe insertion into an HTML text or quoted-attribute context.
 * @param {unknown} value Value to encode.
 * @returns {string} HTML-escaped string.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Convert a display name into a lowercase, ASCII, dash-separated identifier.
 * @param {unknown} value Human-readable value.
 * @returns {string} Stable slug.
 */
export function slugify(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
