import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/api";
import { setUser } from "../auth";

export default function SignUp() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const nav = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg("");
    if (!name || !email || !password || !confirm) return setMsg("Please fill out all fields.");
    if (password !== confirm) return setMsg("Passwords do not match.");
    try {
      const profile = await api.register({ name, email, password });
      setUser(profile);
      nav("/dashboard");
    } catch (err) {
      setMsg(err.message || "Sign up failed.");
    }
  };

  return (
    <div style={{ maxWidth: 480, margin: "32px auto" }}>
      <h1>Create Account</h1>
      {msg && <div className="alert alert-info">{msg}</div>}
      <form onSubmit={onSubmit}>
        <div className="mb-3"><label>Name</label>
          <input className="form-control" value={name} onChange={e=>setName(e.target.value)} required />
        </div>
        <div className="mb-3"><label>Email</label>
          <input className="form-control" type="email" value={email} onChange={e=>setEmail(e.target.value)} required />
        </div>
        <div className="mb-3"><label>Password</label>
          <input className="form-control" type="password" value={password} onChange={e=>setPassword(e.target.value)} required />
        </div>
        <div className="mb-3"><label>Confirm Password</label>
          <input className="form-control" type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} required />
        </div>
        <button className="btn btn-primary w-100">Sign Up</button>
      </form>
      <div className="text-center mt-3">
        <small>Already have an account? <Link to="/">Log in</Link></small>
      </div>
    </div>
  );
}
