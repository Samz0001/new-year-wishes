/* Data layer: Supabase functions from the supabase folder, called with plain fetch.
   The publishable key is meant to be public. The tables themselves are closed;
   the access code and the midnight lock are checked inside the database. */
const store = (() => {
  const URL = 'https://sxmemoufhjavqlzlizwa.supabase.co/rest/v1/rpc/';
  const API_KEY = 'sb_publishable_uAMcQ-vtdXxM6qcvwtkVBw_ZOsZyH6E';
  const KEY = 'new-year-sky';                       // this device's unlocked sky: { slug, name, code, share }

  async function rpc(fn, args) {
    const res = await fetch(URL + fn, {
      method: 'POST', headers: { apikey: API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify(args), signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`${fn}: ${res.status} ${await res.text()}`);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }
  const me = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const save = box => { localStorage.setItem(KEY, JSON.stringify(box)); return box; };

  return {
    me,
    lock() { localStorage.removeItem(KEY); },

    /* Returns null when the link name is taken. */
    async createPage({ slug, name, design }) {
      const box = await rpc('create_box', { p_slug: slug, p_name: name, p_design: design });
      return box && save(box);
    },
    /* Returns null when the name and code don't match. */
    async unlock(slug, code) {
      code = code.trim().toUpperCase();
      const box = await rpc('open_box', { p_slug: slug, p_code: code });
      return box && save({ slug: box.slug, name: box.name, code, share: box.share });
    },
    getPage: slug => rpc('get_box', { p_slug: slug }),
    /* The sky behind a friend link. It never includes the owner's own link. */
    getShared: share => rpc('get_shared_box', { p_share: share }),

    sendWish: ({ share, from, message, colour }) => rpc('send_wish',
      { p_share: share, p_from: from, p_message: message, p_colour: colour, p_from_share: me()?.share || null }),
    /* { open, wishes } for the unlocked sky. `message` is null until midnight.
       Null when the saved code no longer works. */
    async received() {
      const m = me(), box = m && await rpc('open_box', { p_slug: m.slug, p_code: m.code });
      return box && { open: box.open, design: box.design, share: box.share, wishes: box.wishes.map(w => ({ ...w, to: box.name })) };
    },
    async setDesign(design) {
      const m = me();
      if (!m || !await rpc('set_design', { p_slug: m.slug, p_code: m.code, p_design: design })) throw new Error('design not saved');
    },
    async markOpened(id) {
      const m = me();
      if (m) await rpc('mark_opened', { p_slug: m.slug, p_code: m.code, p_id: id });
    },
  };
})();
