import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { 
  Lock, 
  Mail, 
  User, 
  Shield, 
  UserCheck, 
  AlertCircle, 
  CheckCircle, 
  ArrowLeft,
  KeyRound,
  Eye,
  EyeOff
} from "lucide-react";

const C = {
  paper: "#F5F1E7",
  paperDim: "#EDE7D8",
  ink: "#20283B",
  inkSoft: "#5B5A4E",
  line: "#DAD2BC",
  navy: "#243352",
  ochre: "#C08829",
  green: "#3F6B4F",
  red: "#B23A34",
  card: "#FFFDF7",
};

const inputStyle = {
  width: "100%", padding: "10px 12px", borderRadius: 8, border: `1px solid ${C.line}`,
  background: "#fff", fontSize: 14.5, color: C.ink, boxSizing: "border-box", fontFamily: "inherit",
};

function Field({ label, required, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 12.5, color: C.inkSoft, marginBottom: 5, fontWeight: 500 }}>
        {label}{required && <span style={{ color: C.red }}> *</span>}
      </div>
      {children}
    </div>
  );
}

function Card({ children, onClick, style }) {
  return (
    <div onClick={onClick} style={{
      background: C.card, border: `1px solid ${C.line}`, borderRadius: 12,
      padding: 14, marginBottom: 14, cursor: onClick ? "pointer" : "default", ...style,
    }}>{children}</div>
  );
}

function PrimaryBtn({ children, onClick, style, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      width: "100%", padding: "12px", borderRadius: 9, border: "none",
      background: disabled ? "#B9B29A" : C.navy, color: "#fff", fontSize: 15, fontWeight: 600,
      cursor: disabled ? "default" : "pointer", ...style,
    }}>{children}</button>
  );
}

function GhostBtn({ children, onClick, style, color }) {
  return (
    <button onClick={onClick} style={{
      padding: "9px 14px", borderRadius: 9, border: `1px solid ${C.line}`,
      background: "transparent", color: color || C.ink, fontSize: 13.5, fontWeight: 600,
      cursor: "pointer", ...style,
    }}>{children}</button>
  );
}

function Chip({ children, color }) {
  return (
    <span style={{
      display: "inline-block", padding: "3px 9px", borderRadius: 20, fontSize: 11.5,
      fontWeight: 600, color: "#fff", background: color || C.inkSoft, whiteSpace: "nowrap",
    }}>{children}</span>
  );
}

