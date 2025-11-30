// src/pages/Media.jsx
import { useEffect, useMemo, useState } from "react";
import api from "../api/api";
import { getUser } from "../auth";

const empty = { 
  id: null, 
  title: "", 
  type: "movie",
  releaseYear: "",        // CHANGED: from release_year
  runtimeMin: "",         // CHANGED: from duration_minutes
  startYear: "", 
  endYear: "", 
  description: "", 
  genres: [], 
};

export default function Media() {
  const user = getUser();

  // data
  const [rows, setRows] = useState([]);
  const [genres, setGenres] = useState([]);
  const [defaultWL, setDefaultWL] = useState(null);

  // form
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);

  // ui
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [newGenre, setNewGenre] = useState("");
  const [savingGenre, setSavingGenre] = useState(false);
  const [busyAddToWL, setBusyAddToWL] = useState(null);

  // load base data
  useEffect(() => {
    (async () => {
      const [m, g] = await Promise.all([api.media.list(), api.genres.list()]);
      setRows(m);
      setGenres(g);
      const def = await api.watchlists.defaultFor(user.id);
      setDefaultWL(def);
    })();
  }, [user.id]);

  // filtered
  const filtered = useMemo(() => {
    const t = q.toLowerCase();
    return rows.filter(r =>
      [r.title, r.type, r.description].some(x => String(x||"").toLowerCase().includes(t))
    );
  }, [rows, q]);

  // helpers
  const reset = () => { setForm(empty); setEditingId(null); setMsg(""); setNewGenre(""); };

  const startEdit = async (r) => {
    setEditingId(r.id);
    setMsg("");
    
    // FIXED: Map database fields to form fields
    setForm({
      id: r.id,
      title: r.title || "",
      type: r.type || "movie",
      releaseYear: r.releaseYear || "",        // CHANGED
      runtimeMin: r.runtimeMin ?? "",          // CHANGED  
      startYear: r.startYear ?? "",
      endYear: r.endYear ?? "",
      description: r.description || "",
      genres: [],
    });
    
    const gs = await api.media.getGenres(r.id);
    setForm(f => ({ ...f, genres: gs.map(g => g.id) }));
  };

  const toggleGenre = (gid) => {
    setForm(f => f.genres.includes(gid)
      ? { ...f, genres: f.genres.filter(x => x !== gid) }
      : { ...f, genres: [...f.genres, gid] }
    );
  };

  const removeGenreChip = (gid) => {
    setForm(f => ({ ...f, genres: f.genres.filter(x => x !== gid) }));
  };

  const addGenreInline = async (e) => {
    e.preventDefault();
    const name = newGenre.trim();
    if (!name) return;
    setSavingGenre(true);
    try {
      const existing = genres.find(g => g.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        setForm(f => ({ ...f, genres: [...new Set([...(f.genres||[]), existing.id])] }));
        setNewGenre("");
        return;
      }
      const created = await api.genres.create({ name });
      const updated = await api.genres.list();
      setGenres(updated);
      setForm(f => ({ ...f, genres: [...new Set([...(f.genres||[]), created.id])] }));
      setNewGenre("");
    } finally {
      setSavingGenre(false);
    }
  };

const submit = async (e) => {
    e.preventDefault();
    setMsg("");
    try {
      // FIXED: Use consistent field names
      const payload = {
        ...form,
        // Convert back to database field names for the API
        release_year: form.type === "movie" ? (form.releaseYear ? Number(form.releaseYear) : undefined) : undefined,
        duration_minutes: form.type === "movie" ? Number(form.runtimeMin) || 0 : undefined,
        start_year: form.type === "tv_show" ? (form.startYear ? Number(form.startYear) : undefined) : undefined,
        end_year: form.type === "tv_show" ? (form.endYear ? Number(form.endYear) : undefined) : undefined,
      };
      
      let saved;
      if (editingId) {
        saved = await api.media.update({ ...payload, id: editingId });
      } else {
        saved = await api.media.create(payload);
      }
      await api.media.setGenres(saved.id, form.genres);
      setRows(await api.media.list());
      reset();
      setMsg("Saved ✅");
    } catch (err) {
      setMsg(err.message || "Save failed.");
    }
  };

  const remove = async (id) => {
    if (!confirm("Delete this media item?")) return;
    await api.media.remove(id);
    setRows(await api.media.list());
    if (editingId === id) reset();
  };

  // FIXED: Add to watchlist for your DB structure
  const addToWatchlist = async (mediaId) => {
    if (!defaultWL) {
      setMsg("No default watchlist found. Create one first.");
      return;
    }
    setBusyAddToWL(mediaId);
    try {
      // In your DB, watchlist is a direct relationship, not separate items
      await api.watchlists.create({
        userId: user.id,
        mediaId: mediaId,
        status: 'plan_to_watch'
      });
      setMsg("Added to watchlist ✅");
    } catch (err) {
      setMsg(err.message || "Could not add to watchlist.");
    } finally {
      setBusyAddToWL(null);
    }
  };

  // FIXED: Updated field names
