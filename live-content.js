/* ============================================================
   Wikasitha Pre School — live content from Supabase
   Loaded AFTER the main page script. Fetches published content
   (events, announcements, gallery, teachers, site settings) and
   saves parent messages. Nothing here can modify content: the
   public "anon" key is read-only for published rows (see RLS).
   ============================================================ */
(function () {
  const cfg = window.WIK_CONFIG || {};
  const ok = v => v && !/PASTE_/.test(v);
  const configured = ok(cfg.SUPABASE_URL) && ok(cfg.SUPABASE_ANON_KEY) && window.supabase;
  const sb = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  window.WIK_DB = sb;

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const ACCENTS = ['yellow', 'cyan', 'purple2', 'pink', 'green'];
  const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fmtDate = s => { const [y, m, d] = String(s).split('-').map(Number); return { day: d, mon: MONTHS[m - 1] || '', long: new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) }; };
  const msg = (text, err) => `<div class="live-msg${err ? ' err' : ''}">${esc(text)}</div>`;
  const errText = e => '⚠️ Could not load content: ' + ((e && e.message) || e);

  // Not configured yet: hide the leftover demo controls and tell the visitor nothing is connected.
  if (!sb) {
    console.warn('[Wikasitha] Supabase is not configured. Edit supabase-config.js.');
    ['news-list'].forEach(id => { const el = $(id); if (el) el.innerHTML = msg('Content is not connected yet.'); });
    const g = $('gallery-empty'); if (g) g.style.display = 'block';
    return;
  }

  /* ---------- EVENTS ---------- */
  function eventCard(ev) {
    const d = fmtDate(ev.event_date);
    return `<div class="gc ev-card">
      <div class="ev-date-box"><div class="ev-day">${d.day}</div><div class="ev-mon">${d.mon}</div></div>
      <div class="ev-info" style="flex:1">
        ${ev.poster_url ? `<img class="ev-poster" src="${esc(ev.poster_url)}" alt="${esc(ev.title)}" loading="lazy"/>` : ''}
        <h4>${esc(ev.emoji || '🎉')} ${esc(ev.title)}</h4>
        <p>${esc(ev.description || '')}</p>
        <span class="ev-tag">${esc(ev.tag || '')}</span>
      </div></div>`;
  }
  async function loadEvents() {
    const grid = $('events-display'), none = $('no-events-msg');
    if (grid && !grid.dataset.loaded) { grid.style.display = 'grid'; grid.innerHTML = msg('Loading events…'); }
    const { data, error } = await sb.from('events').select('*').eq('published', true)
      .gte('event_date', todayStr()).order('event_date', { ascending: true });
    if (error) { if (grid) { grid.style.display = 'grid'; grid.innerHTML = msg(errText(error), true); } return; }
    if (grid) {
      grid.dataset.loaded = '1';
      if (!data.length) { grid.style.display = 'none'; if (none) none.style.display = 'block'; }
      else { if (none) none.style.display = 'none'; grid.style.display = 'grid'; grid.innerHTML = data.map(eventCard).join(''); }
    }
    const hw = $('home-events-wrap'), he = $('home-events');
    if (hw && he) { hw.style.display = data.length ? 'block' : 'none'; he.innerHTML = data.slice(0, 3).map(eventCard).join(''); }
  }

  /* ---------- ANNOUNCEMENTS ---------- */
  const newsCard = a => `<div class="gc news-card"><h4>📢 ${esc(a.title)}</h4><p>${esc(a.body || '')}</p><small>${esc(fmtDate(String(a.created_at).slice(0, 10)).long)}</small></div>`;
  async function loadAnnouncements() {
    const list = $('news-list');
    const { data, error } = await sb.from('announcements').select('*').eq('published', true).order('created_at', { ascending: false }).limit(50);
    if (error) { if (list) list.innerHTML = msg(errText(error), true); return; }
    if (list) list.innerHTML = data.length ? data.map(newsCard).join('') : msg('No announcements yet. Check back soon!');
    const w = $('home-news-wrap'), h = $('home-announcements');
    if (w && h) { w.style.display = data.length ? 'block' : 'none'; h.innerHTML = data.slice(0, 3).map(newsCard).join(''); }
  }

  /* ---------- GALLERY ---------- */
  async function loadGallery() {
    const grid = $('gallery-grid'), empty = $('gallery-empty');
    if (grid && !GALLERY_PHOTOS.length) { grid.innerHTML = msg('Loading photos…'); if (empty) empty.style.display = 'none'; }
    const { data, error } = await sb.from('gallery').select('*').eq('published', true).order('created_at', { ascending: false });
    if (error) { if (grid) grid.innerHTML = msg(errText(error), true); return; }
    GALLERY_PHOTOS = data.map(r => ({ url: r.image_url, name: r.caption || '', album: r.album || 'General' }));
    renderPublicGallery();
    const fw = $('home-feat-wrap'), fg = $('home-featured');
    const feat = data.filter(r => r.featured).slice(0, 6);
    if (fw && fg) {
      fw.style.display = feat.length ? 'block' : 'none';
      fg.innerHTML = feat.map(r => `<div class="gal-card" onclick="openLightbox('${esc(r.image_url)}','${esc((r.caption || '').replace(/'/g, ''))}')"><img src="${esc(r.image_url)}" alt="${esc(r.caption || '')}" loading="lazy"/><div class="gal-cap"><b>${esc(r.caption || '')}</b><span>${esc(r.album || '')}</span></div></div>`).join('');
    }
  }

  /* ---------- TEACHERS ---------- */
  async function loadTeachers() {
    const grid = $('team-grid'); if (!grid) return;
    const { data, error } = await sb.from('teachers').select('*').eq('published', true).order('sort_order', { ascending: true }).order('created_at', { ascending: true });
    if (error) { console.warn(error); return; }          // keep the built-in profiles if the fetch fails
    if (!data.length) return;                              // nothing published yet: keep the built-in profiles
    grid.innerHTML = data.map(t => {
      const c = ACCENTS.includes(t.accent) ? t.accent : 'purple2';
      return `<div class="gc team-card" style="border-top:4px solid var(--${c})">
        ${t.photo_url ? `<img src="${esc(t.photo_url)}" class="team-photo" alt="${esc(t.name)}" loading="lazy"/>` : ''}
        <div class="team-info"><h3>${esc(t.name)}</h3>
          <div class="team-role" style="color:var(--${c})">${esc(t.role || '')}</div>
          ${t.experience ? `<div class="team-exp">${esc(t.experience)}</div>` : ''}
          ${t.motto ? `<div class="team-motto">"${esc(t.motto)}"</div>` : ''}
        </div></div>`;
    }).join('');
  }

  /* ---------- SITE SETTINGS ---------- */
  async function loadSettings() {
    const { data, error } = await sb.from('site_settings').select('key,value');
    if (error) { console.warn(error); return; }
    data.forEach(r => {
      if (!r.value) return;
      document.querySelectorAll('[data-setting="' + r.key + '"]').forEach(el => { el.textContent = r.value; });
    });
  }

  /* ---------- CONTACT FORM -> messages table (private) ---------- */
  const origSend = window.sendEmail;
  window.sendEmail = async function () {
    const v = id => { const e = $(id); return e ? e.value.trim() : ''; };
    const name = v('f_name'), phone = v('f_phone'), child = v('f_child'), age = v('f_age');
    if (name && phone && child && age) {
      try {
        const { error } = await sb.from('messages').insert({ name, phone, email: v('f_email') || null, child_name: child, child_age: age, message: v('f_message') || null });
        if (error) console.warn('Message not saved to database:', error.message);
      } catch (e) { console.warn(e); }
    }
    return origSend ? origSend.apply(this, arguments) : undefined;   // still emails / opens Gmail as before
  };

  /* ---------- load + keep fresh ---------- */
  const loaders = { events: loadEvents, announcements: loadAnnouncements, gallery: loadGallery, teachers: loadTeachers, site_settings: loadSettings };
  const runAll = () => Object.values(loaders).forEach(f => f().catch(e => console.warn(e)));
  runAll();

  // Realtime (optional). Normal fetching above works even if this is unavailable.
  try {
    let timers = {};
    const ch = sb.channel('wik-public');
    Object.keys(loaders).forEach(tbl => ch.on('postgres_changes', { event: '*', schema: 'public', table: tbl }, () => {
      clearTimeout(timers[tbl]); timers[tbl] = setTimeout(() => loaders[tbl]().catch(() => { }), 400);
    }));
    ch.subscribe();
  } catch (e) { console.warn('Realtime unavailable', e); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) runAll(); });
  setInterval(() => { if (!document.hidden) runAll(); }, 120000);  // safety-net refresh every 2 min
})();
