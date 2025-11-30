// src/pages/Watchlists.jsx
import { useEffect, useMemo, useState } from "react";
import api from "../api/api";
import { getUser } from "../auth";

export default function Watchlists() {
  const user = getUser();

  // FIXED: In your DB, watchlist entries are the items themselves
  const [watchlistItems, setWatchlistItems] = useState([]);
  const [media, setMedia] = useState([]);

  // forms
  const [adding, setAdding] = useState({ mediaId: "", status: "plan_to_watch", user_rating: null, notes: "" });
  const [editingItemId, setEditingItemId] = useState(null);
  const [editing, setEditing] = useState({ status: "plan_to_watch", user_rating: null, notes: "" });

  // filters/sort
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("added-desc");

  // ---------- load base data ----------
  useEffect(() => {
    (async () => {
      const [items, m] = await Promise.all([
        api.watchlists.list(user.id), // FIXED: This returns watchlist items for the user
        api.media.list(),
      ]);
      setWatchlistItems(items);
      setMedia(m);
    })();
  }, [user.id]);

  // ---------- computed ----------
  const itemsEnriched = useMemo(() => {
    const rows = watchlistItems.map(it => {
      const m = media.find(x => x.id === it.mediaId);
      return {
        ...it,
        title: m?.title || "(missing)",
        type: m?.type || "",
        posterUrl: m?.posterUrl || "",
        addedDate: new Date(it.added_date || it.addedAt),
      };
    });

    // filter by query
    const term = q.toLowerCase();
    let filtered = rows.filter(r =>
      [r.title, r.type, r.notes, r.status].some(x => String(x || "").toLowerCase().includes(term))
    );

    // sort
    const cmp = {
      "added-desc": (a, b) => b.addedDate - a.addedDate,
      "added-asc": (a, b) => a.addedDate - b.addedDate,
      "priority": (a, b) => (b.user_rating || 0) - (a.user_rating || 0), // FIXED: Using user_rating as priority
      "title": (a, b) => a.title.localeCompare(b.title),
    }[sort];

    return filtered.sort(cmp);
  }, [watchlistItems, media, q, sort]);

  // ---------- item actions ----------
  const addItem = async (e) => {
    e.preventDefault();
    if (!adding.mediaId) return;
    
    // FIXED: Your DB structure - create watchlist entry directly
    const row = await api.watchlists.create({
      userId: user.id,
      mediaId: Number(adding.mediaId),
      status: adding.status,
      user_rating: adding.user_rating ? Number(adding.user_rating) : null,
      notes: adding.notes || "",
    });
    
    setWatchlistItems(prev => [...prev, row]);
    setAdding({ mediaId: "", status: "plan_to_watch", user_rating: null, notes: "" });
  };

  const startEditItem = (it) => {
    setEditingItemId(it.id);
    setEditing({ 
      status: it.status || "plan_to_watch", 
      user_rating: it.user_rating || null, 
      notes: it.notes || "" 
    });
  };

  const saveItem = async (id) => {
    // FIXED: Update watchlist entry directly
    const upd = await api.watchlists.update({ 
      id, 
      status: editing.status,
      user_rating: editing.user_rating ? Number(editing.user_rating) : null,
      notes: editing.notes 
    });
    setWatchlistItems(prev => prev.map(i => i.id === id ? upd : i));
    setEditingItemId(null);
  };

  const removeItem = async (id) => {
    await api.watchlists.remove(id);
    setWatchlistItems(prev => prev.filter(i => i.id !== id));
  };

  // FIXED: Status options for your DB
  const statusOptions = [
    { value: "plan_to_watch", label: "Plan to Watch" },
    { value: "watching", label: "Watching" },
    { value: "completed", label: "Completed" },
    { value: "dropped", label: "Dropped" }
  ];

  return (
    <div className="container-fluid">
      <div className="card">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <h5 className="card-title m-0">My Watchlist</h5>
            <div className="d-flex gap-2">
              <input
                className="form-control"
                style={{ maxWidth: 220 }}
                placeholder="Search title/type/notes/status"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <select className="form-select" style={{ maxWidth: 180 }} value={sort} onChange={e=>setSort(e.target.value)}>
                <option value="added-desc">Newest first</option>
                <option value="added-asc">Oldest first</option>
                <option value="priority">Rating (high → low)</option>
                <option value="title">Title (A→Z)</option>
              </select>
            </div>
          </div>

          {/* add item */}
          <form className="row g-3 align-items-end mb-4 p-3 bg-light rounded" onSubmit={addItem}>
            <div className="col-md-4">
              <label className="form-label">Media</label>
              <select className="form-select"
                      value={adding.mediaId}
                      onChange={e => setAdding({ ...adding, mediaId: e.target.value })}
                      required>
                <option value="">Select media…</option>
                {media.map(m => (
                  <option key={m.id} value={m.id}>{m.title} ({m.type})</option>
                ))}
              </select>
            </div>
            
            <div className="col-md-2">
              <label className="form-label">Status</label>
              <select className="form-select"
                      value={adding.status}
                      onChange={e => setAdding({ ...adding, status: e.target.value })}>
                {statusOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            
            <div className="col-md-2">
              <label className="form-label">Rating (1-10)</label>
              <input className="form-control" type="number" min="1" max="10"
                     value={adding.user_rating || ""}
                     onChange={e => setAdding({ ...adding, user_rating: e.target.value ? Number(e.target.value) : null })} />
            </div>
            
            <div className="col-md-3">
              <label className="form-label">Notes</label>
              <input className="form-control"
                     value={adding.notes}
                     onChange={e => setAdding({ ...adding, notes: e.target.value })} />
            </div>
            
            <div className="col-md-1 d-flex align-items-end">
              <button className="btn btn-primary w-100">
                Add
              </button>
            </div>
          </form>

          {/* table */}
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th style={{ width: 120 }}>Status</th>
                  <th style={{ width: 100 }}>Rating</th>
                  <th>Notes</th>
                  <th style={{ width: 120 }}>Added</th>
                  <th style={{ width: 140 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {itemsEnriched.map(it => (
                  <tr key={it.id}>
                    <td>
                      <div className="d-flex align-items-center">
                        {it.posterUrl && (
                          <img src={it.posterUrl} alt={it.title} 
                               style={{ width: 40, height: 60, objectFit: 'cover' }} 
                               className="me-3 rounded" />
                        )}
                        <span>{it.title}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${it.type === 'movie' ? 'bg-primary' : 'bg-success'}`}>
                        {it.type}
                      </span>
                    </td>
                    <td>
                      {editingItemId === it.id ? (
                        <select className="form-select form-select-sm"
                                value={editing.status}
                                onChange={e => setEditing({ ...editing, status: e.target.value })}>
                          {statusOptions.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      ) : (
                        <span className={`badge ${
                          it.status === 'completed' ? 'bg-success' :
                          it.status === 'watching' ? 'bg-warning text-dark' :
                          it.status === 'dropped' ? 'bg-danger' : 'bg-secondary'
                        }`}>
                          {statusOptions.find(opt => opt.value === it.status)?.label || it.status}
                        </span>
                      )}
                    </td>
                    <td>
                      {editingItemId === it.id ? (
                        <input className="form-control form-control-sm" type="number" min="1" max="10"
                               value={editing.user_rating || ""}
                               onChange={e => setEditing({ ...editing, user_rating: e.target.value ? Number(e.target.value) : null })} />
                      ) : (
                        <span>{it.user_rating ? `${it.user_rating}/10` : "-"}</span>
                      )}
                    </td>
                    <td>
                      {editingItemId === it.id ? (
                        <input className="form-control form-control-sm"
                               value={editing.notes}
                               onChange={e => setEditing({ ...editing, notes: e.target.value })} />
                      ) : (
                        <span>{it.notes || <span className="text-muted">—</span>}</span>
                      )}
                    </td>
                    <td>{it.addedDate.toLocaleDateString()}</td>
                    <td>
                      <div className="btn-group">
                        {editingItemId === it.id ? (
                          <>
                            <button className="btn btn-sm btn-success" onClick={() => saveItem(it.id)}>Save</button>
                            <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditingItemId(null)}>Cancel</button>
                          </>
                        ) : (
                          <>
                            <button className="btn btn-sm btn-outline-primary" onClick={() => startEditItem(it)}>Edit</button>
                            <button className="btn btn-sm btn-outline-danger" onClick={() => removeItem(it.id)}>Remove</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

                {itemsEnriched.length === 0 && (
                  <tr>
                    <td colSpan="7" className="text-center text-muted py-4">
                      No items in your watchlist. Add some media above!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}