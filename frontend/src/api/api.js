// src/api.js
const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

// helpers
const delay = (ms = 200) => new Promise(r => setTimeout(r, ms));
const read  = (k) => JSON.parse(localStorage.getItem(k) || "[]");
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const nextId = (rows) => (rows.length ? Math.max(...rows.map(r => r.id)) + 1 : 1);

// keys
const K = {
  USERS: "users",
  GENRES: "genres",
  MEDIA: "media_items",
  MEDIA_GENRE: "media_genre",           // [{mediaId, genreId}]
  WATCHLISTS: "watchlists",
  WATCHLIST_ITEMS: "watchlist_items",
};

// seed mock data
(function seed() {
  if (!localStorage.getItem(K.USERS)) {
    write(K.USERS, [{ id: 1, name: "Student User", email: "student@example.com", password: "password123" }]);
  }
  if (!localStorage.getItem(K.GENRES)) {
    write(K.GENRES, [{ id:1, name:"Action" }, { id:2, name:"Drama" }, { id:3, name:"Comedy" }]);
  }
  if (!localStorage.getItem(K.MEDIA)) {
    write(K.MEDIA, [
      { id:1, title:"Inception", type:"Movie", releaseDate:"2010-07-16", runtimeMin:148, description:"" },
      { id:2, title:"The Office", type:"TVShow", startYear:2005, endYear:2013, description:"" },
    ]);
  }
  if (!localStorage.getItem(K.MEDIA_GENRE)) {
    write(K.MEDIA_GENRE, [{ mediaId:1, genreId:1 }, { mediaId:2, genreId:3 }]);
  }
  if (!localStorage.getItem(K.WATCHLISTS)) {
    write(K.WATCHLISTS, [{ id:1, userId:1, name:"My Watchlist", isDefault:true, createdAt:new Date().toISOString() }]);
  }
  if (!localStorage.getItem(K.WATCHLIST_ITEMS)) {
    write(K.WATCHLIST_ITEMS, [{ id:1, watchlistId:1, mediaId:1, addedAt:new Date().toISOString(), priority:3, notes:"" }]);
  }
})();

const api = USE_MOCK ? mockApi() : realApi(); // realApi is placeholder for later SQL backend
export default api;

// ---------------- MOCK IMPLEMENTATION ----------------
function mockApi() {
  return {
    // ---------- auth ----------
    login: async ({ email, password }) => {
      await delay();
      const users = read(K.USERS);
      const u = users.find(x => x.email.toLowerCase() === String(email).toLowerCase());
      if (u && u.password === password) return { id: u.id, name: u.name, email: u.email };
      throw new Error("Invalid credentials");
    },
    register: async ({ name, email, password }) => {
      await delay();
      const users = read(K.USERS);
      if (users.some(x => x.email.toLowerCase() === String(email).toLowerCase())) {
        throw new Error("Email already registered");
      }
      const id = nextId(users);
      const user = { id, name, email, password };
      users.push(user); write(K.USERS, users);
      // default watchlist
      const wls = read(K.WATCHLISTS);
      wls.push({ id: nextId(wls), userId: id, name: "My Watchlist", isDefault: true, createdAt: new Date().toISOString() });
      write(K.WATCHLISTS, wls);
      return { id, name, email };
    },

    // ---------- genres ----------
    genres: {
      list:   async () => { await delay(); return read(K.GENRES); },
      create: async (g) => { await delay(); const rows = read(K.GENRES); const row = { id: nextId(rows), ...g }; rows.push(row); write(K.GENRES, rows); return row; },
      update: async (g) => { await delay(); const rows = read(K.GENRES); const i = rows.findIndex(r => r.id === g.id); if (i<0) throw new Error("Not found"); rows[i] = { ...rows[i], ...g }; write(K.GENRES, rows); return rows[i]; },
      remove: async (id) => { await delay(); write(K.GENRES, read(K.GENRES).filter(r => r.id !== id)); write(K.MEDIA_GENRE, read(K.MEDIA_GENRE).filter(x => x.genreId !== id)); return true; },
    },

    // ---------- media ----------
    media: {
      list:   async () => { await delay(); return read(K.MEDIA); },
      create: async (m) => { await delay(); const rows = read(K.MEDIA); const row = { id: nextId(rows), ...m }; rows.push(row); write(K.MEDIA, rows); return row; },
      update: async (m) => { await delay(); const rows = read(K.MEDIA); const i = rows.findIndex(r => r.id === m.id); if (i<0) throw new Error("Not found"); rows[i] = { ...rows[i], ...m }; write(K.MEDIA, rows); return rows[i]; },
      remove: async (id) => { await delay(); write(K.MEDIA, read(K.MEDIA).filter(r => r.id !== id)); write(K.MEDIA_GENRE, read(K.MEDIA_GENRE).filter(x => x.mediaId !== id)); return true; },
      setGenres: async (mediaId, genreIds) => {
        await delay();
        const mg = read(K.MEDIA_GENRE).filter(x => x.mediaId !== mediaId);
        genreIds.forEach(gid => mg.push({ mediaId, genreId: gid }));
        write(K.MEDIA_GENRE, mg);
        return true;
      },
      getGenres: async (mediaId) => {
        await delay();
        const gs = read(K.GENRES);
        const ids = read(K.MEDIA_GENRE).filter(x => x.mediaId === mediaId).map(x => x.genreId);
        return gs.filter(g => ids.includes(g.id));
      },
    },

    // ---------- watchlists & items (minimal for Add to Watchlist) ----------
    watchlists: {
      list: async (userId) => { await delay(); return read(K.WATCHLISTS).filter(w => w.userId === userId); },
      defaultFor: async (userId) => { await delay(); return read(K.WATCHLISTS).find(w => w.userId === userId && w.isDefault) || null; },
      create: async (w) => { await delay(); const rows = read(K.WATCHLISTS); const row = { id: nextId(rows), createdAt:new Date().toISOString(), isDefault:false, ...w }; rows.push(row); write(K.WATCHLISTS, rows); return row; },
      update: async (w) => { await delay(); const rows = read(K.WATCHLISTS); const i = rows.findIndex(r => r.id === w.id); if (i<0) throw new Error("Not found"); rows[i] = { ...rows[i], ...w }; write(K.WATCHLISTS, rows); return rows[i]; },
      remove: async (id) => { await delay(); write(K.WATCHLISTS, read(K.WATCHLISTS).filter(r => r.id !== id)); write(K.WATCHLIST_ITEMS, read(K.WATCHLIST_ITEMS).filter(x => x.watchlistId !== id)); return true; },
    },
    watchlistItems: {
      list:   async (watchlistId) => { await delay(); return read(K.WATCHLIST_ITEMS).filter(i => i.watchlistId === watchlistId); },
      create: async (row) => { await delay(); const rows = read(K.WATCHLIST_ITEMS); const item = { id: nextId(rows), addedAt: new Date().toISOString(), priority: 3, notes: "", ...row }; rows.push(item); write(K.WATCHLIST_ITEMS, rows); return item; },
      update: async (item) => { await delay(); const rows = read(K.WATCHLIST_ITEMS); const i = rows.findIndex(r => r.id === item.id); if (i<0) throw new Error("Not found"); rows[i] = { ...rows[i], ...item }; write(K.WATCHLIST_ITEMS, rows); return rows[i]; },
      remove: async (id) => { await delay(); write(K.WATCHLIST_ITEMS, read(K.WATCHLIST_ITEMS).filter(r => r.id !== id)); return true; },
    },
  };
}

