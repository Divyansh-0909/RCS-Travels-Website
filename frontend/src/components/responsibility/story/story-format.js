// Small wording helpers shared by the review step panels.
export const when = value => value ? `${value.date}${value.time ? ' · ' + value.time.replace(/(\d{1,2}:\d{2}):\d{2}/, '$1') : ''}` : 'Not recorded';
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
export function detailName(item) {
  const raw = typeof item === 'string' ? item : item && typeof item === 'object' ? (item.label || item.field || item.key || item.name) : '';
  const text = String(raw || 'Unnamed detail').replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
export function listNames(items) {
  const names = items.map(detailName);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
