import { Routes, Route, Navigate } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Media from "./pages/Media";
import Watchlist from "./pages/Watchlists";
import Reports from "./pages/Reports";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/media" element={<Media />} />
      <Route path="/watchlist" element={<Watchlist />} />
      <Route path="/reports" element={<Reports />} />
    </Routes>
  );
}

export default App;
