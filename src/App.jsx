import React, { useState, useEffect, useMemo } from "react";
import {
  Home, FileText, Users, Building2, Search, MessageSquarePlus,
  Plus, X, ChevronRight, ChevronLeft, Phone, MapPin, IndianRupee,
  Check, Clock, AlertCircle, TrendingUp, Calendar, Edit2, Trash2,
  MessageCircle, LogOut, User as UserIcon, Shield, Globe
} from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import AuthScreens from "./components/auth/AuthScreens";
import TargoLanding from "./components/landing/TargoLanding";
import { 
  fetchAllUserData, 
  saveCompany, 
  saveConsignment, 
  saveSurveyor, 
  saveAssignment, 
  deleteAssignment, 
  savePayment, 
  saveFeedback 
} from "./services/dataService";

const uid = () => Math.random().toString(36).slice(2, 10);
const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => {
  if (!d) return "—";
  const dt = new Date(d);
  if (isNaN(dt)) return d;
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const inr = (n) => "₹" + (Number(n) || 0).toLocaleString("en-IN");

const STATUSES = ["New", "Surveyor Assigned", "Visit Scheduled", "In Progress", "JIR Received", "Completed", "Payment Pending", "Closed"];
const STATUS_COLOR = {
  "New": "#7A6A45", "Surveyor Assigned": "#5B6FA8", "Visit Scheduled": "#5B6FA8",
  "In Progress": "#C08829", "JIR Received": "#C08829", "Completed": "#3F6B4F",
  "Payment Pending": "#B23A34", "Closed": "#5A5646",
};
const PAY_MODES = ["Cash", "UPI", "Bank Transfer", "Cheque", "Other"];
const ASG_STATUSES = ["Assigned", "In Progress", "Completed", "Cancelled"];
const ASG_STATUS_COLOR = { "Assigned": "#5B6FA8", "In Progress": "#C08829", "Completed": "#3F6B4F", "Cancelled": "#9A3B33" };
const asgName = (data, a) => {
  const sv = (data.surveyors || []).find((s) => s.id === a.surveyorId);
  return sv?.name || a.adHocName || "Unnamed surveyor";
};

/* ---------- design tokens (inline style objects) ---------- */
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

const pageWrap = {
  maxWidth: 480, margin: "0 auto", minHeight: "100vh",
  background: C.paper, color: C.ink, fontFamily: "'Inter', system-ui, sans-serif",
  paddingBottom: 84, position: "relative",
};

/* ---------- generic small components ---------- */
function TopBar({ title, onBack, right, onViewLanding }) {
  const { user, profile, logout } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);

  return (
    <div style={{
      position: "sticky", top: 0, zIndex: 10, background: C.paper,
      borderBottom: `1px solid ${C.line}`, padding: "14px 16px", minHeight: 57,
      display: "flex", alignItems: "center", gap: 10, boxSizing: "border-box"
    }}>
      {onBack && (
        <button onClick={onBack} style={iconBtnStyle}><ChevronLeft size={20} /></button>
      )}
      <div style={{ fontFamily: "'Roboto Slab', serif", fontSize: 19, fontWeight: 600, flex: 1, letterSpacing: -0.2 }}>
        {title}
      </div>

      {user && (
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {onViewLanding && (
            <button
              onClick={onViewLanding}
              style={{
                ...iconBtnStyle,
                background: C.paperDim,
                border: `1px solid ${C.line}`,
                borderRadius: 16,
                padding: "4px 8px",
                fontSize: 11.5,
                fontWeight: 600,
                color: C.ink,
                gap: 4
              }}
              title="View Landing Page"
            >
              <Globe size={13} color={C.navy} />
              <span>Landing</span>
            </button>
          )}

          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            style={{
              background: C.paperDim, border: `1px solid ${C.line}`, borderRadius: 16,
              padding: "4px 8px", fontSize: 11.5, fontWeight: 600, color: C.ink,
              display: "flex", alignItems: "center", gap: 4, cursor: "pointer"
            }}
            title={user.email}
          >
            <UserIcon size={13} />
            <span>{profile?.name || user.email?.split("@")[0]}</span>
          </button>

          <button
            onClick={logout}
            style={{ ...iconBtnStyle, padding: 4 }}
            title="Log out"
          >
            <LogOut size={17} color={C.red} />
          </button>
        </div>
      )}

      {right}
    </div>
  );
}

const iconBtnStyle = {
  background: "none", border: "none", padding: 6, cursor: "pointer",
  color: C.ink, display: "flex", alignItems: "center", justifyContent: "center",
};

function FAB({ onClick }) {
  return (
    <button onClick={onClick} style={{
      position: "fixed", right: "50%", transform: "translateX(190px)", bottom: 92,
      width: 52, height: 52, borderRadius: 26, background: C.navy, color: "#fff",
      border: "none", boxShadow: "0 4px 14px rgba(36,51,82,0.35)", cursor: "pointer",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 20,
    }}>
      <Plus size={24} />
    </button>
  );
}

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
const inputStyle = {
  width: "100%", padding: "10px 12px", borderRadius: 8, border: `1px solid ${C.line}`,
  background: "#fff", fontSize: 14.5, color: C.ink, boxSizing: "border-box", fontFamily: "inherit",
};
const textareaStyle = { ...inputStyle, minHeight: 68, resize: "vertical" };

function Chip({ children, color }) {
  return (
    <span style={{
      display: "inline-block", padding: "3px 9px", borderRadius: 20, fontSize: 11.5,
      fontWeight: 600, color: "#fff", background: color || C.inkSoft, whiteSpace: "nowrap",
    }}>{children}</span>
  );
}

