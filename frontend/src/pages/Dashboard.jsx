import { useEffect, useState } from "react";
import api from "../api/api";
import { getUser } from "../auth"; // Import your auth helper

export default function Dashboard() {
  const [stats, setStats] = useState({ movies: 0, shows: 0, watchlists: 0, items: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const currentUser = getUser(); // Get the logged-in user
        if (!currentUser) return;

        // Get media from your actual database
        const media = await api.media.list();
        
        // Fix: Your database uses 'movie' and 'tv_show' (lowercase with underscore)
        const movies = media.filter(m => m.type === "movie" || m.type === "Movie").length;
        const shows = media.filter(m => m.type === "tv_show" || m.type === "TVShow").length;
        
        // Get watchlists for the current user
        const watchlists = await api.watchlists.list(currentUser.id);
        
        // For your database structure, watchlist items are already included in the watchlist response
        const totalItems = watchlists.length; // Each watchlist entry is one item in your DB structure
        
        setStats({ 
          movies, 
          shows, 
          watchlists: watchlists.length, 
          items: totalItems 
        });
      } catch (err) {
        console.error("Dashboard error:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <div className="text-center">Loading dashboard...</div>;
  }

  return (
    <div className="row g-3">
      {[
        ["Movies", stats.movies],
        ["TV Shows", stats.shows],
        ["Watchlists", stats.watchlists],
        ["Watchlist Items", stats.items],
      ].map(([label, value]) => (
        <div className="col-md-3" key={label}>
          <div className="card text-center">
            <div className="card-body">
              <h6>{label}</h6>
              <div className="display-6">{value}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