const movieFields = (
    <>
      <div className="mb-2">
        <label>Release Year</label>
        <input 
          className="form-control" 
          type="number" 
          placeholder="2023" 
          value={form.releaseYear}                    // CHANGED
          onChange={e => setForm({ ...form, releaseYear: e.target.value })} 
        />
      </div>
      <div className="mb-2">
        <label>Duration (minutes)</label>
        <input 
          className="form-control" 
          type="number" 
          min="0" 
          value={form.runtimeMin}                     // CHANGED
          onChange={e => setForm({ ...form, runtimeMin: e.target.value })} 
        />
      </div>
    </>
  );

  const tvFields = (
    <>
      <div className="mb-2">
        <label>Start Year</label>
        <input
          className="form-control"
          type="number"
          value={form.start_year}
          onChange={e => setForm({ ...form, start_year: e.target.value })}
        />
      </div>
      <div className="mb-2">
        <label>End Year</label>
        <input
          className="form-control"
          type="number"
          value={form.end_year}
          onChange={e => setForm({ ...form, end_year: e.target.value })}
        />
      </div>
    </>
  );

  return (
    <div className="row g-4">
      {/* Left: Form */}
      <div className="col-lg-5">
        <div className="card">
          <div className="card-body">
            <h5 className="card-title">
              {editingId ? "Edit Media" : "Add Media"}
            </h5>

            {msg && <div className="alert alert-info py-2">{msg}</div>}

            <form onSubmit={submit}>
              <div className="mb-2">
                <label>Title</label>
                <input
                  className="form-control"
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>

              <div className="mb-2">
                <label>Type</label>
                <select
                  className="form-select"
                  value={form.type}
                  onChange={e => setForm({ ...form, type: e.target.value })}
                >
                  <option value="movie">Movie</option>
                  <option value="tv_show">TV Show</option>
                </select>
              </div>

              {form.type === "movie" ? movieFields : tvFields}

              <div className="mb-2">
                <label>Description</label>
                <textarea
                  className="form-control"
                  rows={2}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                />
              </div>

              {/* Genres block */}
              <div className="mb-3">
                <label className="mb-1">Genres</label>

                <div className="mb-2">
                  {form.genres?.length ? (
                    <div className="d-flex flex-wrap gap-2">
                      {form.genres.map(id => {
                        const g = genres.find(x => x.id === id);
                        if (!g) return null;
                        return (
                          <span key={id} className="badge text-bg-secondary d-inline-flex align-items-center gap-1">
                            {g.name}
                            <button type="button"
                                    className="btn-close btn-close-white btn-sm"
                                    aria-label="Remove"
                                    onClick={() => removeGenreChip(id)} />
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <small className="text-muted">No genres selected</small>
                  )}
                </div>

                <div className="d-flex flex-wrap gap-3">
                  {genres.map(g => (
                    <label key={g.id} className="form-check">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        checked={form.genres.includes(g.id)}
                        onChange={() => toggleGenre(g.id)}
                      />{" "}
                      {g.name}
                    </label>
                  ))}
                  {genres.length === 0 && <span className="text-muted">No genres yet</span>}
                </div>

                <form className="d-flex gap-2 mt-2" onSubmit={addGenreInline}>
                  <input
                    className="form-control"
                    placeholder="Add new genre (e.g., Sci-Fi)"
                    value={newGenre}
                    onChange={e => setNewGenre(e.target.value)}
                  />
                  <button className="btn btn-outline-primary" disabled={savingGenre}>
                    {savingGenre ? "Adding..." : "Add"}
                  </button>
                </form>
              </div>

              <div className="d-flex gap-2">
                <button className="btn btn-primary" type="submit">
                  {editingId ? "Save" : "Create"}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={reset}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Right: Table */}
      <div className="col-lg-7">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h5 className="m-0">Media</h5>
          <input 
            className="form-control" 
            style={{ maxWidth: 280 }} 
            placeholder="Search title/type/description" 
            value={q} 
            onChange={e => setQ(e.target.value)} 
          />
        </div>
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Year</th>
                <th>Duration</th>
                <th style={{ width: 240 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(r => (
                <tr key={r.id}>
                  <td>{r.title}</td>
                  <td>{r.type}</td>
                  <td>
                    {r.type === "movie" 
                      ? (r.releaseYear || "—")           // CHANGED
                      : `${r.startYear ?? "—"}${r.endYear ? `–${r.endYear}` : ""}`
                    }
                  </td>
                  <td>
                    {r.type === "movie" 
                      ? (r.runtimeMin ?? "—") + " min"   // CHANGED
                      : "—"
                    }
                  </td>
                  <td>
                    <div className="btn-group">
                      <button
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => startEdit(r)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => remove(r.id)}
                      >
                        Delete
                      </button>
                      <button
                        className="btn btn-sm btn-outline-success"
                        disabled={!defaultWL || busyAddToWL === r.id}
                        onClick={() => addToWatchlist(r.id)}
                        title={defaultWL ? `Add to watchlist` : "No default watchlist"}
                      >
                        {busyAddToWL === r.id ? "Adding…" : "➕ Watchlist"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan="5" className="text-center text-muted">
                    No results
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}