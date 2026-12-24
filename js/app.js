/* Standalone Runtime Shim (nobel-arsivi) — zero-backend, zero-login, localStorage-only via VibeRuntime */
window.__VIBE_STANDALONE__ = true;
window.__VIBE_APP_ID__ = "nobel-arsivi";
if (typeof window.isLoggedIn !== 'function') window.isLoggedIn = function () { return false; };
if (typeof window.getCurrentUser !== 'function') window.getCurrentUser = function () { return null; };
if (typeof window.syncAppUserData !== 'function') window.syncAppUserData = async function () { return null; };
if (typeof window.saveAppUserData !== 'function') window.saveAppUserData = async function (aid, k, v) {
  return window.VibeRuntime ? window.VibeRuntime.storage.set(aid, k, v) : false;
};

function isNobelStandalone() {
  if (typeof window !== 'undefined' && window.__VIBE_STANDALONE__ === true) return true;
  if (typeof window !== 'undefined' && window.VibeRuntime && window.VibeRuntime.isStandalone === true) return true;
  try {
    const h = (window.location && window.location.hostname) || '';
    const p = (window.location && window.location.protocol) || '';
    return p === 'file:' || h.endsWith('.github.io');
  } catch (_) { return false; }
}

async function fetchNobelStandalone() {
  const firstRes = await fetch('https://api.nobelprize.org/2.1/nobelPrizes?limit=100&offset=0');
  if (!firstRes.ok) throw new Error('Nobel Vakfı API yanıt vermedi');
  const first = await firstRes.json();
  const total = Number(first.meta && first.meta.count) || 682;
  const offsets = [];
  for (let off = 100; off < total; off += 100) offsets.push(off);
  const rest = await Promise.allSettled(
    offsets.map(off => fetch(`https://api.nobelprize.org/2.1/nobelPrizes?limit=100&offset=${off}`).then(r => r.json()))
  );
  const rawList = [...(first.nobelPrizes || [])];
  for (const r of rest) {
    if (r.status === 'fulfilled' && r.value && r.value.nobelPrizes) rawList.push(...r.value.nobelPrizes);
  }
  const seen = new Set();
  const prizes = rawList.filter(p => {
    const key = p.awardYear + '|' + ((p.category && p.category.en) || '');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(p => ({
    year: p.awardYear,
    category: (p.category && p.category.en) || '',
    categoryFullName: (p.categoryFullName && p.categoryFullName.en) || '',
    prizeAmount: p.prizeAmount || 0,
    laureates: (p.laureates || []).map(l => ({
      id: l.id,
      name: (l.knownName && l.knownName.en) || (l.orgName && l.orgName.en) || 'İsimsiz',
      motivation: (l.motivation && l.motivation.en) || (p.topMotivation && p.topMotivation.en) || 'İnsanlığa üstün katkı.'
    }))
  })).sort((a, b) => Number(b.year) - Number(a.year) || String(a.category).localeCompare(String(b.category)));
  return { success: true, count: prizes.length, prizes };
}

let allPrizes = [];
// XSS Prevention: HTML escape utility
function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

        const RENDER_BATCH = 60;
        let filteredPrizes = [];
        let renderBatch = RENDER_BATCH;

        async function loadNobelPrizes() {
          try {
            const data = isNobelStandalone()
              ? await fetchNobelStandalone()
              : await (await fetch('/api/nobel/prizes')).json();
            if (!data.success) throw new Error(data.error);

            allPrizes = data.prizes || [];
            document.getElementById('nobel-count-badge').innerText = allPrizes.length;

            document.getElementById('nobel-loading').classList.add('hidden');
            document.getElementById('nobel-grid').classList.remove('hidden');

            filterNobelPrizes();
          } catch(err) {
            window.vibeSetHTML(document.getElementById('nobel-loading'), '<span class="text-rose-500 font-medium text-sm">Nobel arşivi yüklenemedi: ' + escapeHtml(err.message) + '</span>');
          }
        }

        function filterNobelPrizes() {
          const q = (document.getElementById('nobel-search').value || '').trim().toLowerCase();
          const cat = document.getElementById('nobel-category-select').value;

          const list = allPrizes.filter(p => {
            const matchCat = cat === 'all' || p.category.toLowerCase() === cat.toLowerCase();
            const laureateNames = (p.laureates || []).map(l => l.name.toLowerCase()).join(' ');
            const motivations = (p.laureates || []).map(l => (l.motivation || '').toLowerCase()).join(' ');
            const matchQ = !q || laureateNames.includes(q) || motivations.includes(q) || String(p.year).includes(q) || p.category.toLowerCase().includes(q);
            return matchCat && matchQ;
          });

          filteredPrizes = list;
          renderBatch = RENDER_BATCH;
          renderGrid(list);
        }

        function showMoreNobel() {
          renderBatch += RENDER_BATCH;
          renderGrid(filteredPrizes);
        }

        function quickNobel(term) {
          document.getElementById('nobel-search').value = term;
          filterNobelPrizes();
        }

        function renderGrid(list) {
          const grid = document.getElementById('nobel-grid');
          if (list.length === 0) {
            window.vibeSetHTML(grid, '<div class="col-span-full py-12 text-center text-mistral-stone font-medium text-sm">Arama kriterlerine uygun Nobel kaydı bulunamadı.</div>');
            return;
          }

          const visible = list.slice(0, renderBatch);
          window.vibeSetHTML(grid, visible.map(p => {
            const laureatesHtml = (p.laureates || []).map(l => `
              <div class="p-3 rounded-lg bg-mistral-cream/50 border border-mistral-beige-deep/80 space-y-1">
                <h4 class="font-bold text-sm font-editorial text-mistral-ink flex items-center gap-1.5">
                  <span><svg class="w-4 h-4 inline-block shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg></span> ${escapeHtml(l.name)}
                </h4>
                <p class="text-xs text-mistral-slate leading-relaxed italic">
                  "${escapeHtml(l.motivation)}"
                </p>
              </div>
            `).join('');

            return `
              <div class="p-6 rounded-xl bg-white border border-mistral-hairline hover:border-mistral-orange/40 hover:shadow-md transition duration-200 flex flex-col justify-between group">
                <div>
                  <div class="flex items-center justify-between mb-3">
                    <span class="text-xs font-bold text-mistral-orange uppercase tracking-wider">${escapeHtml(p.category)}</span>
                    <span class="px-2.5 py-0.5 rounded-full bg-mistral-cream text-mistral-ink border border-mistral-beige-deep text-xs font-bold">
                      ${escapeHtml(p.year)}
                    </span>
                  </div>

                  <h3 class="text-lg font-bold font-editorial text-mistral-ink mb-4">
                    ${escapeHtml(p.categoryFullName || p.category + ' Ödülü')}
                  </h3>

                  <div class="space-y-2 mb-4">
                    ${laureatesHtml}
                  </div>
                </div>

                <div class="pt-3 border-t border-mistral-hairline flex items-center justify-between text-[11px] text-mistral-stone font-mono">
                  <span>Ödül: ${Number(p.prizeAmount || 0).toLocaleString('en-US')} SEK</span>
                  <span class="text-mistral-orange font-bold font-sans">Nobel Vakfı Resmi</span>
                </div>
              </div>
            `;
          }).join(''));

          if (list.length > renderBatch) {
            window.vibeAppendHTML(grid, `
              <button data-vibe-onclick="showMoreNobel" class="col-span-full mx-auto px-6 py-3 rounded-xl bg-white border border-mistral-hairline hover:border-mistral-orange/40 text-sm font-bold text-mistral-ink transition">
                ${list.length - renderBatch} kaydı daha göster ▾
              </button>
            `);
          }
        }

        document.addEventListener('DOMContentLoaded', loadNobelPrizes);
window.showMoreNobel = showMoreNobel;
