import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { errMsg } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";

const SidePanel = () => (
  <div className="brand-gradient hidden flex-col justify-between p-12 text-white lg:flex">
    <div className="flex items-center gap-2">
      <div className="flex h-8 w-8 items-center justify-center rounded bg-[#0F5C55] font-bold">S</div>
      <span className="text-lg font-semibold">SignOff</span>
    </div>
    <div className="max-w-md">
      <p className="font-serif-doc text-3xl leading-snug">From a proposal Claude wrote to a signed-off, paid engagement.</p>
      <ul className="mt-8 space-y-3 text-sm text-white/75">
        <li>Clients review a clean document and accept by typing their name.</li>
        <li>See who viewed, who asked for changes, and who still owes you.</li>
        <li>Connect Claude once and manage proposals from the chat.</li>
      </ul>
    </div>
    <div className="text-xs text-white/50">For freelancers and small agencies</div>
  </div>
);

export default function AuthPage({ mode }) {
  const signup = mode === "signup";
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await signIn(signup ? "/auth/signup" : "/auth/login", signup ? form : { email: form.email, password: form.password });
      navigate("/");
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <SidePanel />
      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="rise w-full max-w-sm space-y-5" data-testid={`${mode}-form`}>
          <div>
            <h1 className="text-2xl font-semibold">{signup ? "Create your account" : "Log in to SignOff"}</h1>
            <p className="mt-1 text-sm text-[#5B6478]">{signup ? "Your name appears on proposals you send." : "Welcome back."}</p>
          </div>
          {signup && (
            <div className="space-y-1.5"><Label>Your name or studio</Label>
              <Input data-testid="auth-name" value={form.name} onChange={set("name")} required className="bg-white" /></div>
          )}
          <div className="space-y-1.5"><Label>Email</Label>
            <Input data-testid="auth-email" type="email" value={form.email} onChange={set("email")} required className="bg-white" /></div>
          <div className="space-y-1.5"><Label>Password</Label>
            <Input data-testid="auth-password" type="password" value={form.password} onChange={set("password")} required minLength={signup ? 8 : 1} className="bg-white" />
            {signup && <p className="text-xs text-[#5B6478]">At least 8 characters.</p>}</div>
          <button data-testid="auth-submit" disabled={busy} className="w-full rounded bg-[#0F5C55] py-2.5 text-sm font-medium text-white hover:bg-[#0c4a45] disabled:opacity-60">
            {busy ? "Please wait" : signup ? "Create account" : "Log in"}
          </button>
          <p className="text-sm text-[#5B6478]">
            {signup ? "Already have an account? " : "New to SignOff? "}
            <Link data-testid="auth-switch" to={signup ? "/login" : "/signup"} className="font-medium text-[#0F5C55] hover:underline">
              {signup ? "Log in" : "Create an account"}</Link>
          </p>
          {!signup && <p className="rounded border border-[#E4E1D8] bg-white p-3 text-xs text-[#5B6478]" data-testid="demo-hint">
            Demo: demo@signoff.app / Demo@1234</p>}
        </form>
      </div>
    </div>
  );
}