console.log("USE_MOCK:", USE_MOCK);
console.log("API:", api);


// ---------------- REAL (placeholder for SQL backend) ----------------
function realApi() {
  const json = async (res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); };
  const base = BASE_URL;

  return {
    login: async (body) =>
  fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  }).then(json),
    register: async (body) =>
  fetch(`${base}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  }).then(json),
    genres: {
list:   async () => fetch(`${base}/genres`, {
  credentials: "include"
}).then(json),

create: async (g) => fetch(`${base}/genres`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify(g)
}).then(json),

update: async (g) => fetch(`${base}/genres/${g.id}`, {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify(g)
}).then(json),

remove: async (id) => fetch(`${base}/genres/${id}`, {
  method: "DELETE",
  credentials: "include"
}).then(/*...*/),

    },

    media: {
list: async () => fetch(`${base}/media`, {
  credentials: "include"
}).then(json),

create: async (m) => fetch(`${base}/media`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify(m)
}).then(json),

update: async (m) => fetch(`${base}/media/${m.id}`, {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify(m)
}).then(json),

remove: async (id) => fetch(`${base}/media/${id}`, {
  method: "DELETE",
  credentials: "include"
}).then(/*...*/),

setGenres: async (mediaId, genreIds) => fetch(`${base}/media/${mediaId}/genres`, {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify({ genreIds })
}).then(json),

getGenres: async (mediaId) => fetch(`${base}/media/${mediaId}/genres`, {
  credentials: "include"
}).then(json),

    },

    watchlists: {
list: async (userId) => fetch(`${base}/users/${userId}/watchlists`, {
  credentials: "include"
}).then(json),

defaultFor: async (userId) => fetch(`${base}/users/${userId}/watchlists/default`, {
  credentials: "include"
}).then(json),

create: async (w) => fetch(`${base}/watchlists`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify(w)
}).then(json),

update: async (w) => fetch(`${base}/watchlists/${w.id}`, {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify(w)
}).then(json),

remove: async (id) => fetch(`${base}/watchlists/${id}`, {
  method: "DELETE",
  credentials: "include"
}).then(/*...*/),

    },
    watchlistItems: {
list: async (watchlistId) => fetch(`${base}/watchlists/${watchlistId}/items`, {
  credentials: "include"
}).then(json),

create: async (row) => fetch(`${base}/watchlists/${row.watchlistId}/items`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify(row)
}).then(json),

update: async (item) => fetch(`${base}/watchlists/items/${item.id}`, {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify(item)
}).then(json),

remove: async (id) => fetch(`${base}/watchlists/items/${id}`, {
  method: "DELETE",
  credentials: "include"
}).then(/*...*/),

    },
  };
}