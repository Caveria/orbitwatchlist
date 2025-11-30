// src/pages/Reports.jsx
import { useEffect, useMemo, useState } from "react";
import api from "../api/api";
import { getUser } from "../auth";

const Card = ({ title, value, muted }) => (
  <div className="card text-center">
    <div className="card-body">
      <h6 className={muted ? "text-muted" : ""}>{title}</h6>
      <div className={`display-6 ${muted ? "text-muted" : ""}`}>{value}</div>
    </div>
  </div>
);

function Bar({ label, value, max }) {
  const width = max ? Math.round((value / max) * 100) : 0;
  return (
    <div className="mb-2">
      <div className="d-flex justify-content-between">
        <strong>{label}</strong>
        <span>{value}</span>
      </div>
      <div className="progress">
        <div className="progress-bar" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function downloadCSV(filename, rows) {
  const escape = (s) =>
    `"${String(s ?? "").replaceAll(`"`, `""`)}"`;
  const headers = Object.keys(rows[0] || {});
  const csv =
    [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const user = getUser();
  const [media, setMedia] = useState([]);
  const [genres, setGenres] = useState([]);
  const [watchlists, setWatchlists] = useState([]);
  const [items, setItems] = useState([]);

  const [q, setQ] = useState("");

  // load everything
  useEffect(() => {
    (async () => {
      const [m, g, wls] = await Promise.all([
        api.media.list(),
        api.genres.list(),
        api.watchlists.list(user.id),
      ]);
      setMedia(m);
      setGenres(g);
      setWatchlists(wls);
      const allItems = (await Promise.all(wls.map((w) => api.watchlistItems.list(w.id)))).flat();
      setItems(allItems);
    })();
  }, [user.id]);

  // enrich items with media + watchlist names
  const itemsEnriched = useMemo(() => {
    const wlMap = Object.fromEntries(watchlists.map((w) => [w.id, w.name]));
    return items.map((it) => {
      const m = media.find((x) => x.id === it.mediaId);
      return {
        id: it.id,
        title: m?.title || "(missing)",
        type: m?.type || "",
        priority: it.priority ?? "",
        notes: it.notes ?? "",
        addedAt: it.addedAt,
        addedDate: new Date(it.addedAt),
        watchlist: wlMap[it.watchlistId] || "",
      };
    });
  }, [items, media, watchlists]);

  // global filter (acts like “queries from Person 1”)
  const filteredItems = useMemo(() => {
    const term = q.toLowerCase();
    return itemsEnriched.filter((r) =>
      [r.title, r.type, r.notes, r.watchlist].some((x) =>
        String(x || "").toLowerCase().includes(term)
      )
    );
  }, [itemsEnriched, q]);

  // aggregates
  const totals = useMemo(() => {
    const movies = media.filter((m) => m.type === "Movie").length;
    const shows = media.filter((m) => m.type === "TVShow").length;
    const totalRuntime = media
      .filter((m) => m.type === "Movie")
      .reduce((sum, m) => sum + (Number(m.runtimeMin) || 0), 0);
    return { movies, shows, watchlists: watchlists.length, items: items.length, totalRuntime };
  }, [media, watchlists, items]);

  // items per watchlist
  const perWatchlist = useMemo(() => {
    const map = {};
    watchlists.forEach((w) => (map[w.name] = 0));
    items.forEach((it) => {
      const w = watchlists.find((w) => w.id === it.watchlistId);
      if (w) map[w.name] = (map[w.name] || 0) + 1;
    });
    return map;
  }, [items, watchlists]);

  // genre distribution (mock uses localStorage join table)
  const byGenre = useMemo(() => {
    const mg = JSON.parse(localStorage.getItem("media_genre") || "[]");
    const counts = Object.fromEntries(genres.map((g) => [g.name, 0]));
    mg.forEach((link) => {
      const m = media.find((x) => x.id === link.mediaId);
      const g = genres.find((y) => y.id === link.genreId);
      if (m && g) counts[g.name] = (counts[g.name] || 0) + 1;
    });
    return counts;
  }, [media, genres]);

  const maxGenre = Math.max(1, ...Object.values(byGenre));
  const maxWl = Math.max(1, ...Object.values(perWatchlist));

  const exportSnapshot = () => {
    const rows = filteredItems.map((r) => ({
      Title: r.title,
      Type: r.type,
      Priority: r.priority,
      Notes: r.notes,
      Watchlist: r.watchlist,
      Added: r.addedDate.toISOString(),
    }));
    downloadCSV("watchlist_snapshot.csv", rows);
  };

  return (
    <div>
      {/* Header + filter */}
      <div className="d-flex justify-content-between align-items-end mb-3">
        <div>
          <h2 className="m-0">Reports</h2>
          <small className="text-muted">Aggregates, distribution, and exportable snapshot</small>
        </div>
        <div className="d-flex gap-2">
          <input
            className="form-control"
            style={{ maxWidth: 320 }}
            placeholder="Filter by title, type, notes, or watchlist"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button className="btn btn-outline-secondary" onClick={exportSnapshot}>
            Download CSV
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="row g-3">
        <div className="col-md-3"><Card title="Movies" value={totals.movies} /></div>
        <div className="col-md-3"><Card title="TV Shows" value={totals.shows} /></div>
        <div className="col-md-3"><Card title="Watchlists" value={totals.watchlists} /></div>
        <div className="col-md-3"><Card title="Total Runtime (min)" value={totals.totalRuntime} /></div>
      </div>

      {/* Distributions */}
      <div className="row g-3 mt-1">
        <div className="col-md-6">
          <div className="card">
            <div className="card-body">
              <h5 className="card-title">By Genre</h5>
              {Object.keys(byGenre).length === 0 && (
                <div className="text-muted">No data</div>
              )}
              {Object.entries(byGenre).map(([g, n]) => (
                <Bar key={g} label={g} value={n} max={maxGenre} />
              ))}
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="card">
            <div className="card-body">
              <h5 className="card-title">Items per Watchlist</h5>
              {Object.keys(perWatchlist).length === 0 && (
                <div className="text-muted">No watchlists</div>
              )}
              {Object.entries(perWatchlist).map(([name, n]) => (
                <Bar key={name} label={name} value={n} max={maxWl} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Snapshot table */}
      <div className="card mt-3">
        <div className="card-body">
          <h5 className="card-title">Snapshot (Filtered Items)</h5>
          <small className="text-muted">
            Use the filter above, then export with <strong>Download CSV</strong>.
          </small>
          <div className="table-responsive mt-3">
            <table className="table table-hover table-striped align-middle">

              <thead>
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Priority</th>
                  <th>Notes</th>
                  <th>Watchlist</th>
                  <th>Added</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((r) => (
                  <tr key={r.id}>
                    <td>{r.title}</td>
                    <td>{r.type}</td>
                    <td>{r.priority || "-"}</td>
                    <td>{r.notes || <span className="text-muted">—</span>}</td>
                    <td>{r.watchlist}</td>
                    <td>{r.addedDate.toLocaleDateString()}</td>
                  </tr>
                ))}
                {filteredItems.length === 0 && (
                  <tr>
                    <td colSpan="6" className="text-center text-muted">No results</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Footnote */}
      <div className="text-muted small mt-2">
        Note: In mock mode, genre counts are computed from <code>localStorage.media_genre</code>.
        A real SQL backend would provide these aggregates directly.
      </div>
    </div>
  );
}