export default function AuthScreens({ onOpenReset }) {
  const { login, register, sendPasswordReset, updatePassword, lockoutUntil, authError, setAuthError } = useAuth();
  const [view, setView] = useState("login"); // 'login' | 'register' | 'forgot' | 'reset'

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("admin"); // 'admin' | 'respondent'
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  // Rate limiting countdown
  const [countdown, setCountdown] = useState(0);
  useEffect(() => {
    if (!lockoutUntil) return;
    const interval = setInterval(() => {
      const rem = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
      setCountdown(rem);
      if (rem <= 0) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutUntil]);

  const isLocked = countdown > 0;

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setAuthError(null);
    await login({ email, password, rememberMe });
    setLoading(false);
  };

  const handleRegister = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setAuthError(null);
    await register({ name, email, password, confirmPassword, role });
    setLoading(false);
  };

  const handleForgot = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setAuthError(null);
    const res = await sendPasswordReset(email);
    setLoading(false);
    if (res.success) setResetSuccess(true);
  };

  const handleResetPass = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setAuthError(null);
    const res = await updatePassword(password, confirmPassword);
    setLoading(false);
    if (res.success) {
      alert("Password updated successfully. Please login.");
      setView("login");
    }
  };

  const quickFill = (r) => {
    if (r === "admin") {
      setEmail("admin@surveypulse.com");
      setPassword("Admin@1234");
    } else {
      setEmail("respondent@surveypulse.com");
      setPassword("Respondent@1234");
    }
  };

  return (
    <div style={{ padding: "20px 16px" }}>
      {/* Top Header */}
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <div style={{ fontFamily: "'Roboto Slab', serif", fontSize: 24, fontWeight: 700, color: C.ink, letterSpacing: -0.3 }}>
          Survey Register
        </div>
        <div style={{ fontSize: 13, color: C.inkSoft, marginTop: 4 }}>
          {view === "login" && "Sign in to manage survey assignments & consignments"}
          {view === "register" && "Create your account"}
          {view === "forgot" && "Reset your account password"}
          {view === "reset" && "Set new password"}
        </div>
      </div>

      {/* Error Alert Box */}
      {authError && (
        <div style={{
          background: "#FCEBEA", border: `1px solid ${C.red}`, borderRadius: 8,
          padding: "10px 12px", color: C.red, fontSize: 13, marginBottom: 14,
          display: "flex", alignItems: "center", gap: 8
        }}>
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <div>{authError} {isLocked && `(Locked for ${countdown}s)`}</div>
        </div>
      )}

      {/* 1. LOGIN VIEW */}
      {view === "login" && (
        <Card>
          <Field label="Email address" required>
            <input
              type="email"
              style={inputStyle}
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading || isLocked}
            />
          </Field>

          <Field label="Password" required>
            <div style={{ position: "relative" }}>
              <input
                type={showPass ? "text" : "password"}
                style={{ ...inputStyle, paddingRight: 40 }}
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading || isLocked}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: C.inkSoft }}
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </Field>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: C.inkSoft, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{ accentColor: C.navy }}
              />
              <span>Remember me</span>
            </label>

            <button
              type="button"
              onClick={() => { setView("forgot"); setAuthError(null); }}
              style={{ background: "none", border: "none", color: C.navy, fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}
            >
              Forgot password?
            </button>
          </div>

          <PrimaryBtn onClick={handleLogin} disabled={loading || isLocked}>
            {loading ? "Signing in…" : isLocked ? `Locked (${countdown}s)` : "Sign In"}
          </PrimaryBtn>

          {/* Quick Demo Test Buttons */}
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${C.line}`, textAlign: "center" }}>
            <div style={{ fontSize: 11.5, color: C.inkSoft, marginBottom: 8, fontWeight: 600 }}>QUICK DEMO ACCOUNTS</div>
            <div style={{ display: "flex", gap: 8 }}>
              <GhostBtn onClick={() => quickFill("admin")} style={{ flex: 1, fontSize: 12 }}>Admin Demo</GhostBtn>
              <GhostBtn onClick={() => quickFill("respondent")} style={{ flex: 1, fontSize: 12 }}>Surveyor Demo</GhostBtn>
            </div>
          </div>

          <div style={{ marginTop: 16, textAlign: "center", fontSize: 13, color: C.inkSoft }}>
            New user?{" "}
            <button
              onClick={() => { setView("register"); setAuthError(null); }}
              style={{ background: "none", border: "none", color: C.navy, fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
            >
              Create an account
            </button>
          </div>
        </Card>
      )}

      {/* 2. REGISTER VIEW */}
      {view === "register" && (
        <Card>
          <Field label="Account Role" required>
            <div style={{ display: "flex", gap: 8, marginBottom: 4 }}>
              <button
                type="button"
                onClick={() => setRole("admin")}
                style={{
                  flex: 1, padding: "8px 10px", borderRadius: 8, fontSize: 12.5, fontWeight: 600,
                  border: `1.5px solid ${role === "admin" ? C.navy : C.line}`,
                  background: role === "admin" ? C.paperDim : "transparent",
                  color: C.ink, cursor: "pointer"
                }}
              >
                Creator / Admin
              </button>
              <button
                type="button"
                onClick={() => setRole("respondent")}
                style={{
                  flex: 1, padding: "8px 10px", borderRadius: 8, fontSize: 12.5, fontWeight: 600,
                  border: `1.5px solid ${role === "respondent" ? C.navy : C.line}`,
                  background: role === "respondent" ? C.paperDim : "transparent",
                  color: C.ink, cursor: "pointer"
                }}
              >
                Surveyor / Respondent
              </button>
            </div>
          </Field>

          <Field label="Full name" required>
            <input style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rajesh Sharma" />
          </Field>

          <Field label="Email address" required>
            <input type="email" style={inputStyle} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
          </Field>

          <Field label="Password (min 8 chars, 1 number, 1 symbol)" required>
            <input type="password" style={inputStyle} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••••••" />
          </Field>

          <Field label="Confirm password" required>
            <input type="password" style={inputStyle} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="••••••••••••" />
          </Field>

          <PrimaryBtn onClick={handleRegister} disabled={loading}>
            {loading ? "Creating account…" : "Register Account"}
          </PrimaryBtn>

          <div style={{ marginTop: 16, textAlign: "center", fontSize: 13, color: C.inkSoft }}>
            Already have an account?{" "}
            <button
              onClick={() => { setView("login"); setAuthError(null); }}
              style={{ background: "none", border: "none", color: C.navy, fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
            >
              Sign In
            </button>
          </div>
        </Card>
      )}

      {/* 3. FORGOT PASSWORD VIEW */}
      {view === "forgot" && (
        <Card>
          {!resetSuccess ? (
            <>
              <Field label="Enter registered email" required>
                <input
                  type="email"
                  style={inputStyle}
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>

              <PrimaryBtn onClick={handleForgot} disabled={loading} style={{ marginBottom: 10 }}>
                {loading ? "Sending reset link…" : "Send Reset Link"}
              </PrimaryBtn>

              <GhostBtn onClick={() => setView("login")} style={{ width: "100%" }}>
                Back to Sign In
              </GhostBtn>
            </>
          ) : (
            <div style={{ textAlign: "center", padding: "10px 0" }}>
              <div style={{ color: C.green, fontWeight: 700, fontSize: 15, marginBottom: 6 }}>
                Reset Instructions Sent
              </div>
              <div style={{ fontSize: 13, color: C.inkSoft, marginBottom: 16, lineHeight: 1.5 }}>
                We have dispatched password reset instructions to <b>{email}</b>.
              </div>
              <PrimaryBtn onClick={() => setView("reset")}>Enter New Password</PrimaryBtn>
              <GhostBtn onClick={() => setView("login")} style={{ width: "100%", marginTop: 8 }}>Done</GhostBtn>
            </div>
          )}
        </Card>
      )}

      {/* 4. RESET PASSWORD VIEW */}
      {view === "reset" && (
        <Card>
          <Field label="New password (min 8 chars, 1 number, 1 symbol)" required>
            <input type="password" style={inputStyle} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>

          <Field label="Confirm new password" required>
            <input type="password" style={inputStyle} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </Field>

          <PrimaryBtn onClick={handleResetPass} disabled={loading} style={{ marginBottom: 10 }}>
            {loading ? "Updating password…" : "Set New Password"}
          </PrimaryBtn>

          <GhostBtn onClick={() => setView("login")} style={{ width: "100%" }}>
            Cancel
          </GhostBtn>
        </Card>
      )}
    </div>
  );
}
