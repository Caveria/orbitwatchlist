// Login.jsx - This should already be correct for email/password
import { useState } from "react"; 
import api from "../api/api";
import { setUser } from "../auth";
import {useNavigate} from "react-router-dom";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const nav = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg("");
    try {
      const user = await api.login({ email, password });
      setUser(user);
      setMsg(`Welcome, ${user.name}!`);
      nav("/dashboard");
    } catch (err){
      setMsg(err.message || "Login failed.");
    }
  };

  return (
    <div style={{ maxWidth: 420, margin: "32px auto" }}>
      <h1> Login </h1>
      {msg && <div className="alert alert-info">{msg}</div>}
      <form onSubmit={onSubmit}>
        <div className="mb-3">
          <label>Email</label>
          <input className="form-control" value={email}
                 onChange={(e)=>setEmail(e.target.value)} />
        </div>
        <div className="mb-3">
          <label>Password</label>
          <input className="form-control" type="password" value={password} 
                 onChange={(e)=>setPassword(e.target.value)} />
        </div>
        <button className="btn btn-primary w-100">Login</button>
      </form>
    </div>
  );
}