function Card({ children, onClick, style }) {
  return (
    <div onClick={onClick} style={{
      background: C.card, border: `1px solid ${C.line}`, borderRadius: 12,
      padding: 14, marginBottom: 10, cursor: onClick ? "pointer" : "default", ...style,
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

function Sheet({ title, onClose, children }) {
  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 50, display: "flex", alignItems: "flex-end",
      justifyContent: "center",
    }}>
      <div onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(32,40,59,0.45)" }} />
      <div style={{
        position: "relative", width: "100%", maxWidth: 480, maxHeight: "88vh",
        background: C.paper, borderRadius: "16px 16px 0 0", overflowY: "auto",
        boxShadow: "0 -6px 24px rgba(0,0,0,0.2)",
      }}>
        <div style={{
          position: "sticky", top: 0, background: C.paper, padding: "16px 16px 12px",
          borderBottom: `1px solid ${C.line}`, display: "flex", alignItems: "center",
          justifyContent: "space-between", zIndex: 5,
        }}>
          <div style={{ fontFamily: "'Roboto Slab', serif", fontSize: 17, fontWeight: 600 }}>{title}</div>
          <button onClick={onClose} style={iconBtnStyle}><X size={20} /></button>
        </div>
        <div style={{ padding: 16 }}>{children}</div>
      </div>
    </div>
  );
}

function EmptyState({ icon, text, sub }) {
  const Icon = icon;
  return (
    <div style={{ textAlign: "center", padding: "48px 20px", color: C.inkSoft }}>
      <Icon size={30} style={{ opacity: 0.5, marginBottom: 10 }} />
      <div style={{ fontSize: 14.5, fontWeight: 600, color: C.ink }}>{text}</div>
      {sub && <div style={{ fontSize: 12.5, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

/* ================= MAIN APP COMPONENT ================= */
function MainApp() {
  const { user, role, loading: authLoading } = useAuth();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("dashboard");
  const [detail, setDetail] = useState(null); // {type:'consignment'|'surveyor'|'headSurveyor', id}
  const [modal, setModal] = useState(null); // which add/edit sheet is open
  const [dbLoading, setDbLoading] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [viewLanding, setViewLanding] = useState(false);

  // Reload user's isolated data from backend REST API
  const reloadData = async () => {
    if (!user) return;
    setDbLoading(true);
    const res = await fetchAllUserData();
    setData(res);
    setDbLoading(false);
  };

  useEffect(() => {
    if (user) {
      reloadData();
      setShowAuthModal(false);
    }
  }, [user]);

  // Context passed to screens and modal sheets
  const ctx = { 
    data: data || { headSurveyors: [], consignments: [], surveyors: [], assignments: [], hsPayments: [], feedback: [] }, 
    reloadData, 
    setDetail, 
    setModal, 
    setTab, 
    user, 
    role,
    onViewLanding: () => setViewLanding(true)
  };

  if (authLoading) {
    return (
      <div style={{ ...pageWrap, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
        <div style={{ color: C.inkSoft, fontSize: 14 }}>Authenticating…</div>
      </div>
    );
  }

  if (!user || viewLanding) {
    return (
      <>
        <TargoLanding 
          user={user} 
          onOpenAuth={() => setShowAuthModal(true)} 
          onGoDashboard={() => setViewLanding(false)} 
        />
        {showAuthModal && (
          <div 
            onClick={() => setShowAuthModal(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 100,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(17, 24, 39, 0.65)",
              backdropFilter: "blur(6px)",
              padding: 16,
              boxSizing: "border-box"
            }}
          >
            <div 
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "relative",
                width: "100%",
                maxWidth: 440,
                maxHeight: "90vh",
                overflowY: "auto",
                background: C.paper,
                borderRadius: 16,
                boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
                border: `1px solid ${C.line}`
              }}
            >
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "16px 20px 0"
              }}>
                <div style={{ fontFamily: "'Roboto Slab', serif", fontSize: 16, fontWeight: 700, color: C.ink }}>
                  SurveyPulse Portal
                </div>
                <button
                  onClick={() => setShowAuthModal(false)}
                  style={{ ...iconBtnStyle, padding: 4 }}
                  aria-label="Close dialog"
                >
                  <X size={20} />
                </button>
              </div>
              <AuthScreens />
            </div>
          </div>
        )}
      </>
    );
  }

  if (!data && dbLoading) {
    return (
      <div style={{ ...pageWrap, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
        <div style={{ color: C.inkSoft, fontSize: 14 }}>Loading data…</div>
      </div>
    );
  }

  return (
    <div style={pageWrap}>
      {detail ? (
        <DetailScreen ctx={ctx} detail={detail} onClose={() => setDetail(null)} />
      ) : (
        <>
          {tab === "dashboard" && <Dashboard ctx={ctx} />}
          {tab === "consignments" && <ConsignmentsList ctx={ctx} />}
          {tab === "surveyors" && <SurveyorsList ctx={ctx} />}
          {tab === "headSurveyors" && <HeadSurveyorsList ctx={ctx} />}
          {tab === "more" && <MoreScreen ctx={ctx} />}
          <BottomNav tab={tab} setTab={setTab} />
        </>
      )}

      {modal === "newHeadSurveyor" && <HeadSurveyorForm ctx={ctx} onClose={() => setModal(null)} />}
      {modal?.type === "editHeadSurveyor" && <HeadSurveyorForm ctx={ctx} editId={modal.id} onClose={() => setModal(null)} />}
      {modal === "newConsignment" && <ConsignmentForm ctx={ctx} onClose={() => setModal(null)} />}
      {modal?.type === "editConsignment" && <ConsignmentForm ctx={ctx} editId={modal.id} onClose={() => setModal(null)} />}
      {modal === "newSurveyor" && <SurveyorForm ctx={ctx} onClose={() => setModal(null)} />}
      {modal?.type === "editSurveyor" && <SurveyorForm ctx={ctx} editId={modal.id} onClose={() => setModal(null)} />}
      {modal?.type === "assignSurveyor" && <AssignSurveyorSheet ctx={ctx} consignmentId={modal.consignmentId} onClose={() => setModal(null)} />}
      {modal?.type === "addSurveyorDetails" && <AddSurveyorDetailsSheet ctx={ctx} consignmentId={modal.consignmentId} onClose={() => setModal(null)} />}
      {modal?.type === "editAssignment" && <EditAssignmentSheet ctx={ctx} assignmentId={modal.assignmentId} onClose={() => setModal(null)} />}
      {modal?.type === "hsPayment" && <HsPaymentSheet ctx={ctx} consignmentId={modal.consignmentId} onClose={() => setModal(null)} />}
      {modal?.type === "surveyorPayment" && <SurveyorPaymentSheet ctx={ctx} assignmentId={modal.assignmentId} onClose={() => setModal(null)} />}
      {modal?.type === "addVisit" && <AddVisitSheet ctx={ctx} assignmentId={modal.assignmentId} onClose={() => setModal(null)} />}
      {modal === "feedback" && <FeedbackSheet ctx={ctx} onClose={() => setModal(null)} />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}

/* ---------- bottom nav ---------- */
function BottomNav({ tab, setTab }) {
  const items = [
    { key: "dashboard", label: "Home", icon: Home },
    { key: "consignments", label: "Jobs", icon: FileText },
    { key: "surveyors", label: "Surveyors", icon: Users },
    { key: "headSurveyors", label: "Companies", icon: Building2 },
    { key: "more", label: "More", icon: Search },
  ];
  return (
    <div style={{
      position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
      width: "100%", maxWidth: 480, background: C.card, borderTop: `1px solid ${C.line}`,
      display: "flex", zIndex: 20, boxSizing: "border-box"
    }}>
      {items.map((it) => {
        const Icon = it.icon;
        const active = tab === it.key;
        return (
          <button key={it.key} onClick={() => setTab(it.key)} style={{
            flex: 1, background: "none", border: "none", padding: "9px 0 8px",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
            color: active ? C.navy : C.inkSoft, cursor: "pointer",
          }}>
            <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
            <span style={{ fontSize: 10.5, fontWeight: active ? 700 : 500 }}>{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ================= helpers on data ================= */
function assignmentsFor(data, consignmentId) {
  return (data.assignments || []).filter((a) => a.consignmentId === consignmentId);
}
function hsPaymentsFor(data, consignmentId) {
  return (data.hsPayments || []).filter((p) => p.consignmentId === consignmentId);
}
function consignmentTotals(data, c) {
  const totalCharge = (Number(c.agreedCharge) || 0) + (c.additionalCharges || []).reduce((s, a) => s + (Number(a.amount) || 0), 0);
  const received = hsPaymentsFor(data, c.id).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const asgs = assignmentsFor(data, c.id);
  const surveyorExpense = asgs.reduce((s, a) => s + (Number(a.payable) || 0), 0);
  const surveyorPaid = asgs.reduce((s, a) => s + (Number(a.paid) || 0) + (Number(a.advance) || 0), 0);
  return {
    totalCharge, received, pendingReceivable: totalCharge - received,
    surveyorExpense, surveyorPaid, surveyorPending: surveyorExpense - surveyorPaid,
    profit: totalCharge - surveyorExpense,
  };
}
function surveyorTotals(data, surveyorId) {
  const asgs = (data.assignments || []).filter((a) => a.surveyorId === surveyorId);
  const totalPayable = asgs.reduce((s, a) => s + (Number(a.payable) || 0), 0);
  const totalPaid = asgs.reduce((s, a) => s + (Number(a.paid) || 0) + (Number(a.advance) || 0), 0);
  return { assignments: asgs.length, totalPayable, totalPaid, pending: totalPayable - totalPaid };
}
function hsTotals(data, hsId) {
  const cons = (data.consignments || []).filter((c) => c.headSurveyorId === hsId);
  let totalAmount = 0, received = 0, surveyorExpense = 0;
  cons.forEach((c) => {
    const t = consignmentTotals(data, c);
    totalAmount += t.totalCharge; received += t.received; surveyorExpense += t.surveyorExpense;
  });
  return { count: cons.length, totalAmount, received, pending: totalAmount - received, surveyorExpense, profit: totalAmount - surveyorExpense };
}

/* ================= DASHBOARD ================= */
function Dashboard({ ctx }) {
  const { data, setModal } = ctx;
  const today = todayStr();
  const todaysConsignments = (data.consignments || []).filter((c) => (c.receivedDate || "").slice(0, 10) === today);
  const todaysVisits = (data.assignments || []).flatMap((a) => (a.visits || []).filter((v) => (v.date || "").slice(0, 10) === today).map((v) => ({ ...v, assignment: a })));
  const todaysIncome = (data.hsPayments || []).filter((p) => (p.date || "").slice(0, 10) === today).reduce((s, p) => s + (Number(p.amount) || 0), 0);

  let totalAmount = 0, received = 0, surveyorExpense = 0, surveyorPaid = 0, activeCount = 0;
  (data.consignments || []).forEach((c) => {
    const t = consignmentTotals(data, c);
    totalAmount += t.totalCharge; received += t.received; surveyorExpense += t.surveyorExpense; surveyorPaid += t.surveyorPaid;
    if (c.status !== "Closed") activeCount++;
  });
  const totalProfit = totalAmount - surveyorExpense;

  const hsRanked = (data.headSurveyors || []).map((hs) => ({ hs, t: hsTotals(data, hs.id) })).sort((a, b) => b.t.totalAmount - a.t.totalAmount);

  return (
    <>
      <TopBar 
        title="Survey Register" 
        onViewLanding={ctx.onViewLanding}
        right={
          <button onClick={() => setModal("newConsignment")} style={iconBtnStyle}><Plus size={22} /></button>
        } 
      />
      <div style={{ padding: 16 }}>
        <div style={{ fontSize: 12.5, color: C.inkSoft, marginBottom: 10, fontWeight: 600 }}>TODAY · {fmtDate(today)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 18 }}>
          <StatBox label="New consignments" value={todaysConsignments.length} icon={FileText} />
          <StatBox label="Visits today" value={todaysVisits.length} icon={Calendar} />
          <StatBox label="Received today" value={inr(todaysIncome)} icon={IndianRupee} color={C.green} />
          <StatBox label="Active jobs" value={activeCount} icon={Clock} color={C.ochre} />
        </div>

        <div style={{ fontSize: 12.5, color: C.inkSoft, marginBottom: 10, fontWeight: 600 }}>OVERALL</div>
        <Card style={{ marginBottom: 18 }}>
          <Row label="Total amount (agreed)" value={inr(totalAmount)} />
          <Row label="Received from companies" value={inr(received)} valueColor={C.green} />
          <Row label="Pending receivable" value={inr(totalAmount - received)} valueColor={C.red} />
          <div style={{ height: 1, background: C.line, margin: "8px 0" }} />
          <Row label="Surveyor expenses" value={inr(surveyorExpense)} />
          <Row label="Paid to surveyors" value={inr(surveyorPaid)} />
          <Row label="Pending to surveyors" value={inr(surveyorExpense - surveyorPaid)} valueColor={C.red} />
          <div style={{ height: 1, background: C.line, margin: "8px 0" }} />
          <Row label="Profit / remaining" value={inr(totalProfit)} valueColor={C.green} bold />
        </Card>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <div style={{ fontSize: 12.5, color: C.inkSoft, fontWeight: 600 }}>COMPANY-WISE</div>
        </div>
        {hsRanked.length === 0 ? (
          <div style={{ fontSize: 13, color: C.inkSoft, marginBottom: 20 }}>No head surveyor companies added yet.</div>
        ) : hsRanked.slice(0, 6).map(({ hs, t }) => (
          <Card key={hs.id} onClick={() => ctx.setDetail({ type: "headSurveyor", id: hs.id })}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>{hs.name}</div>
              <ChevronRight size={16} color={C.inkSoft} />
            </div>
            <div style={{ display: "flex", gap: 14, marginTop: 6, fontSize: 12, color: C.inkSoft }}>
              <span>{t.count} jobs</span>
              <span style={{ color: C.green }}>Profit {inr(t.profit)}</span>
              <span style={{ color: C.red }}>Pending {inr(t.pending)}</span>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

function StatBox({ label, value, icon, color }) {
  const Icon = icon;
  return (
    <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 12 }}>
      <Icon size={16} color={color || C.navy} />
      <div style={{ fontSize: 19, fontWeight: 700, marginTop: 6, fontFamily: "'Roboto Slab', serif" }}>{value}</div>
      <div style={{ fontSize: 11.5, color: C.inkSoft, marginTop: 1 }}>{label}</div>
    </div>
  );
}
function Row({ label, value, valueColor, bold }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", fontSize: 13.5 }}>
      <span style={{ color: C.inkSoft }}>{label}</span>
      <span style={{ fontWeight: bold ? 700 : 600, color: valueColor || C.ink }}>{value}</span>
    </div>
  );
}

/* ================= CONSIGNMENTS LIST ================= */
function ConsignmentsList({ ctx }) {
  const { data, setModal, setDetail } = ctx;
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filtered = (data.consignments || []).filter((c) => {
    if (statusFilter && c.status !== statusFilter) return false;
    if (!q) return true;
    const hs = (data.headSurveyors || []).find((h) => h.id === c.headSurveyorId);
    const hay = [c.refId, c.location, c.state, c.product, c.insuredName, c.contactNumber, hs?.name].join(" ").toLowerCase();
    return hay.includes(q.toLowerCase());
  }).sort((a, b) => (b.receivedDate || "").localeCompare(a.receivedDate || ""));

  return (
    <>
      <TopBar title="Consignments" right={<button onClick={() => setModal("newConsignment")} style={iconBtnStyle}><Plus size={22} /></button>} />
      <div style={{ padding: "14px 16px 0" }}>
        <input placeholder="Search location, ref no, insured, company…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...inputStyle, marginBottom: 10 }} />
        <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 10 }}>
          <FilterChip active={!statusFilter} onClick={() => setStatusFilter("")}>All</FilterChip>
          {STATUSES.map((s) => (
            <FilterChip key={s} active={statusFilter === s} onClick={() => setStatusFilter(s)}>{s}</FilterChip>
          ))}
        </div>
      </div>
      <div style={{ padding: "0 16px" }}>
        {filtered.length === 0 ? (
          <EmptyState icon={FileText} text="No consignments yet" sub="Tap + to add a new assignment" />
        ) : filtered.map((c) => <ConsignmentCard key={c.id} c={c} ctx={ctx} />)}
      </div>
    </>
  );
}

function FilterChip({ active, onClick, children }) {
  return (
    <button onClick={onClick} style={{
      whiteSpace: "nowrap", padding: "6px 12px", borderRadius: 20, fontSize: 12.5, fontWeight: 600,
      border: `1px solid ${active ? C.navy : C.line}`, background: active ? C.navy : "transparent",
      color: active ? "#fff" : C.inkSoft, cursor: "pointer",
    }}>{children}</button>
  );
}

function ConsignmentCard({ c, ctx }) {
  const { data } = ctx;
  const hs = (data.headSurveyors || []).find((h) => h.id === c.headSurveyorId);
  const t = consignmentTotals(data, c);
  return (
    <Card onClick={() => ctx.setDetail({ type: "consignment", id: c.id })}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14.5 }}>{c.refId || "No ref no."}</div>
          <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 2 }}>{hs?.name || "No company"}</div>
        </div>
        <Chip color={STATUS_COLOR[c.status] || C.inkSoft}>{c.status || "New"}</Chip>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 8, fontSize: 12.5, color: C.inkSoft }}>
        <MapPin size={12} /> {c.location || "—"}{c.state ? `, ${c.state}` : ""}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 12.5 }}>
        <span>Charge: <b>{inr(t.totalCharge)}</b></span>
        <span style={{ color: t.profit >= 0 ? C.green : C.red }}>Profit: <b>{inr(t.profit)}</b></span>
      </div>
    </Card>
  );
}

/* ================= CONSIGNMENT FORM ================= */
function ConsignmentForm({ ctx, editId, onClose }) {
  const { data, reloadData, user } = ctx;
  const existing = editId ? data.consignments.find((c) => c.id === editId) : null;
  const [f, setF] = useState(existing || {
    refId: "", receivedDate: todayStr(), headSurveyorId: "", product: "", location: "",
    state: "", insuredName: "", contactPerson: "", contactNumber: "", agreedCharge: "",
    status: "New", remarks: "", custom: "",
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    await saveConsignment({ ...f, id: editId }, user.id);
    await reloadData();
    onClose();
  };

  return (
    <Sheet title={existing ? "Edit consignment" : "New consignment"} onClose={onClose}>
      <Field label="Head surveyor company"><select style={inputStyle} value={f.headSurveyorId} onChange={set("headSurveyorId")}>
        <option value="">Select company (optional)</option>
        {(data.headSurveyors || []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
      </select></Field>
      <Field label="Reference / consignment ID"><input style={inputStyle} value={f.refId} onChange={set("refId")} placeholder="e.g. C001" /></Field>
      <Field label="Received date"><input type="date" style={inputStyle} value={f.receivedDate} onChange={set("receivedDate")} /></Field>
      <Field label="Product"><input style={inputStyle} value={f.product} onChange={set("product")} placeholder="e.g. Fire, Marine, Motor" /></Field>
      <Field label="Location"><input style={inputStyle} value={f.location} onChange={set("location")} placeholder="e.g. Indore" /></Field>
      <Field label="State"><input style={inputStyle} value={f.state} onChange={set("state")} placeholder="e.g. Madhya Pradesh" /></Field>
      <Field label="Insured name"><input style={inputStyle} value={f.insuredName} onChange={set("insuredName")} /></Field>
      <Field label="Contact person"><input style={inputStyle} value={f.contactPerson} onChange={set("contactPerson")} /></Field>
      <Field label="Contact number"><input style={inputStyle} value={f.contactNumber} onChange={set("contactNumber")} /></Field>
      <Field label="Agreed survey charge (₹)"><input type="number" style={inputStyle} value={f.agreedCharge} onChange={set("agreedCharge")} /></Field>
      <Field label="Status"><select style={inputStyle} value={f.status} onChange={set("status")}>
        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select></Field>
      <Field label="Remarks / notes"><textarea style={textareaStyle} value={f.remarks} onChange={set("remarks")} /></Field>
      <Field label="Other / custom information"><textarea style={textareaStyle} value={f.custom} onChange={set("custom")} placeholder="Anything else worth noting" /></Field>
      <PrimaryBtn onClick={save} disabled={false}>{existing ? "Save changes" : "Create consignment"}</PrimaryBtn>
    </Sheet>
  );
}

/* ================= SURVEYORS LIST ================= */
function SurveyorsList({ ctx }) {
  const { data, setModal } = ctx;
  const [q, setQ] = useState("");
  const filtered = (data.surveyors || []).filter((s) => {
    if (!q) return true;
    return [s.name, s.city, s.state, s.mobile].join(" ").toLowerCase().includes(q.toLowerCase());
  });
  return (
    <>
      <TopBar title="Surveyors" right={<button onClick={() => setModal("newSurveyor")} style={iconBtnStyle}><Plus size={22} /></button>} />
      <div style={{ padding: "14px 16px 0" }}>
        <input placeholder="Search by name, city, mobile…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...inputStyle, marginBottom: 12 }} />
      </div>
      <div style={{ padding: "0 16px" }}>
        {filtered.length === 0 ? (
          <EmptyState icon={Users} text="No surveyors yet" sub="Tap + to add a local surveyor" />
        ) : filtered.map((s) => <SurveyorCard key={s.id} s={s} ctx={ctx} />)}
      </div>
    </>
  );
}

function SurveyorCard({ s, ctx }) {
  const t = surveyorTotals(ctx.data, s.id);
  return (
    <Card onClick={() => ctx.setDetail({ type: "surveyor", id: s.id })}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14.5 }}>{s.name}</div>
          <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 2, display: "flex", alignItems: "center", gap: 5 }}>
            <MapPin size={12} /> {s.city || "—"}{s.state ? `, ${s.state}` : ""}
          </div>
        </div>
        {s.mobile && <a href={`tel:${s.mobile}`} onClick={(e) => e.stopPropagation()} style={{ ...iconBtnStyle, background: C.paperDim, borderRadius: 20 }}><Phone size={16} /></a>}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 12.5 }}>
        <span>{t.assignments} assignments</span>
        <span style={{ color: t.pending > 0 ? C.red : C.green }}>Pending: <b>{inr(t.pending)}</b></span>
      </div>
    </Card>
  );
}

function SurveyorForm({ ctx, editId, onClose }) {
  const { data, reloadData, user } = ctx;
  const existing = editId ? data.surveyors.find((s) => s.id === editId) : null;
  const [f, setF] = useState(existing || {
    name: "", mobile: "", whatsapp: "", city: "", state: "", address: "",
    bankDetails: "", upiId: "", perVisitCharge: "", travelCharge: "", experience: "",
    availability: "", notes: "",
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    if (!f.name.trim()) return;
    await saveSurveyor({ ...f, id: editId }, user.id);
    await reloadData();
    onClose();
  };

  return (
    <Sheet title={existing ? "Edit surveyor" : "New surveyor"} onClose={onClose}>
      <Field label="Name" required><input style={inputStyle} value={f.name} onChange={set("name")} /></Field>
      <Field label="Mobile number"><input style={inputStyle} value={f.mobile} onChange={set("mobile")} /></Field>
      <Field label="WhatsApp number"><input style={inputStyle} value={f.whatsapp} onChange={set("whatsapp")} /></Field>
      <Field label="City"><input style={inputStyle} value={f.city} onChange={set("city")} /></Field>
      <Field label="State"><input style={inputStyle} value={f.state} onChange={set("state")} /></Field>
      <Field label="Address"><textarea style={textareaStyle} value={f.address} onChange={set("address")} /></Field>
      <Field label="Bank details"><textarea style={textareaStyle} value={f.bankDetails} onChange={set("bankDetails")} /></Field>
      <Field label="UPI ID"><input style={inputStyle} value={f.upiId} onChange={set("upiId")} /></Field>
      <Field label="Per visit charge (₹)"><input type="number" style={inputStyle} value={f.perVisitCharge} onChange={set("perVisitCharge")} /></Field>
      <Field label="Travel charge (₹)"><input type="number" style={inputStyle} value={f.travelCharge} onChange={set("travelCharge")} /></Field>
      <Field label="Experience"><input style={inputStyle} value={f.experience} onChange={set("experience")} placeholder="e.g. 5 years" /></Field>
      <Field label="Availability"><input style={inputStyle} value={f.availability} onChange={set("availability")} placeholder="e.g. Weekdays only" /></Field>
      <Field label="Notes"><textarea style={textareaStyle} value={f.notes} onChange={set("notes")} /></Field>
      <PrimaryBtn onClick={save}>{existing ? "Save changes" : "Add surveyor"}</PrimaryBtn>
    </Sheet>
  );
}

/* ================= HEAD SURVEYORS LIST ================= */
function HeadSurveyorsList({ ctx }) {
  const { data, setModal } = ctx;
  const [q, setQ] = useState("");
  const filtered = (data.headSurveyors || []).filter((h) => !q || h.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <TopBar title="Head Surveyor Companies" right={<button onClick={() => setModal("newHeadSurveyor")} style={iconBtnStyle}><Plus size={22} /></button>} />
      <div style={{ padding: "14px 16px 0" }}>
        <input placeholder="Search company…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...inputStyle, marginBottom: 12 }} />
      </div>
      <div style={{ padding: "0 16px" }}>
        {filtered.length === 0 ? (
          <EmptyState icon={Building2} text="No companies yet" sub="Tap + to add a head surveyor company" />
        ) : filtered.map((h) => {
          const t = hsTotals(data, h.id);
          return (
            <Card key={h.id} onClick={() => ctx.setDetail({ type: "headSurveyor", id: h.id })}>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>{h.name}</div>
              <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 3 }}>{h.officeLocation || "—"}</div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 12.5 }}>
                <span>{t.count} jobs</span>
                <span style={{ color: C.green }}>Profit: <b>{inr(t.profit)}</b></span>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

function HeadSurveyorForm({ ctx, editId, onClose }) {
  const { data, reloadData, user } = ctx;
  const existing = editId ? data.headSurveyors.find((h) => h.id === editId) : null;
  const [f, setF] = useState(existing || {
    name: "", contactPerson: "", mobile: "", whatsapp: "", email: "",
    officeLocation: "", paymentTerms: "", defaultCharge: "", notes: "",
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    if (!f.name.trim()) return;
    await saveCompany({ ...f, id: editId }, user.id);
    await reloadData();
    onClose();
  };

  return (
    <Sheet title={existing ? "Edit company" : "New head surveyor company"} onClose={onClose}>
      <Field label="Head surveyor / company name" required><input style={inputStyle} value={f.name} onChange={set("name")} placeholder="e.g. RCS Mumbai" /></Field>
      <Field label="Contact person"><input style={inputStyle} value={f.contactPerson} onChange={set("contactPerson")} /></Field>
      <Field label="Mobile number"><input style={inputStyle} value={f.mobile} onChange={set("mobile")} /></Field>
      <Field label="WhatsApp number"><input style={inputStyle} value={f.whatsapp} onChange={set("whatsapp")} /></Field>
      <Field label="Email"><input style={inputStyle} value={f.email} onChange={set("email")} /></Field>
      <Field label="Office location"><input style={inputStyle} value={f.officeLocation} onChange={set("officeLocation")} /></Field>
      <Field label="Payment terms"><input style={inputStyle} value={f.paymentTerms} onChange={set("paymentTerms")} placeholder="e.g. Net 30 days" /></Field>
      <Field label="Default survey charge (₹)"><input type="number" style={inputStyle} value={f.defaultCharge} onChange={set("defaultCharge")} /></Field>
      <Field label="Notes"><textarea style={textareaStyle} value={f.notes} onChange={set("notes")} /></Field>
      <PrimaryBtn onClick={save}>{existing ? "Save changes" : "Add company"}</PrimaryBtn>
    </Sheet>
  );
}

/* ================= MORE (Search / Feedback) ================= */
function MoreScreen({ ctx }) {
  const { data, setModal, setDetail } = ctx;
  const [q, setQ] = useState("");

  const results = useMemo(() => {
    if (!q.trim()) return null;
    const term = q.toLowerCase();
    const cons = (data.consignments || []).filter((c) => {
      const hs = (data.headSurveyors || []).find((h) => h.id === c.headSurveyorId);
      return [c.refId, c.location, c.state, c.product, c.insuredName, c.contactNumber, c.status, hs?.name]
        .join(" ").toLowerCase().includes(term);
    });
    const surv = (data.surveyors || []).filter((s) => [s.name, s.city, s.state, s.mobile].join(" ").toLowerCase().includes(term));
    const hsList = (data.headSurveyors || []).filter((h) => h.name.toLowerCase().includes(term));
    return { cons, surv, hsList };
  }, [q, data]);

  return (
    <>
      <TopBar title="Search & More" />
      <div style={{ padding: 16 }}>
        <input placeholder="Search anything — ref no, location, surveyor, company, status…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...inputStyle, marginBottom: 16 }} />

        {results && (
          <>
            {results.cons.length > 0 && (
              <>
                <SectionLabel>CONSIGNMENTS ({results.cons.length})</SectionLabel>
                {results.cons.map((c) => <ConsignmentCard key={c.id} c={c} ctx={ctx} />)}
              </>
            )}
            {results.surv.length > 0 && (
              <>
                <SectionLabel>SURVEYORS ({results.surv.length})</SectionLabel>
                {results.surv.map((s) => <SurveyorCard key={s.id} s={s} ctx={ctx} />)}
              </>
            )}
            {results.hsList.length > 0 && (
              <>
                <SectionLabel>COMPANIES ({results.hsList.length})</SectionLabel>
                {results.hsList.map((h) => (
                  <Card key={h.id} onClick={() => setDetail({ type: "headSurveyor", id: h.id })}>
                    <div style={{ fontWeight: 700 }}>{h.name}</div>
                  </Card>
                ))}
              </>
            )}
            {results.cons.length + results.surv.length + results.hsList.length === 0 && (
              <div style={{ color: C.inkSoft, fontSize: 13.5, marginTop: 10 }}>No matches found.</div>
            )}
          </>
        )}

        {!results && (
          <>
            <Card onClick={() => setModal("feedback")}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <MessageSquarePlus size={20} color={C.navy} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>Send feedback</div>
                  <div style={{ fontSize: 12, color: C.inkSoft }}>Report a bug, suggest a feature or improvement</div>
                </div>
              </div>
            </Card>
            {(data.feedback || []).length > 0 && (
              <>
                <SectionLabel>YOUR FEEDBACK</SectionLabel>
                {data.feedback.slice().reverse().map((f) => (
                  <Card key={f.id}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <Chip color={C.navy}>{f.type}</Chip>
                      <span style={{ fontSize: 11, color: C.inkSoft }}>{fmtDate(f.date)}</span>
                    </div>
                    <div style={{ fontSize: 13, marginTop: 6 }}>{f.message}</div>
                  </Card>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
function SectionLabel({ children }) {
  return <div style={{ fontSize: 12, color: C.inkSoft, fontWeight: 700, margin: "14px 0 8px" }}>{children}</div>;
}

function FeedbackSheet({ ctx, onClose }) {
  const { reloadData, user } = ctx;
  const [type, setType] = useState("Suggestion");
  const [message, setMessage] = useState("");

  const submit = async () => {
    if (!message.trim()) return;
    await saveFeedback({ type, message }, user.id);
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Send feedback" onClose={onClose}>
      <Field label="Type">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {["Bug", "Suggestion", "Feature Request", "Other"].map((t) => (
            <FilterChip key={t} active={type === t} onClick={() => setType(t)}>{t}</FilterChip>
          ))}
        </div>
      </Field>
      <Field label="Message" required><textarea style={{ ...textareaStyle, minHeight: 110 }} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe the bug, problem, or idea…" /></Field>
      <PrimaryBtn onClick={submit}>Submit feedback</PrimaryBtn>
    </Sheet>
  );
}

/* ================= DETAIL SCREENS ================= */
function DetailScreen({ ctx, detail, onClose }) {
  if (detail.type === "consignment") return <ConsignmentDetail ctx={ctx} id={detail.id} onClose={onClose} />;
  if (detail.type === "surveyor") return <SurveyorDetail ctx={ctx} id={detail.id} onClose={onClose} />;
  if (detail.type === "headSurveyor") return <HeadSurveyorDetail ctx={ctx} id={detail.id} onClose={onClose} />;
  return null;
}

function ConsignmentDetail({ ctx, id, onClose }) {
  const { data, reloadData, setModal, user } = ctx;
  const c = (data.consignments || []).find((x) => x.id === id);
  if (!c) return null;
  const hs = (data.headSurveyors || []).find((h) => h.id === c.headSurveyorId);
  const t = consignmentTotals(data, c);
  const asgs = assignmentsFor(data, c.id);
  const payments = hsPaymentsFor(data, c.id);

  const removeAdditionalCharge = async (idx) => {
    const updatedCharges = [...(c.additionalCharges || [])];
    updatedCharges.splice(idx, 1);
    await saveConsignment({ ...c, additionalCharges: updatedCharges }, user.id);
    await reloadData();
  };

  const addAdditionalCharge = async () => {
    const amount = prompt("Additional visit charge amount (₹)?");
    if (amount === null || isNaN(Number(amount))) return;
    const updatedCharges = [...(c.additionalCharges || []), { id: uid(), amount: Number(amount), note: "" }];
    await saveConsignment({ ...c, additionalCharges: updatedCharges }, user.id);
    await reloadData();
  };

  const removeAssignmentHandler = async (asgId) => {
    if (!confirm("Remove this surveyor from the consignment?")) return;
    await deleteAssignment(asgId, user.id);
    await reloadData();
  };

  const cycleStatus = async () => {
    const i = STATUSES.indexOf(c.status);
    const next = STATUSES[(i + 1) % STATUSES.length];
    await saveConsignment({ ...c, status: next }, user.id);
    await reloadData();
  };

  return (
    <>
      <TopBar title={c.refId || "Consignment"} onBack={onClose} right={
        <button onClick={() => setModal({ type: "editConsignment", id })} style={iconBtnStyle}><Edit2 size={17} /></button>
      } />
      <div style={{ padding: 16 }}>
        <div onClick={cycleStatus} style={{ display: "inline-block", cursor: "pointer", marginBottom: 10 }}>
          <Chip color={STATUS_COLOR[c.status] || C.inkSoft}>{c.status || "New"} · tap to advance</Chip>
        </div>

        <Card>
          <Row label="Company" value={hs?.name || "—"} />
          <Row label="Received date" value={fmtDate(c.receivedDate)} />
          <Row label="Product" value={c.product || "—"} />
          <Row label="Location" value={`${c.location || "—"}${c.state ? ", " + c.state : ""}`} />
          <Row label="Insured" value={c.insuredName || "—"} />
          {c.contactPerson && <Row label="Contact person" value={c.contactPerson} />}
          {c.contactNumber && <Row label="Contact number" value={c.contactNumber} />}
          {c.remarks && <div style={{ marginTop: 8, fontSize: 12.5, color: C.inkSoft }}>{c.remarks}</div>}
        </Card>

        <SectionLabel>CHARGES FROM COMPANY</SectionLabel>
        <Card>
          <Row label="Agreed survey charge" value={inr(c.agreedCharge)} />
          {(c.additionalCharges || []).map((a, i) => (
            <div key={a.id || i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0" }}>
              <span style={{ fontSize: 13.5, color: C.inkSoft }}>+ Additional visit</span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>{inr(a.amount)}</span>
                <Trash2 size={14} color={C.red} style={{ cursor: "pointer" }} onClick={() => removeAdditionalCharge(i)} />
              </div>
            </div>
          ))}
          <button onClick={addAdditionalCharge} style={{ marginTop: 8, background: "none", border: "none", color: C.navy, fontSize: 12.5, fontWeight: 600, cursor: "pointer", padding: 0 }}>+ Add additional visit charge</button>
          <div style={{ height: 1, background: C.line, margin: "8px 0" }} />
          <Row label="Total charge" value={inr(t.totalCharge)} bold />
          <Row label="Received" value={inr(t.received)} valueColor={C.green} />
          <Row label="Pending receivable" value={inr(t.pendingReceivable)} valueColor={t.pendingReceivable > 0 ? C.red : C.green} />
        </Card>
        <GhostBtn onClick={() => setModal({ type: "hsPayment", consignmentId: c.id })} style={{ marginBottom: 16, width: "100%" }}>+ Record payment received</GhostBtn>
        {payments.length > 0 && payments.map((p) => (
          <div key={p.id} style={{ fontSize: 12, color: C.inkSoft, display: "flex", justifyContent: "space-between", padding: "3px 2px" }}>
            <span>{fmtDate(p.date)} · {p.mode}{p.txnId ? " · " + p.txnId : ""}</span>
            <span style={{ fontWeight: 600, color: C.ink }}>{inr(p.amount)}</span>
          </div>
        ))}

        <SectionLabel>SURVEYORS ({asgs.length})</SectionLabel>
        {asgs.length === 0 ? (
          <div style={{ fontSize: 13, color: C.inkSoft, marginBottom: 10 }}>No surveyor recorded yet.</div>
        ) : asgs.map((a) => {
          const name = asgName(data, a);
          const pending = (Number(a.payable) || 0) - (Number(a.paid) || 0) - (Number(a.advance) || 0);
          const paidStatus = pending <= 0 && (Number(a.payable) || 0) > 0 ? "Paid" : (Number(a.paid) || Number(a.advance)) ? "Partially paid" : "Pending";
          return (
            <Card key={a.id}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{name}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Chip color={ASG_STATUS_COLOR[a.status] || C.inkSoft}>{a.status || "Assigned"}</Chip>
                  <Trash2 size={15} color={C.red} style={{ cursor: "pointer" }} onClick={() => removeAssignmentHandler(a.id)} />
                </div>
              </div>
              <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 5 }}>
                Visits: {(a.visits || []).length}
                {a.visits?.length > 0 && " · latest " + fmtDate(a.visits[a.visits.length - 1].date)}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 12.5 }}>
                <span>Payable: <b>{inr(a.payable)}</b></span>
                <span>Paid: <b>{inr((Number(a.paid) || 0))}</b></span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3, fontSize: 12.5 }}>
                {Number(a.advance) > 0 && <span>Advance: <b>{inr(a.advance)}</b></span>}
                <span style={{ color: pending > 0 ? C.red : C.green, marginLeft: "auto" }}>
                  Pending: <b>{inr(pending)}</b> · <Chip color={pending > 0 ? C.red : C.green}>{paidStatus}</Chip>
                </span>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <GhostBtn onClick={() => setModal({ type: "addVisit", assignmentId: a.id })} style={{ flex: 1 }}>+ Visit</GhostBtn>
                <GhostBtn onClick={() => setModal({ type: "surveyorPayment", assignmentId: a.id })} style={{ flex: 1 }}>+ Payment</GhostBtn>
                <GhostBtn onClick={() => setModal({ type: "editAssignment", assignmentId: a.id })} style={{ flex: 1 }}>View/Edit</GhostBtn>
              </div>
            </Card>
          );
        })}
        <div style={{ display: "flex", gap: 8 }}>
          <GhostBtn onClick={() => setModal({ type: "assignSurveyor", consignmentId: c.id })} style={{ flex: 1 }}>+ Assign Surveyor</GhostBtn>
          <GhostBtn onClick={() => setModal({ type: "addSurveyorDetails", consignmentId: c.id })} style={{ flex: 1 }}>+ Add Surveyor Details</GhostBtn>
        </div>
      </div>
    </>
  );
}

function AssignSurveyorSheet({ ctx, consignmentId, onClose }) {
  const { data, reloadData, user } = ctx;
  const c = (data.consignments || []).find((x) => x.id === consignmentId);
  const [q, setQ] = useState(c?.location || "");
  const filtered = (data.surveyors || []).filter((s) => !q || [s.name, s.city, s.state].join(" ").toLowerCase().includes(q.toLowerCase()));

  const assign = async (surveyorId) => {
    const sv = (data.surveyors || []).find((s) => s.id === surveyorId);
    await saveAssignment({
      consignmentId,
      surveyorId,
      payable: sv?.perVisitCharge || 0,
      paid: 0,
      advance: 0,
      notes: "",
      status: "Assigned",
    }, user.id);
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Assign a surveyor" onClose={onClose}>
      <Field label="Search by location / name"><input style={inputStyle} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Indore" /></Field>
      {filtered.length === 0 ? (
        <div style={{ color: C.inkSoft, fontSize: 13.5, marginTop: 8 }}>No matching surveyors found. Add one from the Surveyors tab first.</div>
      ) : filtered.map((s) => {
        const t = surveyorTotals(data, s.id);
        return (
          <Card key={s.id} onClick={() => assign(s.id)}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{s.name}</div>
                <div style={{ fontSize: 12, color: C.inkSoft }}>{s.city}{s.state ? ", " + s.state : ""} {s.perVisitCharge ? `· ~${inr(s.perVisitCharge)}/visit` : ""}</div>
                <div style={{ fontSize: 11.5, color: C.inkSoft, marginTop: 2 }}>{t.assignments} past assignments</div>
              </div>
              <ChevronRight size={16} color={C.inkSoft} />
            </div>
          </Card>
        );
      })}
    </Sheet>
  );
}

function AddSurveyorDetailsSheet({ ctx, consignmentId, onClose }) {
  const { data, reloadData, user } = ctx;
  const [mode, setMode] = useState("existing"); // existing | manual
  const [surveyorId, setSurveyorId] = useState("");
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [status, setStatus] = useState("Completed");
  const [payable, setPayable] = useState("");
  const [visitDate, setVisitDate] = useState(todayStr());

  const save = async () => {
    if (mode === "existing" && !surveyorId) return;
    if (mode === "manual" && !name.trim()) return;

    await saveAssignment({
      consignmentId,
      surveyorId: mode === "existing" ? surveyorId : null,
      adHocName: mode === "manual" ? name.trim() : "",
      adHocMobile: mode === "manual" ? mobile.trim() : "",
      visits: visitDate ? [{ date: visitDate, note: "" }] : [],
      payable: Number(payable) || 0,
      paid: 0,
      advance: 0,
      notes: "",
      status,
    }, user.id);

    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Add surveyor details" onClose={onClose}>
      <Field label="Surveyor">
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <FilterChip active={mode === "existing"} onClick={() => setMode("existing")}>Select existing</FilterChip>
          <FilterChip active={mode === "manual"} onClick={() => setMode("manual")}>Enter manually</FilterChip>
        </div>
        {mode === "existing" ? (
          <select style={inputStyle} value={surveyorId} onChange={(e) => setSurveyorId(e.target.value)}>
            <option value="">Select a surveyor</option>
            {(data.surveyors || []).map((s) => <option key={s.id} value={s.id}>{s.name}{s.city ? ` (${s.city})` : ""}</option>)}
          </select>
        ) : (
          <>
            <input style={{ ...inputStyle, marginBottom: 8 }} placeholder="Surveyor name" value={name} onChange={(e) => setName(e.target.value)} />
            <input style={inputStyle} placeholder="Mobile (optional)" value={mobile} onChange={(e) => setMobile(e.target.value)} />
          </>
        )}
      </Field>
      <Field label="Visit date (optional)"><input type="date" style={inputStyle} value={visitDate} onChange={(e) => setVisitDate(e.target.value)} /></Field>
      <Field label="Status">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {ASG_STATUSES.map((s) => <FilterChip key={s} active={status === s} onClick={() => setStatus(s)}>{s}</FilterChip>)}
        </div>
      </Field>
      <Field label="Agreed / payable amount (₹)"><input type="number" style={inputStyle} value={payable} onChange={(e) => setPayable(e.target.value)} /></Field>
      <PrimaryBtn onClick={save}>Save surveyor details</PrimaryBtn>
    </Sheet>
  );
}

function EditAssignmentSheet({ ctx, assignmentId, onClose }) {
  const { data, reloadData, user } = ctx;
  const a = (data.assignments || []).find((x) => x.id === assignmentId);
  if (!a) return null;
  const isManual = !a.surveyorId;
  const [name, setName] = useState(a.adHocName || "");
  const [status, setStatus] = useState(a.status || "Assigned");
  const [payable, setPayable] = useState(a.payable ?? "");

  const save = async () => {
    await saveAssignment({
      ...a,
      id: assignmentId,
      status,
      payable: Number(payable) || 0,
      adHocName: isManual ? name.trim() : a.adHocName,
    }, user.id);
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Edit surveyor record" onClose={onClose}>
      {isManual ? (
        <Field label="Surveyor name"><input style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      ) : (
        <Field label="Surveyor"><div style={{ fontSize: 14.5, fontWeight: 600, padding: "6px 0" }}>{asgName(data, a)}</div></Field>
      )}
      <Field label="Status">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {ASG_STATUSES.map((s) => <FilterChip key={s} active={status === s} onClick={() => setStatus(s)}>{s}</FilterChip>)}
        </div>
      </Field>
      <Field label="Payable (₹)"><input type="number" style={inputStyle} value={payable} onChange={(e) => setPayable(e.target.value)} /></Field>
      <div style={{ fontSize: 12, color: C.inkSoft, marginBottom: 12 }}>
        Visits ({(a.visits || []).length}) and payments are recorded via the "+ Visit" / "+ Payment" buttons on the consignment page.
      </div>
      <PrimaryBtn onClick={save}>Save changes</PrimaryBtn>
    </Sheet>
  );
}

function AddVisitSheet({ ctx, assignmentId, onClose }) {
  const { data, reloadData, user } = ctx;
  const a = (data.assignments || []).find((x) => x.id === assignmentId);
  const [date, setDate] = useState(todayStr());
  const [note, setNote] = useState("");

  const save = async () => {
    const updatedVisits = [...(a?.visits || []), { date, note }];
    await saveAssignment({ ...a, visits: updatedVisits }, user.id);
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Add visit" onClose={onClose}>
      <Field label="Visit date"><input type="date" style={inputStyle} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Note (optional)"><textarea style={textareaStyle} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Exact fields for visits are still being finalized — use this for any quick note" /></Field>
      <PrimaryBtn onClick={save}>Save visit</PrimaryBtn>
    </Sheet>
  );
}

function HsPaymentSheet({ ctx, consignmentId, onClose }) {
  const { data, reloadData, user } = ctx;
  const c = (data.consignments || []).find((x) => x.id === consignmentId);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayStr());
  const [mode, setMode] = useState("UPI");
  const [txnId, setTxnId] = useState("");
  const [notes, setNotes] = useState("");

  const save = async () => {
    if (!amount) return;
    await savePayment({
      consignmentId,
      headSurveyorId: c?.headSurveyorId || null,
      amount: Number(amount),
      date,
      mode,
      txnId,
      notes,
    }, user.id);
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Record payment received" onClose={onClose}>
      <Field label="Amount (₹)" required><input type="number" style={inputStyle} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      <Field label="Date"><input type="date" style={inputStyle} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Mode"><select style={inputStyle} value={mode} onChange={(e) => setMode(e.target.value)}>{PAY_MODES.map((m) => <option key={m}>{m}</option>)}</select></Field>
      <Field label="Transaction ID"><input style={inputStyle} value={txnId} onChange={(e) => setTxnId(e.target.value)} /></Field>
      <Field label="Notes"><textarea style={textareaStyle} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <PrimaryBtn onClick={save}>Save payment</PrimaryBtn>
    </Sheet>
  );
}

function SurveyorPaymentSheet({ ctx, assignmentId, onClose }) {
  const { data, reloadData, user } = ctx;
  const a = (data.assignments || []).find((x) => x.id === assignmentId);
  const [payable, setPayable] = useState(a?.payable ?? "");
  const [kind, setKind] = useState("Payment"); // Payment | Advance
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayStr());
  const [mode, setMode] = useState("Cash");
  const [txnId, setTxnId] = useState("");

  const save = async () => {
    const updated = { ...a };
    updated.payable = Number(payable) || 0;
    if (amount) {
      if (kind === "Advance") updated.advance = (Number(updated.advance) || 0) + Number(amount);
      else updated.paid = (Number(updated.paid) || 0) + Number(amount);
    }
    updated.lastPaymentMode = mode;
    updated.lastPaymentDate = date;
    updated.lastTxnId = txnId;

    await saveAssignment(updated, user.id);
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Surveyor payment" onClose={onClose}>
      <Field label="Total payable (final negotiated amount, ₹)"><input type="number" style={inputStyle} value={payable} onChange={(e) => setPayable(e.target.value)} /></Field>
      <Field label="Recording">
        <div style={{ display: "flex", gap: 8 }}>
          <FilterChip active={kind === "Payment"} onClick={() => setKind("Payment")}>Payment</FilterChip>
          <FilterChip active={kind === "Advance"} onClick={() => setKind("Advance")}>Advance</FilterChip>
        </div>
      </Field>
      <Field label={`${kind} amount (₹)`}><input type="number" style={inputStyle} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      <Field label="Date"><input type="date" style={inputStyle} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Mode"><select style={inputStyle} value={mode} onChange={(e) => setMode(e.target.value)}>{PAY_MODES.map((m) => <option key={m}>{m}</option>)}</select></Field>
      <Field label="Transaction ID"><input style={inputStyle} value={txnId} onChange={(e) => setTxnId(e.target.value)} /></Field>
      <PrimaryBtn onClick={save}>Save</PrimaryBtn>
    </Sheet>
  );
}

/* ---------- surveyor detail ---------- */
function SurveyorDetail({ ctx, id, onClose }) {
  const { data, setModal } = ctx;
  const s = (data.surveyors || []).find((x) => x.id === id);
  if (!s) return null;
  const t = surveyorTotals(data, id);
  const asgs = (data.assignments || []).filter((a) => a.surveyorId === id);

  return (
    <>
      <TopBar title={s.name} onBack={onClose} right={<button onClick={() => setModal({ type: "editSurveyor", id })} style={iconBtnStyle}><Edit2 size={17} /></button>} />
      <div style={{ padding: 16 }}>
        <Card>
          {s.mobile && <Row label="Mobile" value={s.mobile} />}
          {s.whatsapp && <Row label="WhatsApp" value={s.whatsapp} />}
          <Row label="City" value={`${s.city || "—"}${s.state ? ", " + s.state : ""}`} />
          {s.perVisitCharge && <Row label="Per visit charge" value={inr(s.perVisitCharge)} />}
          {s.travelCharge && <Row label="Travel charge" value={inr(s.travelCharge)} />}
          {s.experience && <Row label="Experience" value={s.experience} />}
          {s.availability && <Row label="Availability" value={s.availability} />}
          {s.upiId && <Row label="UPI ID" value={s.upiId} />}
          {s.notes && <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 6 }}>{s.notes}</div>}
        </Card>
        {s.mobile && (
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <a href={`tel:${s.mobile}`} style={{ flex: 1 }}><GhostBtn style={{ width: "100%" }}>Call</GhostBtn></a>
            <a href={`https://wa.me/${(s.whatsapp || s.mobile).replace(/\D/g, "")}`} target="_blank" rel="noreferrer" style={{ flex: 1 }}>
              <GhostBtn style={{ width: "100%" }} color={C.green}>WhatsApp</GhostBtn>
            </a>
          </div>
        )}

        <SectionLabel>PAYMENT SUMMARY</SectionLabel>
        <Card>
          <Row label="Total assignments" value={t.assignments} />
          <Row label="Total payable" value={inr(t.totalPayable)} />
          <Row label="Total paid" value={inr(t.totalPaid)} valueColor={C.green} />
          <Row label="Pending" value={inr(t.pending)} valueColor={t.pending > 0 ? C.red : C.green} bold />
        </Card>

        <SectionLabel>ASSIGNMENT HISTORY</SectionLabel>
        {asgs.length === 0 ? <div style={{ fontSize: 13, color: C.inkSoft }}>No history yet.</div> : asgs.slice().reverse().map((a) => {
          const c = (data.consignments || []).find((x) => x.id === a.consignmentId);
          const hs = (data.headSurveyors || []).find((h) => h.id === c?.headSurveyorId);
          const pending = (Number(a.payable) || 0) - (Number(a.paid) || 0) - (Number(a.advance) || 0);
          return (
            <Card key={a.id} onClick={() => c && ctx.setDetail({ type: "consignment", id: c.id })}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{hs?.name || "—"}</div>
                <Chip color={ASG_STATUS_COLOR[a.status] || C.inkSoft}>{a.status || "Assigned"}</Chip>
              </div>
              <div style={{ fontSize: 11.5, color: C.inkSoft, marginTop: 3 }}>{c?.refId} · {c?.location}</div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, fontSize: 12.5 }}>
                <span>Payment: <b>{inr(a.payable)}</b></span>
                <span style={{ color: pending > 0 ? C.red : C.green }}>Pending: <b>{inr(pending)}</b></span>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

/* ---------- head surveyor detail ---------- */
function HeadSurveyorDetail({ ctx, id, onClose }) {
  const { data, setModal } = ctx;
  const h = (data.headSurveyors || []).find((x) => x.id === id);
  if (!h) return null;
  const t = hsTotals(data, id);
  const cons = (data.consignments || []).filter((c) => c.headSurveyorId === id).sort((a, b) => (b.receivedDate || "").localeCompare(a.receivedDate || ""));

  return (
    <>
      <TopBar title={h.name} onBack={onClose} right={<button onClick={() => setModal({ type: "editHeadSurveyor", id })} style={iconBtnStyle}><Edit2 size={17} /></button>} />
      <div style={{ padding: 16 }}>
        <Card>
          {h.contactPerson && <Row label="Contact person" value={h.contactPerson} />}
          {h.mobile && <Row label="Mobile" value={h.mobile} />}
          {h.email && <Row label="Email" value={h.email} />}
          {h.officeLocation && <Row label="Office" value={h.officeLocation} />}
          {h.paymentTerms && <Row label="Payment terms" value={h.paymentTerms} />}
          {h.defaultCharge && <Row label="Default charge" value={inr(h.defaultCharge)} />}
          {h.notes && <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 6 }}>{h.notes}</div>}
        </Card>

        <SectionLabel>FINANCIAL DASHBOARD</SectionLabel>
        <Card>
          <Row label="Total consignments" value={t.count} />
          <Row label="Total amount" value={inr(t.totalAmount)} />
          <Row label="Total received" value={inr(t.received)} valueColor={C.green} />
          <Row label="Total pending" value={inr(t.pending)} valueColor={t.pending > 0 ? C.red : C.green} />
          <Row label="Surveyor expenses" value={inr(t.surveyorExpense)} />
          <Row label="Profit / remaining" value={inr(t.profit)} bold valueColor={C.green} />
        </Card>

        <SectionLabel>CONSIGNMENTS</SectionLabel>
        {cons.length === 0 ? <div style={{ fontSize: 13, color: C.inkSoft }}>No consignments yet.</div> : cons.map((c) => <ConsignmentCard key={c.id} c={c} ctx={ctx} />)}
      </div>
    </>
  );
}
