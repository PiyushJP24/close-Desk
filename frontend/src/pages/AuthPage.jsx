import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { errMsg } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { ProductPreview } from "../components/ProductPreview";

const SidePanel = () => (
  <div className="hidden items-center justify-center border-l border-[#E3E6EB] bg-[#F5F6F8] p-12 lg:flex">
    <ProductPreview />
  </div>
);

const Brand = () => (
  <div className="absolute left-6 top-6 flex items-center gap-2 sm:left-10 sm:top-8">
    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#047857] text-sm font-bold text-white">C</div>
    <span className="text-[15px] font-semibold tracking-tight">CloseDesk</span>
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
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      <div className="relative flex items-center justify-center px-6 py-24">
        <Brand />
        <form onSubmit={submit} className="rise w-full max-w-sm space-y-5" data-testid={`${mode}-form`}>
          <div>
            <h1 className="text-2xl font-semibold">{signup ? "Create your account" : "Log in to CloseDesk"}</h1>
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
          <button data-testid="auth-submit" disabled={busy} className="w-full rounded-lg bg-[#047857] py-2.5 text-sm font-medium text-white hover:bg-[#065F46] disabled:opacity-60">
            {busy ? "Please wait" : signup ? "Create account" : "Log in"}
          </button>
          <p className="text-sm text-[#5B6478]">
            {signup ? "Already have an account? " : "New to CloseDesk? "}
            <Link data-testid="auth-switch" to={signup ? "/login" : "/signup"} className="font-medium text-[#047857] hover:underline">
              {signup ? "Log in" : "Create an account"}</Link>
          </p>
          {!signup && <p className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm p-3 text-xs text-[#5B6478]" data-testid="demo-hint">
            Demo: demo@signoff.app / Demo@1234</p>}
        </form>
      </div>
      <SidePanel />
    </div>
  );
}
