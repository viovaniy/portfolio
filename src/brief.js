// Sends the request to /api/brief, which forwards it to Telegram.
const opened = Date.now();

// Where the visitor came from: ?from= or utm tags, otherwise the referring site.
export function noteSource() {
  try {
    if (sessionStorage.getItem('from')) return;
    const q = new URLSearchParams(location.search), tag = q.get('from') || ['utm_source', 'utm_medium', 'utm_campaign'].map((k) => q.get(k)).filter(Boolean).join(' / ');
    const host = document.referrer ? new URL(document.referrer).host : '';
    sessionStorage.setItem('from', tag || (host && host !== location.host ? host.replace(/^www\./, '') : 'direct'));
  } catch {}
}

export async function sendBrief(brief, began) {
  let source = '', timeZone = '';
  try { source = sessionStorage.getItem('from') || ''; } catch {}
  try { timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
  const insight = {
    source, timeZone,
    onSite: Math.round((Date.now() - opened) / 1000),
    filling: began ? Math.max(1, Math.round((Date.now() - began) / 1000)) : 0,
    localTime: new Date().toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }),
    languages: (navigator.languages || [navigator.language]).slice(0, 3).join(', '),
    screen: `${screen.width}×${screen.height}`
  };
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), 20000);
  try {
    const r = await fetch('/api/brief', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...brief, insight }), signal: stop.signal });
    return r.ok && (await r.json()).success === true;
  } catch { return false; } finally { clearTimeout(late); }
}
