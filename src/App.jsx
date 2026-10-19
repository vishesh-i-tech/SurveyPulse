import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Home, FileText, Users, Building2, Search, MessageSquarePlus,
  Plus, X, ChevronRight, ChevronLeft, Phone, MapPin, IndianRupee,
  Check, CheckCircle2, Clock, AlertCircle, TrendingUp, TrendingDown, Calendar, Edit2, Trash2,
  MessageCircle, LogOut, User as UserIcon, Shield, Mic, MicOff,
  Printer, Share2, Camera, Image, Download, Upload, Eye,
  Lock, RefreshCw, HardDrive, Globe, Settings, Cloud, Contact, Sparkles
} from "lucide-react";
import { LocalAuthProvider, useLocalAuth } from "./context/LocalAuthContext";
import LocalAuthScreen from "./components/auth/LocalAuthScreen";
import GoogleDriveModal from "./components/backup/GoogleDriveModal";
import InteractiveTutorial from "./components/common/InteractiveTutorial";
import { pickContact } from "./services/contactPickerService";
import { translations } from "./utils/i18n";
import { startSpeechRecognition, isSpeechSupported } from "./utils/speechRecognition";
import { printConsignmentSlip, openWhatsAppJobShare } from "./utils/pdfGenerator";
import {
  loadAppData,
  saveConsignment,
  deleteConsignment,
  saveCompany,
  deleteCompany,
  saveSurveyor,
  deleteSurveyor,
  saveAssignment,
  deleteAssignment,
  savePayment,
  saveFeedback,
  saveAttachment,
  deleteAttachment,
  loadSettings,
  saveSettings,
  getStorageStats,
  clearCacheData,
  generateBackupPayload,
  restoreFromBackupPayload,
  generateConsignmentsCSV,
} from "./services/localDb";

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
  "New": "#6366F1", "Surveyor Assigned": "#3B82F6", "Visit Scheduled": "#8B5CF6",
  "In Progress": "#F59E0B", "JIR Received": "#06B6D4", "Completed": "#10B981",
  "Payment Pending": "#EF4444", "Closed": "#64748B",
};
const PAY_MODES = ["Cash", "UPI", "Bank Transfer", "Cheque", "Other"];
const ASG_STATUSES = ["Assigned", "In Progress", "Completed", "Cancelled"];
const ASG_STATUS_COLOR = { "Assigned": "#6366F1", "In Progress": "#F59E0B", "Completed": "#10B981", "Cancelled": "#EF4444" };

const asgName = (data, a) => {
  const sv = (data.surveyors || []).find((s) => s.id === a.surveyorId);
  return sv?.name || a.adHocName || "Unnamed surveyor";
};

/* ---------- THEME DESIGN TOKENS (LIGHT SOFT LAVENDER/INDIGO & CLEAN MOBILE UI) ---------- */
function getThemeTokens() {
  return {
    paper: "#F8F9FD",
    paperDim: "#EFF2F7",
    ink: "#1E293B",
    inkSoft: "#64748B",
    line: "#E9EDF5",
    navy: "#4F46E5",
    primary: "#4F46E5",
    primarySoft: "#EEF2FF",
    primaryGradient: "linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)",
    blue: "#3B82F6",
    blueSoft: "#EFF6FF",
    accent: "#6366F1",
    ochre: "#D97706",
    amberSoft: "#FFFBEB",
    green: "#10B981",
    greenSoft: "#ECFDF5",
    red: "#EF4444",
    redSoft: "#FEF2F2",
    purple: "#8B5CF6",
    purpleSoft: "#F5F3FF",
    card: "#FFFFFF",
    cardSoft: "#F8FAFC",
    inputBg: "#FFFFFF",
    heroBg: "#FFFFFF",
    heroGradient: "linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)",
    cardShadow: "0 2px 12px rgba(80, 70, 229, 0.04), 0 1px 3px rgba(0, 0, 0, 0.02)",
    elevatedShadow: "0 8px 24px rgba(80, 70, 229, 0.08), 0 2px 6px rgba(0, 0, 0, 0.02)",
    isDark: false,
  };
}

/* ---------- VOICE-TO-TEXT MIC BUTTON ---------- */
function VoiceMicBtn({ onTranscript, lang = 'hi-IN' }) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);

  const toggle = (e) => {
    e.preventDefault();
    if (listening) {
      if (recognitionRef.current) recognitionRef.current.abort();
      setListening(false);
    } else {
      if (!isSpeechSupported()) {
        alert("Speech recognition is not supported on this browser/device.");
        return;
      }
      setListening(true);
      recognitionRef.current = startSpeechRecognition({
        lang,
        onResult: (text) => {
          if (text) onTranscript(text);
        },
        onError: () => setListening(false),
        onEnd: () => setListening(false),
      });
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title="Voice to text / बोलकर लिखें"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        background: listening ? "#FEE2E2" : "#EDE7D8",
        border: `1px solid ${listening ? "#EF4444" : "#DAD2BC"}`,
        color: listening ? "#DC2626" : "#20283B",
        borderRadius: 14,
        padding: "3px 8px",
        fontSize: 11.5,
        fontWeight: 600,
        cursor: "pointer",
        transition: "all 0.2s ease",
      }}
    >
      {listening ? <MicOff size={13} color="#DC2626" /> : <Mic size={13} />}
      <span>{listening ? "Listening…" : "Mic"}</span>
    </button>
  );
}

/* ---------- TYPEABLE DATE INPUT (NO FORCED NATIVE CALENDAR POPUP) ---------- */
function TypeableDateInput({ value, onChange, C, placeholder = "YYYY-MM-DD" }) {
  const setToday = (e) => {
    e.preventDefault();
    onChange({ target: { value: todayStr() } });
  };

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <input
        type="text"
        value={value || ""}
        onChange={onChange}
        placeholder={placeholder}
        style={{ ...inputStyle(C), flex: 1 }}
      />
      <button
        type="button"
        onClick={setToday}
        style={{
          background: C.paperDim,
          border: `1px solid ${C.line}`,
          color: C.ink,
          borderRadius: 8,
          padding: "9px 12px",
          fontSize: 12,
          fontWeight: 700,
          cursor: "pointer",
          whiteSpace: "nowrap",
        }}
      >
        Today
      </button>
    </div>
  );
}

/* ---------- CHOOSE FROM CONTACTS BUTTON ---------- */
function ContactPickerBtn({ onContactSelected, C, label = "Choose from Contacts", style }) {
  const [loading, setLoading] = useState(false);

  const handlePick = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await pickContact();
      if (result.cancelled) {
        return;
      }
      if (!result.supported && result.message) {
        alert(result.message);
        return;
      }
      if (result.error && result.message) {
        alert(result.message);
        return;
      }
      if (result.name || result.phoneNumber) {
        onContactSelected({ name: result.name, phoneNumber: result.phoneNumber });
      }
    } catch (err) {
      console.warn("Contact pick error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handlePick}
      disabled={loading}
      title="Choose contact from device phonebook"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        background: C.isDark ? "rgba(99, 102, 241, 0.16)" : "#EEF2FF",
        border: `1px solid ${C.isDark ? "rgba(99, 102, 241, 0.3)" : "#C7D2FE"}`,
        color: C.primary,
        borderRadius: 9999,
        padding: "5px 12px",
        fontSize: 12,
        fontWeight: 700,
        cursor: "pointer",
        transition: "all 0.18s ease",
        ...style,
      }}
    >
      <Contact size={14} strokeWidth={2.2} />
      <span>{loading ? "Opening Contacts…" : label}</span>
    </button>
  );
}

/* ---------- GENERIC COMPONENTS ---------- */
function TopBar({ title, onBack, right, ctx }) {
  const { user, lockApp } = useLocalAuth();
  const { C, t } = ctx;

  return (
    <div style={{
      position: "sticky", top: 0, zIndex: 30,
      background: "rgba(248, 249, 253, 0.92)",
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
      borderBottom: `1px solid ${C.line}`, padding: "12px 18px", minHeight: 60,
      display: "flex", alignItems: "center", gap: 12, boxSizing: "border-box",
      paddingTop: "max(12px, env(safe-area-inset-top))",
    }}>
      {onBack && (
        <button onClick={onBack} style={{ ...iconBtnStyle, color: C.ink }}><ChevronLeft size={22} /></button>
      )}
      <div style={{ fontSize: 18, fontWeight: 800, flex: 1, letterSpacing: -0.3, color: C.ink }}>
        {title}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {/* Quick Lock Button */}
        {user && (
          <button
            id="quick-lock-btn"
            onClick={lockApp}
            title={t.lockApp}
            style={{
              background: C.card, border: `1px solid ${C.line}`, borderRadius: 9999,
              padding: "6px 10px", color: C.ink, cursor: "pointer", display: "flex", alignItems: "center",
              boxShadow: "0 1px 4px rgba(0,0,0,0.03)"
            }}
          >
            <Lock size={15} color={C.primary} />
          </button>
        )}

        {right}
      </div>
    </div>
  );
}

const iconBtnStyle = {
  background: "none", border: "none", padding: 6, cursor: "pointer",
  display: "flex", alignItems: "center", justifyContent: "center",
};

function Field({ label, required, children, rightAction, C }) {
  return (
    <div style={{ marginBottom: 15 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <div style={{ fontSize: 12.5, color: C?.inkSoft || "#64748B", fontWeight: 600 }}>
          {label}{required && <span style={{ color: "#EF4444" }}> *</span>}
        </div>
        {rightAction}
      </div>
      {children}
    </div>
  );
}

function Chip({ children, color }) {
  return (
    <span style={{
      display: "inline-block", padding: "4px 10px", borderRadius: 9999, fontSize: 11.5,
      fontWeight: 700, color: "#fff", background: color || "#64748B", whiteSpace: "nowrap",
      boxShadow: "0 2px 6px rgba(0,0,0,0.06)",
    }}>{children}</span>
  );
}

function Card({ children, onClick, style, C }) {
  return (
    <div onClick={onClick} style={{
      background: C?.card || "#FFFFFF", border: `1px solid ${C?.line || "#E9EDF5"}`, borderRadius: 20,
      padding: "16px 18px", marginBottom: 12, cursor: onClick ? "pointer" : "default",
      boxShadow: C?.cardShadow || "0 2px 12px rgba(80, 70, 229, 0.04)",
      transition: "all 0.15s ease-in-out", ...style,
    }}>{children}</div>
  );
}

function PrimaryBtn({ children, onClick, style, disabled, C }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      width: "100%", padding: "13px 20px", borderRadius: 9999, border: "none",
      background: disabled
        ? (C?.isDark ? "#334155" : "#E2E8F0")
        : (C?.primaryGradient || "linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)"),
      color: "#ffffff", fontSize: 14.5, fontWeight: 700, letterSpacing: 0.2,
      boxShadow: disabled ? "none" : (C?.isDark ? "0 4px 16px rgba(99, 102, 241, 0.3)" : "0 4px 14px rgba(79, 70, 229, 0.25)"),
      cursor: disabled ? "default" : "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, ...style,
    }}>{children}</button>
  );
}

function GhostBtn({ children, onClick, style, color, C }) {
  return (
    <button onClick={onClick} style={{
      padding: "10px 18px", borderRadius: 9999, border: `1.5px solid ${C?.line || "#E9EDF5"}`,
      background: C?.card || "transparent", color: color || (C?.ink || "#1E293B"), fontSize: 13, fontWeight: 600,
      boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
      cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, ...style,
    }}>{children}</button>
  );
}

function Sheet({ title, onClose, children, C }) {
  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 50, display: "flex", alignItems: "flex-end",
      justifyContent: "center",
    }}>
      <div onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(15, 23, 42, 0.55)", backdropFilter: "blur(4px)" }} />
      <div style={{
        position: "relative", width: "100%", maxWidth: 500, maxHeight: "88vh",
        background: C.paper, borderRadius: "26px 26px 0 0", overflowY: "auto",
        boxShadow: "0 -10px 40px rgba(0,0,0,0.3)", boxSizing: "border-box",
      }}>
        {/* Drag handle pill */}
        <div style={{ width: 44, height: 4, borderRadius: 9999, background: C.line, margin: "10px auto 4px" }} />
        <div style={{
          position: "sticky", top: 0, background: C.paper, padding: "12px 18px 12px",
          borderBottom: `1px solid ${C.line}`, display: "flex", alignItems: "center",
          justifyContent: "space-between", zIndex: 5,
        }}>
          <div style={{ fontSize: 17, fontWeight: 800, color: C.ink }}>{title}</div>
          <button onClick={onClose} style={{ ...iconBtnStyle, color: C.ink }}><X size={20} /></button>
        </div>
        <div style={{ padding: 18 }}>{children}</div>
      </div>
    </div>
  );
}

function EmptyState({ icon, text, sub, C }) {
  const Icon = icon;
  return (
    <div style={{ textAlign: "center", padding: "48px 20px", color: C.inkSoft }}>
      <div style={{
        width: 56, height: 56, borderRadius: 28, background: C.primarySoft,
        color: C.primary, display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 12,
      }}>
        <Icon size={28} />
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, color: C.ink }}>{text}</div>
      {sub && <div style={{ fontSize: 13, marginTop: 4, color: C.inkSoft }}>{sub}</div>}
    </div>
  );
}

/* ================= MAIN APP COMPONENT ================= */
function MainApp() {
  const { user, isLocked, loading: authLoading } = useLocalAuth();
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState({ language: 'en', theme: 'light', uninstallProtection: false });
  const [lang, setLang] = useState('en');
  const [tab, setTab] = useState("dashboard");
  const [detail, setDetail] = useState(null);
  const [modal, setModal] = useState(null);
  const [dbLoading, setDbLoading] = useState(true);
  const [tutorialActive, setTutorialActive] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);

  // Load app data & settings on launch
  const reloadData = async () => {
    const [d, s] = await Promise.all([loadAppData(), loadSettings()]);
    setData(d);
    setSettings(s);
    if (s.language) setLang(s.language);
    setDbLoading(false);
  };

  useEffect(() => {
    reloadData();
  }, []);

  // Auto-launch guided tutorial on first login if not yet completed
  useEffect(() => {
    if (!authLoading && !dbLoading && user && !isLocked) {
      if (settings && settings.tutorialCompleted === false) {
        setTutorialStep(0);
        setTutorialActive(true);
      }
    }
  }, [authLoading, dbLoading, user, isLocked, settings?.tutorialCompleted]);

  const handleTutorialStepChange = (newStep, targetTab) => {
    setTutorialStep(newStep);
    if (targetTab) {
      setTab(targetTab);
    }
  };

  const handleTutorialComplete = async () => {
    setTutorialActive(false);
    setTab("dashboard");
    const updated = { ...settings, tutorialCompleted: true };
    setSettings(updated);
    await saveSettings(updated);
  };

  const handleTutorialSkip = async () => {
    setTutorialActive(false);
    setTab("dashboard");
    const updated = { ...settings, tutorialCompleted: true };
    setSettings(updated);
    await saveSettings(updated);
  };

  const handleReplayTutorial = () => {
    setDetail(null);
    setModal(null);
    setTab("dashboard");
    setTutorialStep(0);
    setTutorialActive(true);
  };

  const C = useMemo(() => getThemeTokens(), []);
  const t = useMemo(() => translations[lang] || translations.en, [lang]);

  const ctx = {
    data: data || { headSurveyors: [], consignments: [], surveyors: [], assignments: [], hsPayments: [], feedback: [], attachments: [] },
    settings,
    lang,
    setLang,
    theme: 'light',
    C,
    t,
    reloadData,
    setDetail,
    setModal,
    setTab,
    user,
    onReplayTutorial: handleReplayTutorial,
  };

  const pageWrap = {
    maxWidth: 500, margin: "0 auto", minHeight: "100vh",
    background: C.paper, color: C.ink, fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    paddingBottom: 96, position: "relative", boxSizing: "border-box",
    boxShadow: C.isDark ? "0 0 60px rgba(0, 0, 0, 0.7)" : "0 0 45px rgba(15, 23, 42, 0.08)",
  };

  if (authLoading || dbLoading) {
    return (
      <div style={{ ...pageWrap, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", color: C.inkSoft }}>
          <RefreshCw size={24} style={{ animation: "spin 1s linear infinite", marginBottom: 8 }} />
          <div style={{ fontSize: 13, fontWeight: 500 }}>Initializing SurveyPulse…</div>
        </div>
      </div>
    );
  }

  // If locked or no user account created, show secure local PIN / Mobile auth screen
  if (!user || isLocked) {
    return (
      <div style={{ background: C.paper, minHeight: '100vh' }}>
        <LocalAuthScreen
          lang={lang}
          onToggleLang={() => {
            const next = lang === 'en' ? 'hi' : 'en';
            setLang(next);
            saveSettings({ ...settings, language: next });
          }}
        />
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
          <BottomNav tab={tab} setTab={setTab} ctx={ctx} />
        </>
      )}

      {/* Sheets / Modals */}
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
      {modal === "googleDriveBackup" && <GoogleDriveModal ctx={ctx} onClose={() => setModal(null)} />}

      {/* Interactive Guided Tour */}
      <InteractiveTutorial
        active={tutorialActive}
        step={tutorialStep}
        onStepChange={handleTutorialStepChange}
        onComplete={handleTutorialComplete}
        onSkip={handleTutorialSkip}
        C={C}
        lang={lang}
      />
    </div>
  );
}

export default function App() {
  return (
    <LocalAuthProvider>
      <MainApp />
    </LocalAuthProvider>
  );
}

/* ---------- BOTTOM NAVIGATION BAR ---------- */
function BottomNav({ tab, setTab, ctx }) {
  const { C, t } = ctx;
  const items = [
    { key: "dashboard", label: t.home, icon: Home },
    { key: "consignments", label: t.jobs, icon: FileText },
    { key: "surveyors", label: t.surveyors, icon: Users },
    { key: "headSurveyors", label: t.companies, icon: Building2 },
    { key: "more", label: t.more, icon: Settings },
  ];

  return (
    <div style={{
      position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
      width: "100%", maxWidth: 500,
      background: C.isDark ? "rgba(30, 41, 59, 0.94)" : "rgba(255, 255, 255, 0.94)",
      backdropFilter: "blur(20px)",
      WebkitBackdropFilter: "blur(20px)",
      borderTop: `1px solid ${C.line}`,
      display: "flex", zIndex: 30, boxSizing: "border-box",
      padding: "8px 10px max(8px, env(safe-area-inset-bottom))",
      boxShadow: "0 -4px 20px rgba(0, 0, 0, 0.04)",
    }}>
      {items.map((it) => {
        const Icon = it.icon;
        const active = tab === it.key;
        return (
          <button
            key={it.key}
            id={`bottom-tab-${it.key}`}
            data-tab={it.key}
            onClick={() => setTab(it.key)}
            style={{
            flex: 1,
            background: active ? C.primarySoft : "none",
            border: "none",
            borderRadius: 14,
            padding: "7px 2px",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
            color: active ? C.primary : C.inkSoft,
            cursor: "pointer",
            transition: "all 0.18s ease",
          }}>
            <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
            <span style={{ fontSize: 10.5, fontWeight: active ? 700 : 500 }}>{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ================= FINANCIAL CALCULATIONS ================= */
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
    totalCharge, received, pendingReceivable: Math.max(0, totalCharge - received),
    surveyorExpense, surveyorPaid, surveyorPending: Math.max(0, surveyorExpense - surveyorPaid),
    profit: totalCharge - surveyorExpense,
  };
}
function surveyorTotals(data, surveyorId) {
  const asgs = (data.assignments || []).filter((a) => a.surveyorId === surveyorId);
  const totalPayable = asgs.reduce((s, a) => s + (Number(a.payable) || 0), 0);
  const totalPaid = asgs.reduce((s, a) => s + (Number(a.paid) || 0) + (Number(a.advance) || 0), 0);
  return { assignments: asgs.length, totalPayable, totalPaid, pending: Math.max(0, totalPayable - totalPaid) };
}
function hsTotals(data, hsId) {
  const cons = (data.consignments || []).filter((c) => c.headSurveyorId === hsId);
  let totalAmount = 0, received = 0, surveyorExpense = 0;
  cons.forEach((c) => {
    const t = consignmentTotals(data, c);
    totalAmount += t.totalCharge; received += t.received; surveyorExpense += t.surveyorExpense;
  });
  return { count: cons.length, totalAmount, received, pending: Math.max(0, totalAmount - received), surveyorExpense, profit: totalAmount - surveyorExpense };
}

/* ================= DASHBOARD SCREEN ================= */
function Dashboard({ ctx }) {
  const { data, setModal, C, t } = ctx;
  const today = todayStr();
  const todaysConsignments = (data.consignments || []).filter((c) => (c.receivedDate || "").slice(0, 10) === today);
  const todaysVisits = (data.assignments || []).flatMap((a) => (a.visits || []).filter((v) => (v.date || "").slice(0, 10) === today).map((v) => ({ ...v, assignment: a })));
  const todaysIncome = (data.hsPayments || []).filter((p) => (p.date || "").slice(0, 10) === today).reduce((s, p) => s + (Number(p.amount) || 0), 0);

  let totalAmount = 0, received = 0, surveyorExpense = 0, surveyorPaid = 0, activeCount = 0;
  (data.consignments || []).forEach((c) => {
    const t = consignmentTotals(data, c);
    totalAmount += t.totalCharge; received += t.received; surveyorExpense += t.surveyorExpense; surveyorPaid += t.surveyorPaid;
    if (c.status !== "Closed" && c.status !== "Completed") activeCount++;
  });
  const totalProfit = totalAmount - surveyorExpense;
  const pendingCollection = Math.max(0, totalAmount - received);
  const pendingSurveyor = Math.max(0, surveyorExpense - surveyorPaid);
  const collectionRate = totalAmount > 0 ? Math.round((received / totalAmount) * 100) : 0;
  const settlementRate = surveyorExpense > 0 ? Math.round((surveyorPaid / surveyorExpense) * 100) : 0;
  const profitMarginPct = totalAmount > 0 ? Math.round((totalProfit / totalAmount) * 100) : 0;

  const totalJobs = (data.consignments || []).length;
  const completedJobs = (data.consignments || []).filter(c => c.status === "Completed" || c.status === "Closed").length;
  const completionRate = totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 0;
  const radius = 32;
  const circ = 2 * Math.PI * radius;
  const strokeDashoffset = circ - (circ * completionRate) / 100;

  const hsRanked = (data.headSurveyors || []).map((hs) => ({ hs, t: hsTotals(data, hs.id) })).sort((a, b) => b.t.totalAmount - a.t.totalAmount);

  const firstName = ctx.user?.name ? ctx.user.name.split(" ")[0] : "Surveyor";

  return (
    <>
      <TopBar title={t.appTitle} ctx={ctx} right={
        <button onClick={() => setModal("newConsignment")} style={{ ...iconBtnStyle, color: C.ink }}><Plus size={24} /></button>
      } />
      <div style={{ padding: "18px 18px 24px" }}>
        {/* User Greeting Bar (Inspired by Screen 2) */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: C.ink, letterSpacing: -0.4 }}>
            Good day, {firstName} 👋
          </div>
          <div style={{ fontSize: 13, color: C.inkSoft, marginTop: 2 }}>
            Here's what's happening with operations today.
          </div>
        </div>

        {/* Operations Progress Card (Screen 2 'Daily Progress' Style) */}
        <div style={{
          background: C.card,
          border: `1px solid ${C.line}`,
          borderRadius: 22,
          padding: "20px 18px 18px",
          boxShadow: C.cardShadow,
          marginBottom: 20,
        }}>
          {/* Progress Ring & Subtitle */}
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 18 }}>
            <div style={{ position: "relative", width: 76, height: 76, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="76" height="76" viewBox="0 0 76 76" style={{ transform: "rotate(-90deg)" }}>
                <defs>
                  <linearGradient id="opProgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#6366F1" />
                    <stop offset="100%" stopColor="#4F46E5" />
                  </linearGradient>
                </defs>
                <circle cx="38" cy="38" r={radius} fill="none" stroke={C.isDark ? "#283548" : "#EEF2FF"} strokeWidth="6.5" />
                <circle
                  cx="38" cy="38" r={radius} fill="none" stroke="url(#opProgGrad)" strokeWidth="6.5"
                  strokeDasharray={circ} strokeDashoffset={strokeDashoffset} strokeLinecap="round"
                  style={{ transition: "stroke-dashoffset 0.6s ease" }}
                />
              </svg>
              <div style={{ position: "absolute", fontSize: 16, fontWeight: 800, color: C.ink, letterSpacing: -0.5 }}>
                {completionRate}%
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15.5, fontWeight: 800, color: C.ink }}>
                Operations Progress
              </div>
              <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 2, fontWeight: 500 }}>
                {completedJobs} of {totalJobs} jobs completed
              </div>
              <div style={{ fontSize: 12, color: C.primary, marginTop: 4, fontWeight: 600 }}>
                {activeCount > 0 ? "Keep going! Field work active." : (totalJobs > 0 ? "All jobs up to date!" : "Tap + New Job to get started")}
              </div>
            </div>
          </div>

          {/* 4 Mini Stat Boxes in 2x2 Grid (Pastel Square Containers) */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {/* 1. Total Jobs */}
            <div style={{
              background: C.paper, borderRadius: 14, padding: "11px 12px",
              border: `1px solid ${C.line}`, display: "flex", alignItems: "center", gap: 10,
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: 10, background: "#EFF6FF", color: "#3B82F6",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}>
                <FileText size={18} strokeWidth={2.2} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: C.ink }}>{totalJobs}</div>
                <div style={{ fontSize: 11, color: C.inkSoft, fontWeight: 500 }}>Total Jobs</div>
              </div>
            </div>

            {/* 2. Active Jobs */}
            <div style={{
              background: C.paper, borderRadius: 14, padding: "11px 12px",
              border: `1px solid ${C.line}`, display: "flex", alignItems: "center", gap: 10,
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: 10, background: "#EEF2FF", color: "#6366F1",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}>
                <Clock size={18} strokeWidth={2.2} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: C.ink }}>{activeCount}</div>
                <div style={{ fontSize: 11, color: C.inkSoft, fontWeight: 500 }}>Active Jobs</div>
              </div>
            </div>

            {/* 3. Completed Jobs */}
            <div style={{
              background: C.paper, borderRadius: 14, padding: "11px 12px",
              border: `1px solid ${C.line}`, display: "flex", alignItems: "center", gap: 10,
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: 10, background: "#ECFDF5", color: "#10B981",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}>
                <Check size={18} strokeWidth={2.4} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: C.ink }}>{completedJobs}</div>
                <div style={{ fontSize: 11, color: C.inkSoft, fontWeight: 500 }}>Completed</div>
              </div>
            </div>

            {/* 4. Pending Collections */}
            <div style={{
              background: C.paper, borderRadius: 14, padding: "11px 12px",
              border: `1px solid ${C.line}`, display: "flex", alignItems: "center", gap: 10,
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: 10, background: "#FFFBEB", color: "#D97706",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}>
                <IndianRupee size={17} strokeWidth={2.4} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: C.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {inr(pendingCollection)}
                </div>
                <div style={{ fontSize: 11, color: C.inkSoft, fontWeight: 500 }}>Pending Fee</div>
              </div>
            </div>
          </div>
        </div>

        {/* Today's Activity Bar */}
        <div style={{ fontSize: 12, color: C.inkSoft, marginBottom: 10, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase" }}>
          TODAY · {fmtDate(today)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 20 }}>
          <StatBox label="New Today" value={todaysConsignments.length} icon={FileText} color={C.primary} C={C} />
          <StatBox label="Visits Today" value={todaysVisits.length} icon={Calendar} color={C.purple} C={C} />
          <StatBox label="Received Today" value={inr(todaysIncome)} icon={IndianRupee} color={C.green} C={C} />
          <StatBox label="Active In Field" value={activeCount} icon={Clock} color={C.ochre} C={C} />
        </div>

        {/* Overall Financial Summary (PayFlow-Inspired Design) */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: C.inkSoft, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase" }}>
              {t.financialOverview}
            </div>
            <span style={{
              fontSize: 11, fontWeight: 700,
              color: C.primary, background: C.isDark ? "rgba(99, 102, 241, 0.15)" : "#EEF2FF",
              padding: "3px 9px", borderRadius: 9999
            }}>
              Real-time
            </span>
          </div>

          {/* Top 3 Summary Cards (PayFlow style: Income / Expense / Net) */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
            gap: 10,
            marginBottom: 12,
          }}>
            {/* 1. Total Revenue */}
            <div style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 18,
              padding: "15px 14px",
              boxShadow: C.cardShadow,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: C.inkSoft }}>{t.totalRevenue}</span>
                <div style={{
                  width: 28, height: 28, borderRadius: 9,
                  background: C.isDark ? "rgba(99, 102, 241, 0.15)" : "#EEF2FF",
                  color: C.primary, display: "flex", alignItems: "center", justifyContent: "center"
                }}>
                  <IndianRupee size={15} strokeWidth={2.4} />
                </div>
              </div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800, color: C.ink, letterSpacing: -0.4 }}>
                  {inr(totalAmount)}
                </div>
                <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 4, display: "flex", alignItems: "center", gap: 3 }}>
                  <span style={{ color: C.green, fontWeight: 700 }}>↑ {inr(received)}</span>
                  <span>cleared</span>
                </div>
              </div>
            </div>

            {/* 2. Surveyor Payouts */}
            <div style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 18,
              padding: "15px 14px",
              boxShadow: C.cardShadow,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: C.inkSoft }}>{t.surveyorExpenses}</span>
                <div style={{
                  width: 28, height: 28, borderRadius: 9,
                  background: C.isDark ? "rgba(139, 92, 246, 0.15)" : "#F5F3FF",
                  color: C.purple, display: "flex", alignItems: "center", justifyContent: "center"
                }}>
                  <Users size={15} strokeWidth={2.2} />
                </div>
              </div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800, color: C.ink, letterSpacing: -0.4 }}>
                  {inr(surveyorExpense)}
                </div>
                <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 4, display: "flex", alignItems: "center", gap: 3 }}>
                  <span style={{ color: C.purple, fontWeight: 700 }}>● {inr(surveyorPaid)}</span>
                  <span>paid out</span>
                </div>
              </div>
            </div>

            {/* 3. Net Profit */}
            <div style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 18,
              padding: "15px 14px",
              boxShadow: C.cardShadow,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: C.inkSoft }}>{t.netProfit}</span>
                <div style={{
                  width: 28, height: 28, borderRadius: 9,
                  background: totalProfit >= 0
                    ? (C.isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5")
                    : (C.isDark ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2"),
                  color: totalProfit >= 0 ? C.green : C.red,
                  display: "flex", alignItems: "center", justifyContent: "center"
                }}>
                  {totalProfit >= 0 ? <TrendingUp size={15} strokeWidth={2.4} /> : <TrendingDown size={15} strokeWidth={2.4} />}
                </div>
              </div>
              <div>
                <div style={{
                  fontSize: 18,
                  fontWeight: 800,
                  color: totalProfit >= 0 ? C.green : C.red,
                  letterSpacing: -0.4
                }}>
                  {inr(totalProfit)}
                </div>
                <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 4, display: "flex", alignItems: "center", gap: 3 }}>
                  <span style={{ color: totalProfit >= 0 ? C.green : C.red, fontWeight: 700 }}>
                    {profitMarginPct}% margin
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Cash Flow Progress & Settlement (PayFlow 'Earnings / Daily Limit' visual breakdown) */}
          <div style={{
            background: C.card,
            border: `1px solid ${C.line}`,
            borderRadius: 20,
            padding: "16px 18px",
            boxShadow: C.cardShadow,
            marginBottom: 12,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: C.ink }}>Cash Flow & Settlement Flow</div>
                <div style={{ fontSize: 11.5, color: C.inkSoft, marginTop: 1 }}>Realization vs field liability</div>
              </div>
              <div style={{
                fontSize: 11, fontWeight: 700,
                color: C.inkSoft, background: C.paperDim,
                padding: "4px 8px", borderRadius: 8
              }}>
                Overview
              </div>
            </div>

            {/* 1. Client Collection Progress */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: C.ink }}>Client Collections</span>
                <span style={{ fontSize: 12, color: C.inkSoft }}>
                  <b style={{ color: C.green }}>{inr(received)}</b> of {inr(totalAmount)} ({collectionRate}%)
                </span>
              </div>
              <div style={{
                height: 8, width: "100%", background: C.paperDim,
                borderRadius: 9999, overflow: "hidden", display: "flex"
              }}>
                <div style={{
                  width: `${collectionRate}%`,
                  background: "linear-gradient(90deg, #10B981 0%, #059669 100%)",
                  borderRadius: 9999,
                  transition: "width 0.5s ease"
                }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginTop: 5 }}>
                <span style={{ color: C.green, fontWeight: 600 }}>● Received: {inr(received)}</span>
                <span style={{ color: pendingCollection > 0 ? C.red : C.inkSoft, fontWeight: 600 }}>
                  ● Pending: {inr(pendingCollection)}
                </span>
              </div>
            </div>

            <div style={{ height: 1, background: C.line, margin: "12px 0" }} />

            {/* 2. Surveyor Settlement Progress */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: C.ink }}>Surveyor Payouts</span>
                <span style={{ fontSize: 12, color: C.inkSoft }}>
                  <b style={{ color: C.primary }}>{inr(surveyorPaid)}</b> of {inr(surveyorExpense)} ({settlementRate}%)
                </span>
              </div>
              <div style={{
                height: 8, width: "100%", background: C.paperDim,
                borderRadius: 9999, overflow: "hidden", display: "flex"
              }}>
                <div style={{
                  width: `${settlementRate}%`,
                  background: "linear-gradient(90deg, #6366F1 0%, #4F46E5 100%)",
                  borderRadius: 9999,
                  transition: "width 0.5s ease"
                }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginTop: 5 }}>
                <span style={{ color: C.primary, fontWeight: 600 }}>● Paid: {inr(surveyorPaid)}</span>
                <span style={{ color: pendingSurveyor > 0 ? C.red : C.inkSoft, fontWeight: 600 }}>
                  ● Due: {inr(pendingSurveyor)}
                </span>
              </div>
            </div>
          </div>

          {/* 4 Detailed Breakdown Cards (Responsive 2-column mobile grid) */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 10,
          }}>
            {/* Card 1: Received from Clients */}
            <div style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 16,
              padding: "13px 14px",
              boxShadow: C.cardShadow,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: C.inkSoft }}>Received from Clients</span>
                <span style={{
                  fontSize: 10, fontWeight: 700, color: "#10B981",
                  background: C.isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5",
                  padding: "2px 6px", borderRadius: 9999
                }}>
                  Received
                </span>
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: C.green }}>
                {inr(received)}
              </div>
              <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 2 }}>
                Client collections
              </div>
            </div>

            {/* Card 2: Pending Collection */}
            <div style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 16,
              padding: "13px 14px",
              boxShadow: C.cardShadow,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: C.inkSoft }}>Pending Collection</span>
                <span style={{
                  fontSize: 10, fontWeight: 700,
                  color: pendingCollection > 0 ? "#EF4444" : "#10B981",
                  background: pendingCollection > 0
                    ? (C.isDark ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2")
                    : (C.isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5"),
                  padding: "2px 6px", borderRadius: 9999
                }}>
                  {pendingCollection > 0 ? "Pending" : "Cleared"}
                </span>
              </div>
              <div style={{
                fontSize: 16, fontWeight: 800,
                color: pendingCollection > 0 ? C.red : C.green
              }}>
                {inr(pendingCollection)}
              </div>
              <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 2 }}>
                Awaiting client payment
              </div>
            </div>

            {/* Card 3: Paid to Surveyors */}
            <div style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 16,
              padding: "13px 14px",
              boxShadow: C.cardShadow,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: C.inkSoft }}>Paid to Surveyors</span>
                <span style={{
                  fontSize: 10, fontWeight: 700, color: C.primary,
                  background: C.primarySoft, padding: "2px 6px", borderRadius: 9999
                }}>
                  Disbursed
                </span>
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: C.ink }}>
                {inr(surveyorPaid)}
              </div>
              <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 2 }}>
                Advances & settlements
              </div>
            </div>

            {/* Card 4: Pending to Surveyors */}
            <div style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 16,
              padding: "13px 14px",
              boxShadow: C.cardShadow,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: C.inkSoft }}>Pending to Surveyors</span>
                <span style={{
                  fontSize: 10, fontWeight: 700,
                  color: pendingSurveyor > 0 ? "#EF4444" : "#10B981",
                  background: pendingSurveyor > 0
                    ? (C.isDark ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2")
                    : (C.isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5"),
                  padding: "2px 6px", borderRadius: 9999
                }}>
                  {pendingSurveyor > 0 ? "Due" : "Cleared"}
                </span>
              </div>
              <div style={{
                fontSize: 16, fontWeight: 800,
                color: pendingSurveyor > 0 ? C.red : C.green
              }}>
                {inr(pendingSurveyor)}
              </div>
              <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 2 }}>
                Outstanding dues
              </div>
            </div>
          </div>
        </div>

        {/* Company-Wise Summary */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <div style={{ fontSize: 12, color: C.inkSoft, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase" }}>
            CLIENT COMPANIES
          </div>
        </div>
        {hsRanked.length === 0 ? (
          <div style={{ fontSize: 13, color: C.inkSoft, marginBottom: 20 }}>No head surveyor companies added yet.</div>
        ) : hsRanked.slice(0, 5).map(({ hs, t: totals }) => (
          <Card key={hs.id} C={C} onClick={() => ctx.setDetail({ type: "headSurveyor", id: hs.id })}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>{hs.name}</div>
              <ChevronRight size={16} color={C.inkSoft} />
            </div>
            <div style={{ display: "flex", gap: 14, marginTop: 6, fontSize: 12, color: C.inkSoft }}>
              <span>{totals.count} jobs</span>
              <span style={{ color: C.green }}>Profit {inr(totals.profit)}</span>
              <span style={{ color: totals.pending > 0 ? C.red : C.green }}>Pending {inr(totals.pending)}</span>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

function StatBox({ label, value, icon, color, C }) {
  const Icon = icon;
  const accentColor = color || C.primary;
  return (
    <div style={{
      background: C.card,
      border: `1px solid ${C.line}`,
      borderRadius: 18,
      padding: "14px 14px",
      boxShadow: C.cardShadow,
      display: "flex",
      alignItems: "center",
      gap: 12,
    }}>
      <div style={{
        width: 40,
        height: 40,
        borderRadius: 12,
        background: C.isDark ? "rgba(255, 255, 255, 0.06)" : (color ? `${color}14` : C.primarySoft),
        color: accentColor,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}>
        <Icon size={20} color={accentColor} strokeWidth={2.2} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 16.5, fontWeight: 800, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {value}
        </div>
        <div style={{ fontSize: 11.5, color: C.inkSoft, marginTop: 1, fontWeight: 500 }}>{label}</div>
      </div>
    </div>
  );
}

function Row({ label, value, valueColor, bold, C }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 13.5 }}>
      <span style={{ color: C?.inkSoft || "#64748B" }}>{label}</span>
      <span style={{ fontWeight: bold ? 700 : 600, color: valueColor || (C?.ink || "#0F172A") }}>{value}</span>
    </div>
  );
}

/* ================= CONSIGNMENTS LIST SCREEN ================= */
function ConsignmentsList({ ctx }) {
  const { data, setModal, C, t } = ctx;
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
      <TopBar title={t.jobs} ctx={ctx} right={
        <button onClick={() => setModal("newConsignment")} style={{ ...iconBtnStyle, color: C.ink }}><Plus size={24} /></button>
      } />
      <div style={{ padding: "14px 16px 0" }}>
        <input
          placeholder="Search ref no, location, insured, company…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ ...inputStyle(C), marginBottom: 10 }}
        />
        <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 10 }}>
          <FilterChip active={!statusFilter} onClick={() => setStatusFilter("")} C={C}>All</FilterChip>
          {STATUSES.map((s) => (
            <FilterChip key={s} active={statusFilter === s} onClick={() => setStatusFilter(s)} C={C}>{s}</FilterChip>
          ))}
        </div>
      </div>
      <div style={{ padding: "0 16px" }}>
        {filtered.length === 0 ? (
          <EmptyState icon={FileText} text={t.noJobsYet} sub={t.tapPlusToAdd} C={C} />
        ) : filtered.map((c) => <ConsignmentCard key={c.id} c={c} ctx={ctx} />)}
      </div>
    </>
  );
}

function FilterChip({ active, onClick, children, C }) {
  return (
    <button onClick={onClick} style={{
      whiteSpace: "nowrap", padding: "7px 16px", borderRadius: 9999, fontSize: 12, fontWeight: 700,
      border: `1.5px solid ${active ? "transparent" : C.line}`,
      background: active ? (C.primaryGradient || "linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)") : C.card,
      color: active ? "#ffffff" : C.inkSoft,
      boxShadow: active ? "0 4px 12px rgba(79, 70, 229, 0.25)" : "none",
      cursor: "pointer",
      transition: "all 0.15s ease",
    }}>{children}</button>
  );
}

function ConsignmentCard({ c, ctx }) {
  const { data, reloadData, setDetail, C } = ctx;
  const hs = (data.headSurveyors || []).find((h) => h.id === c.headSurveyorId);
  const totals = consignmentTotals(data, c);

  const isCompleted = c.status === "Completed";

  const handleQuickComplete = async (e) => {
    e.stopPropagation();
    if (isCompleted) return;
    const jobTitle = c.refId ? `"${c.refId}"` : "this job";
    if (window.confirm(`Mark ${jobTitle} as Completed?`)) {
      await saveConsignment({ ...c, status: "Completed" });
      await reloadData();
    }
  };

  const handleStatusChange = async (e) => {
    e.stopPropagation();
    const newStatus = e.target.value;
    if (newStatus && newStatus !== c.status) {
      await saveConsignment({ ...c, status: newStatus });
      await reloadData();
    }
  };

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (window.confirm(`Delete consignment "${c.refId || 'this job'}"? All visits and payments will be removed.`)) {
      await deleteConsignment(c.id);
      await reloadData();
    }
  };

  return (
    <Card C={C} onClick={() => ctx.setDetail({ type: "consignment", id: c.id })}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{
              width: 8, height: 8, borderRadius: 4,
              background: STATUS_COLOR[c.status] || C.accent,
            }} />
            <div style={{ fontWeight: 800, fontSize: 15, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {c.refId || "No ref no."}
            </div>
          </div>
          <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {hs?.name || "No client company"}
          </div>
        </div>

        {/* Quick Progress / Status changer directly on card + Delete button */}
        <div onClick={(e) => e.stopPropagation()} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {/* Quick-Complete Check-Circle Button */}
          <button
            onClick={handleQuickComplete}
            disabled={isCompleted}
            title={isCompleted ? "Job already completed" : "Mark job as completed"}
            aria-label={isCompleted ? "Job already completed" : "Mark job as completed"}
            data-testid={`quick-complete-${c.id}`}
            style={{
              background: isCompleted
                ? (C.isDark ? "rgba(16, 185, 129, 0.08)" : "#ECFDF5")
                : (C.isDark ? "rgba(16, 185, 129, 0.16)" : "#ECFDF5"),
              border: `1.5px solid ${isCompleted ? (C.isDark ? "rgba(16, 185, 129, 0.2)" : "#D1FAE5") : "#10B981"}`,
              color: "#10B981",
              padding: "4px 6px",
              cursor: isCompleted ? "default" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 9999,
              opacity: isCompleted ? 0.45 : 1,
              transition: "all 0.15s ease",
            }}
          >
            <CheckCircle2 size={15} strokeWidth={isCompleted ? 2 : 2.4} />
          </button>

          <select
            value={c.status || "New"}
            onChange={handleStatusChange}
            style={{
              padding: "4px 10px",
              borderRadius: 9999,
              fontSize: 11.5,
              fontWeight: 700,
              border: `1.5px solid ${STATUS_COLOR[c.status] || C.line}`,
              background: C.isDark ? "rgba(255, 255, 255, 0.05)" : "#F1F5F9",
              color: STATUS_COLOR[c.status] || C.ink,
              cursor: "pointer",
              outline: "none",
            }}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <button
            onClick={handleDelete}
            title="Delete Job"
            style={{
              background: "none",
              border: "none",
              color: C.inkSoft,
              padding: 5,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 8,
            }}
          >
            <Trash2 size={15} color={C.red} />
          </button>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 10, fontSize: 12.5, color: C.inkSoft }}>
        <MapPin size={13} color={C.accent} />
        <span>{c.location || "—"}{c.state ? `, ${c.state}` : ""}</span>
      </div>

      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 12,
        paddingTop: 10,
        borderTop: `1px solid ${C.line}`,
        fontSize: 13,
      }}>
        <span>Fee: <b>{inr(totals.totalCharge)}</b></span>
        <span style={{ color: totals.profit >= 0 ? C.green : C.red, fontWeight: 700 }}>
          Profit: <b>{inr(totals.profit)}</b>
        </span>
      </div>
    </Card>
  );
}

/* ================= CONSIGNMENT FORM (WITH INLINE RATES, SURVEYOR ASSIGNMENT & PROFIT) ================= */
function ConsignmentForm({ ctx, editId, onClose }) {
  const { data, reloadData, C, t } = ctx;
  const existing = editId ? data.consignments.find((c) => c.id === editId) : null;
  const existingAsg = existing ? (data.assignments || []).find((a) => a.consignmentId === existing.id) : null;

  const [f, setF] = useState(existing ? {
    ...existing,
    surveyorId: existingAsg?.surveyorId || "",
    surveyorPayable: existingAsg?.payable || "",
  } : {
    refId: "", receivedDate: todayStr(), headSurveyorId: "", product: "", location: "",
    state: "", insuredName: "", contactPerson: "", contactNumber: "", agreedCharge: "",
    status: "New", remarks: "", custom: "", surveyorId: "", surveyorPayable: "",
  });

  const [showAddCompany, setShowAddCompany] = useState(false);
  const [newCompName, setNewCompName] = useState("");
  const [newCompContact, setNewCompContact] = useState("");
  const [newCompMobile, setNewCompMobile] = useState("");
  const [newCompLocation, setNewCompLocation] = useState("");

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const handleQuickAddCompany = async () => {
    if (!newCompName.trim()) return;
    const newComp = await saveCompany({
      name: newCompName.trim(),
      contactPerson: newCompContact.trim(),
      mobile: newCompMobile.trim(),
      officeLocation: newCompLocation.trim(),
    });
    await reloadData();
    setF((prev) => ({ ...prev, headSurveyorId: newComp.id }));
    setShowAddCompany(false);
    setNewCompName("");
    setNewCompContact("");
    setNewCompMobile("");
    setNewCompLocation("");
  };

  const save = async () => {
    const saved = await saveConsignment({
      id: editId,
      refId: f.refId,
      receivedDate: f.receivedDate,
      headSurveyorId: f.headSurveyorId,
      product: f.product,
      location: f.location,
      state: f.state,
      insuredName: f.insuredName,
      contactPerson: f.contactPerson,
      contactNumber: f.contactNumber,
      agreedCharge: f.agreedCharge,
      status: f.status,
      remarks: f.remarks,
      custom: f.custom,
    });

    // Auto record / sync surveyor assignment and payout
    if (f.surveyorId || Number(f.surveyorPayable) > 0) {
      const currentAsg = (data.assignments || []).find((a) => a.consignmentId === saved.id);
      await saveAssignment({
        ...(currentAsg || {}),
        consignmentId: saved.id,
        surveyorId: f.surveyorId || currentAsg?.surveyorId || null,
        payable: Number(f.surveyorPayable) || 0,
        paid: currentAsg?.paid || 0,
        advance: currentAsg?.advance || 0,
        status: currentAsg?.status || (f.surveyorId ? "Assigned" : "New"),
      });
    }

    await reloadData();
    onClose();
  };

  const clientCharge = Number(f.agreedCharge) || 0;
  const surveyorCharge = Number(f.surveyorPayable) || 0;
  const netMargin = clientCharge - surveyorCharge;

  return (
    <Sheet title={existing ? "Edit Consignment" : "New Consignment"} onClose={onClose} C={C}>
      {/* 1. Client Company Field + Quick Add Button */}
      <Field
        label={t.company}
        C={C}
        rightAction={
          <button
            type="button"
            onClick={() => setShowAddCompany(!showAddCompany)}
            style={{
              background: "none",
              border: "none",
              color: C.navy,
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              padding: 0,
              display: "flex",
              alignItems: "center",
              gap: 3,
            }}
          >
            <Plus size={14} /> {showAddCompany ? "Cancel" : "Add Company"}
          </button>
        }
      >
        <select style={inputStyle(C)} value={f.headSurveyorId} onChange={set("headSurveyorId")}>
          <option value="">Select client company</option>
          {(data.headSurveyors || []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </select>
      </Field>

      {/* Inline Quick Add Client Company Form */}
      {showAddCompany && (
        <div style={{
          background: C.paperDim,
          border: `1.5px solid ${C.navy}`,
          borderRadius: 12,
          padding: 14,
          marginBottom: 16,
        }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, color: C.ink, marginBottom: 8 }}>
            Add New Client Company
          </div>
          <input
            style={{ ...inputStyle(C), marginBottom: 8 }}
            value={newCompName}
            onChange={(e) => setNewCompName(e.target.value)}
            placeholder="Company Name *"
          />
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 6 }}>
            <ContactPickerBtn
              onContactSelected={({ name, phoneNumber }) => {
                if (name) setNewCompContact(name);
                if (phoneNumber) setNewCompMobile(phoneNumber);
              }}
              C={C}
              label="Choose from Contacts"
            />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
            <input
              style={inputStyle(C)}
              value={newCompContact}
              onChange={(e) => setNewCompContact(e.target.value)}
              placeholder="Contact Person"
            />
            <input
              style={inputStyle(C)}
              value={newCompMobile}
              onChange={(e) => setNewCompMobile(e.target.value)}
              placeholder="Mobile Number"
            />
          </div>
          <input
            style={{ ...inputStyle(C), marginBottom: 10 }}
            value={newCompLocation}
            onChange={(e) => setNewCompLocation(e.target.value)}
            placeholder="Office Location / City"
          />
          <div style={{ display: "flex", gap: 8 }}>
            <PrimaryBtn onClick={handleQuickAddCompany} C={C} style={{ padding: "8px 12px", fontSize: 13, flex: 1 }}>
              Save & Select Company
            </PrimaryBtn>
            <GhostBtn onClick={() => setShowAddCompany(false)} C={C} style={{ padding: "8px 12px", fontSize: 13 }}>
              Cancel
            </GhostBtn>
          </div>
        </div>
      )}

      {/* 2. Rates & Surveyor Section immediately under Company */}
      <div style={{
        background: C.paperDim,
        borderRadius: 12,
        padding: "14px 14px 4px",
        marginBottom: 16,
        border: `1px solid ${C.line}`,
      }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: C.inkSoft, marginBottom: 10, letterSpacing: 0.3 }}>
          FINANCIAL RATES & PROFIT
        </div>

        {/* Consignment Rate from Company */}
        <Field label="Consignment Rate (₹)" required C={C}>
          <input
            type="number"
            style={inputStyle(C)}
            value={f.agreedCharge}
            onChange={set("agreedCharge")}
            placeholder="0"
          />
        </Field>

        {/* Surveyor Assignment */}
        <Field label="Assigned Surveyor" C={C}>
          <select style={inputStyle(C)} value={f.surveyorId} onChange={set("surveyorId")}>
            <option value="">Select surveyor</option>
            {(data.surveyors || []).map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.city || 'Surveyor'})</option>
            ))}
          </select>
        </Field>

        {/* Surveyor Charge / Payout */}
        <Field label="Surveyor Payout (₹)" C={C}>
          <input
            type="number"
            style={inputStyle(C)}
            value={f.surveyorPayable}
            onChange={set("surveyorPayable")}
            placeholder="0"
          />
        </Field>

        {/* Live Calculation: Itne me liya - Itne me karaya = Itna bacha */}
        <div style={{
          background: C.card,
          border: `1.5px solid ${netMargin >= 0 ? C.green : C.red}`,
          borderRadius: 10,
          padding: "10px 12px",
          marginBottom: 12,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: C.inkSoft, marginBottom: 4 }}>
            <span>Company Rate: <b>{inr(clientCharge)}</b></span>
            <span>Surveyor Fee: <b>{inr(surveyorCharge)}</b></span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13.5, fontWeight: 700 }}>
            <span style={{ color: C.ink }}>Net Consignment Profit:</span>
            <span style={{ color: netMargin >= 0 ? C.green : C.red, fontSize: 15 }}>
              {inr(netMargin)}
            </span>
          </div>
        </div>
      </div>

      {/* 3. General Consignment Details */}
      <Field label={t.refId} C={C}>
        <input style={inputStyle(C)} value={f.refId} onChange={set("refId")} placeholder="Job / Ref ID" />
      </Field>

      <Field label={t.receivedDate} C={C}>
        <TypeableDateInput
          value={f.receivedDate}
          onChange={set("receivedDate")}
          C={C}
          placeholder="YYYY-MM-DD"
        />
      </Field>

      <Field label={t.product} C={C}>
        <input style={inputStyle(C)} value={f.product} onChange={set("product")} placeholder="Fire, Marine, Engineering, Motor..." />
      </Field>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Field label={t.location} C={C}>
          <input style={inputStyle(C)} value={f.location} onChange={set("location")} placeholder="City / Area" />
        </Field>
        <Field label={t.state} C={C}>
          <input style={inputStyle(C)} value={f.state} onChange={set("state")} placeholder="State" />
        </Field>
      </div>

      <Field label={t.insuredName} C={C}>
        <input style={inputStyle(C)} value={f.insuredName} onChange={set("insuredName")} placeholder="Insured Person / Firm Name" />
      </Field>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Field label={t.contactPerson} C={C}>
          <input style={inputStyle(C)} value={f.contactPerson} onChange={set("contactPerson")} placeholder="Contact Person" />
        </Field>
        <Field label={t.contactNumber} C={C}>
          <input style={inputStyle(C)} value={f.contactNumber} onChange={set("contactNumber")} placeholder="Contact Number" />
        </Field>
      </div>

      <Field label={t.status} C={C}>
        <select style={inputStyle(C)} value={f.status} onChange={set("status")}>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </Field>

      {/* Remarks with Voice-to-Text Mic */}
      <Field
        label={t.remarks}
        C={C}
        rightAction={
          <VoiceMicBtn
            onTranscript={(txt) => setF((prev) => ({ ...prev, remarks: (prev.remarks ? prev.remarks + " " : "") + txt }))}
          />
        }
      >
        <textarea
          style={textareaStyle(C)}
          value={f.remarks}
          onChange={set("remarks")}
          placeholder="Speak or type observations, damaged items, etc."
        />
      </Field>

      {/* Custom notes with Voice Mic */}
      <Field
        label={t.customNotes}
        C={C}
        rightAction={
          <VoiceMicBtn
            onTranscript={(txt) => setF((prev) => ({ ...prev, custom: (prev.custom ? prev.custom + " " : "") + txt }))}
          />
        }
      >
        <textarea style={textareaStyle(C)} value={f.custom} onChange={set("custom")} placeholder="Policy no, vehicle number, or special notes" />
      </Field>

      <PrimaryBtn onClick={save} C={C}>{existing ? t.saveChanges : t.createJob}</PrimaryBtn>
    </Sheet>
  );
}

/* ================= SURVEYORS DIRECTORY ================= */
function SurveyorsList({ ctx }) {
  const { data, setModal, C, t } = ctx;
  const [q, setQ] = useState("");
  const filtered = (data.surveyors || []).filter((s) => {
    if (!q) return true;
    return [s.name, s.city, s.state, s.mobile, s.experience].join(" ").toLowerCase().includes(q.toLowerCase());
  });

  return (
    <>
      <TopBar title={t.surveyors} ctx={ctx} right={
        <button onClick={() => setModal("newSurveyor")} style={{ ...iconBtnStyle, color: C.ink }}><Plus size={24} /></button>
      } />
      <div style={{ padding: "14px 16px 0" }}>
        <input placeholder="Search surveyor name, city, phone…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...inputStyle(C), marginBottom: 12 }} />
      </div>
      <div style={{ padding: "0 16px" }}>
        {filtered.length === 0 ? (
          <EmptyState icon={Users} text="No surveyors added yet" sub="Tap + to add a surveyor to your directory" C={C} />
        ) : filtered.map((s) => <SurveyorCard key={s.id} s={s} ctx={ctx} />)}
      </div>
    </>
  );
}

function SurveyorCard({ s, ctx }) {
  const { data, reloadData, C } = ctx;
  const totals = surveyorTotals(data, s.id);

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (window.confirm(`Delete surveyor "${s.name}"?`)) {
      await deleteSurveyor(s.id);
      await reloadData();
    }
  };

  const initials = (s.name || "S").split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();

  return (
    <Card C={C} onClick={() => ctx.setDetail({ type: "surveyor", id: s.id })}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 22,
            background: C.isDark ? "rgba(99, 102, 241, 0.16)" : "#EEF2FF",
            color: C.primary, fontWeight: 800, fontSize: 15,
            display: "flex", alignItems: "center", justifyContent: "center",
            flexShrink: 0,
          }}>
            {initials}
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: C.ink }}>{s.name}</div>
            <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 2 }}>
              {s.city}{s.state ? `, ${s.state}` : ""} {s.mobile ? `· ${s.mobile}` : ""}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDelete}
          title="Delete Surveyor"
          style={{
            background: "none",
            border: "none",
            color: C.inkSoft,
            padding: 5,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 8,
          }}
        >
          <Trash2 size={16} color={C.red} />
        </button>
      </div>
      <div style={{
        display: "flex", justifyContent: "space-between", marginTop: 12, paddingTop: 10,
        borderTop: `1px solid ${C.line}`, fontSize: 12.5
      }}>
        <span style={{ color: C.inkSoft }}>{totals.assignments} assignments</span>
        <span style={{ color: totals.pending > 0 ? C.red : C.green, fontWeight: 700 }}>
          Pending: <b>{inr(totals.pending)}</b>
        </span>
      </div>
    </Card>
  );
}

function SurveyorForm({ ctx, editId, onClose }) {
  const { data, reloadData, C, t } = ctx;
  const existing = editId ? data.surveyors.find((s) => s.id === editId) : null;
  const [f, setF] = useState(existing || {
    name: "", mobile: "", whatsapp: "", city: "", state: "", address: "",
    bankDetails: "", upiId: "", perVisitCharge: "", travelCharge: "",
    experience: "", availability: "", notes: "",
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const handleContactSelected = ({ name, phoneNumber }) => {
    setF((prev) => ({
      ...prev,
      name: name || prev.name,
      mobile: phoneNumber || prev.mobile,
      whatsapp: prev.whatsapp ? prev.whatsapp : phoneNumber,
    }));
  };

  const save = async () => {
    if (!f.name.trim()) return;
    await saveSurveyor({ ...f, id: editId });
    await reloadData();
    onClose();
  };

  return (
    <Sheet title={existing ? "Edit Surveyor" : "New Surveyor"} onClose={onClose} C={C}>
      <Field
        label={t.surveyorName}
        required
        C={C}
        rightAction={<ContactPickerBtn onContactSelected={handleContactSelected} C={C} label="Choose from Contacts" />}
      >
        <input style={inputStyle(C)} value={f.name} onChange={set("name")} placeholder="Full Name" />
      </Field>
      <Field label={t.mobileNumber} C={C}><input style={inputStyle(C)} value={f.mobile} onChange={set("mobile")} placeholder="Mobile Number" /></Field>
      <Field label={t.whatsappNumber} C={C}><input style={inputStyle(C)} value={f.whatsapp} onChange={set("whatsapp")} placeholder="WhatsApp Number" /></Field>
      <Field label={t.city} C={C}><input style={inputStyle(C)} value={f.city} onChange={set("city")} placeholder="City" /></Field>
      <Field label={t.state} C={C}><input style={inputStyle(C)} value={f.state} onChange={set("state")} placeholder="State" /></Field>
      <Field label={t.address} C={C}><textarea style={textareaStyle(C)} value={f.address} onChange={set("address")} placeholder="Full Address" /></Field>
      <Field label={t.bankDetails} C={C}><textarea style={textareaStyle(C)} value={f.bankDetails} onChange={set("bankDetails")} placeholder="Bank Name, A/C Number, IFSC Code" /></Field>
      <Field label={t.upiId} C={C}><input style={inputStyle(C)} value={f.upiId} onChange={set("upiId")} placeholder="UPI ID" /></Field>
      <Field label={t.perVisitCharge} C={C}><input type="number" style={inputStyle(C)} value={f.perVisitCharge} onChange={set("perVisitCharge")} placeholder="Per visit fee" /></Field>
      <Field label={t.travelCharge} C={C}><input type="number" style={inputStyle(C)} value={f.travelCharge} onChange={set("travelCharge")} placeholder="Travel allowance" /></Field>
      <Field label={t.experience} C={C}><input style={inputStyle(C)} value={f.experience} onChange={set("experience")} placeholder="Experience (years / domain)" /></Field>
      <Field label={t.availability} C={C}><input style={inputStyle(C)} value={f.availability} onChange={set("availability")} placeholder="Availability" /></Field>
      
      <Field
        label={t.notes}
        C={C}
        rightAction={
          <VoiceMicBtn
            onTranscript={(txt) => setF((prev) => ({ ...prev, notes: (prev.notes ? prev.notes + " " : "") + txt }))}
          />
        }
      >
        <textarea style={textareaStyle(C)} value={f.notes} onChange={set("notes")} placeholder="Special notes" />
      </Field>

      <PrimaryBtn onClick={save} C={C}>{existing ? t.saveChanges : t.addSurveyor}</PrimaryBtn>
    </Sheet>
  );
}

/* ================= CLIENT COMPANIES SCREEN ================= */
function HeadSurveyorsList({ ctx }) {
  const { data, reloadData, setModal, C, t } = ctx;
  const [q, setQ] = useState("");
  const filtered = (data.headSurveyors || []).filter((h) => !q || h.name.toLowerCase().includes(q.toLowerCase()));

  const handleDeleteCompany = async (e, h) => {
    e.stopPropagation();
    if (window.confirm(`Delete client company "${h.name}"? Associated consignments will be unlinked.`)) {
      await deleteCompany(h.id);
      await reloadData();
    }
  };

  return (
    <>
      <TopBar title={t.companies} ctx={ctx} right={
        <button onClick={() => setModal("newHeadSurveyor")} style={{ ...iconBtnStyle, color: C.ink }}><Plus size={24} /></button>
      } />
      <div style={{ padding: "14px 16px 0" }}>
        <input placeholder="Search company name…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...inputStyle(C), marginBottom: 12 }} />
      </div>
      <div style={{ padding: "0 16px" }}>
        {filtered.length === 0 ? (
          <EmptyState icon={Building2} text="No client companies added yet" sub="Tap + to add a head surveyor company" C={C} />
        ) : filtered.map((h) => {
          const totals = hsTotals(data, h.id);
          const initials = (h.name || "C").split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
          return (
            <Card key={h.id} C={C} onClick={() => ctx.setDetail({ type: "headSurveyor", id: h.id })}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 22,
                    background: C.isDark ? "rgba(245, 158, 11, 0.15)" : "#FFFBEB",
                    color: C.ochre, fontWeight: 800, fontSize: 15,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    flexShrink: 0,
                  }}>
                    {initials}
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15, color: C.ink }}>{h.name}</div>
                    <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 2 }}>{h.officeLocation || "Head Office"}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteCompany(e, h)}
                  title="Delete company"
                  style={{
                    background: "none",
                    border: "none",
                    color: C.inkSoft,
                    padding: 5,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 8,
                  }}
                >
                  <Trash2 size={16} color={C.red} />
                </button>
              </div>
              <div style={{
                display: "flex", justifyContent: "space-between", marginTop: 12, paddingTop: 10,
                borderTop: `1px solid ${C.line}`, fontSize: 12.5
              }}>
                <span style={{ color: C.inkSoft }}>{totals.count} jobs recorded</span>
                <span style={{ color: C.green, fontWeight: 700 }}>Profit: <b>{inr(totals.profit)}</b></span>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

function HeadSurveyorForm({ ctx, editId, onClose }) {
  const { data, reloadData, C, t } = ctx;
  const existing = editId ? data.headSurveyors.find((h) => h.id === editId) : null;
  const [f, setF] = useState(existing || {
    name: "", contactPerson: "", mobile: "", whatsapp: "", email: "",
    officeLocation: "", paymentTerms: "", notes: "",
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const handleContactSelected = ({ name, phoneNumber }) => {
    setF((prev) => ({
      ...prev,
      contactPerson: name || prev.contactPerson,
      mobile: phoneNumber || prev.mobile,
      whatsapp: prev.whatsapp ? prev.whatsapp : phoneNumber,
    }));
  };

  const save = async () => {
    if (!f.name.trim()) return;
    await saveCompany({ ...f, id: editId });
    await reloadData();
    onClose();
  };

  return (
    <Sheet title={existing ? "Edit Company" : "New Client Company"} onClose={onClose} C={C}>
      <Field label="Company / Head Surveyor Name" required C={C}>
        <input style={inputStyle(C)} value={f.name} onChange={set("name")} placeholder="Company Name" />
      </Field>
      <Field
        label={t.contactPerson}
        C={C}
        rightAction={<ContactPickerBtn onContactSelected={handleContactSelected} C={C} label="Choose from Contacts" />}
      >
        <input style={inputStyle(C)} value={f.contactPerson} onChange={set("contactPerson")} placeholder="Contact Person" />
      </Field>
      <Field label={t.mobileNumber} C={C}>
        <input style={inputStyle(C)} value={f.mobile} onChange={set("mobile")} placeholder="Mobile Number" />
      </Field>
      <Field label={t.whatsappNumber} C={C}>
        <input style={inputStyle(C)} value={f.whatsapp} onChange={set("whatsapp")} placeholder="WhatsApp Number" />
      </Field>
      <Field label="Email" C={C}>
        <input style={inputStyle(C)} value={f.email} onChange={set("email")} placeholder="Email Address" />
      </Field>
      <Field label="Office Location" C={C}>
        <input style={inputStyle(C)} value={f.officeLocation} onChange={set("officeLocation")} placeholder="City / Office Address" />
      </Field>
      <Field label="Payment Terms" C={C}>
        <input style={inputStyle(C)} value={f.paymentTerms} onChange={set("paymentTerms")} placeholder="e.g. Net 15 days, 30 days" />
      </Field>
      <Field label={t.notes} C={C}>
        <textarea style={textareaStyle(C)} value={f.notes} onChange={set("notes")} placeholder="Special notes about this client company" />
      </Field>
      <PrimaryBtn onClick={save} C={C}>{existing ? t.saveChanges : t.addCompany}</PrimaryBtn>
    </Sheet>
  );
}

/* ================= SETTINGS & MORE SCREEN (BACKUP & STORAGE) ================= */
function MoreScreen({ ctx }) {
  const { data, setModal, setDetail, settings, reloadData, user, C, t } = ctx;
  const { logout, lockApp } = useLocalAuth();
  const [q, setQ] = useState("");
  const [stats, setStats] = useState(null);
  const [backupMsg, setBackupMsg] = useState("");
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    getStorageStats().then(setStats);
  }, [data]);

  // Export full backup
  const handleExportBackup = async () => {
    try {
      const payload = await generateBackupPayload();
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json" });
      const filename = `SurveyPulse_${user?.mobile || "data"}_${todayStr()}.surveybackup`;

      // If Web Share supported with files, open Android native Share Sheet (WhatsApp, Drive, Email)
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [new File([blob], filename, { type: "application/json" })] })) {
        await navigator.share({
          title: "SurveyPulse Backup",
          text: `SurveyPulse database backup for ${user?.name || "User"} (${user?.mobile})`,
          files: [new File([blob], filename, { type: "application/json" })],
        });
      } else {
        // Fallback to direct file download
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      }
      setBackupMsg(t.backupSuccess);
      setTimeout(() => setBackupMsg(""), 3500);
    } catch (err) {
      alert("Export failed: " + err.message);
    }
  };

  // Restore backup
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      if (!confirm(`Restore data from backup file (${payload.exportTimestamp?.slice(0, 10) || "selected"})? This will update your local records.`)) return;
      await restoreFromBackupPayload(payload);
      await reloadData();
      alert(t.restoreSuccess);
    } catch (err) {
      alert("Invalid backup file: " + err.message);
    }
  };

  // Export CSV for Excel
  const handleExportCsv = () => {
    const csv = generateConsignmentsCSV(data);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SurveyPulse_Consignments_${todayStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Clear temporary cache
  const handleClearCache = async () => {
    await clearCacheData();
    const newStats = await getStorageStats();
    setStats(newStats);
    alert(t.cacheCleared);
  };

  // Toggle Uninstall Protection
  const handleToggleUninstallProtection = async () => {
    const current = !!settings.uninstallProtection;
    const next = !current;
    await saveSettings({ ...settings, uninstallProtection: next });
    await reloadData();
    if (next) {
      alert("Uninstall Protection Enabled! On Android, ensure you accept the Device Admin prompt in phone settings to lock deletion.");
    } else {
      alert("Uninstall Protection Disabled.");
    }
  };

  const results = useMemo(() => {
    if (!q.trim()) return null;
    const term = q.toLowerCase();
    const cons = (data.consignments || []).filter((c) => {
      const hs = (data.headSurveyors || []).find((h) => h.id === c.headSurveyorId);
      return [c.refId, c.location, c.state, c.product, c.insuredName, c.contactNumber, c.status, hs?.name].join(" ").toLowerCase().includes(term);
    });
    const surv = (data.surveyors || []).filter((s) => [s.name, s.city, s.state, s.mobile].join(" ").toLowerCase().includes(term));
    const hsList = (data.headSurveyors || []).filter((h) => h.name.toLowerCase().includes(term));
    return { cons, surv, hsList };
  }, [q, data]);

  return (
    <>
      <TopBar title={t.more} ctx={ctx} />
      <div style={{ padding: 16 }}>
        <input placeholder="Search across all records…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...inputStyle(C), marginBottom: 16 }} />

        {/* Global Search Results */}
        {results && (
          <>
            {results.cons.length > 0 && (
              <>
                <SectionLabel C={C}>CONSIGNMENTS ({results.cons.length})</SectionLabel>
                {results.cons.map((c) => <ConsignmentCard key={c.id} c={c} ctx={ctx} />)}
              </>
            )}
            {results.surv.length > 0 && (
              <>
                <SectionLabel C={C}>SURVEYORS ({results.surv.length})</SectionLabel>
                {results.surv.map((s) => <SurveyorCard key={s.id} s={s} ctx={ctx} />)}
              </>
            )}
            {results.hsList.length > 0 && (
              <>
                <SectionLabel C={C}>COMPANIES ({results.hsList.length})</SectionLabel>
                {results.hsList.map((h) => (
                  <Card key={h.id} C={C} onClick={() => setDetail({ type: "headSurveyor", id: h.id })}>
                    <div style={{ fontWeight: 700, color: C.ink }}>{h.name}</div>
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
            {/* User Profile Card */}
            <Card C={C} style={{ marginBottom: 16, background: C.cardSoft }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{
                  width: 48, height: 48, borderRadius: 24,
                  background: C.primaryGradient, color: '#ffffff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 800, fontSize: 17,
                  boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)',
                  flexShrink: 0,
                }}>
                  {user?.name ? user.name.slice(0, 2).toUpperCase() : <UserIcon size={22} />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 15.5, color: C.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user?.name || 'Surveyor Profile'}
                  </div>
                  <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 2 }}>
                    {user?.mobile ? `+91 ${user.mobile}` : 'Offline Security Enrolled'}
                  </div>
                </div>
                <span style={{
                  padding: '4px 10px', borderRadius: 9999, fontSize: 11, fontWeight: 700,
                  background: C.isDark ? 'rgba(99, 102, 241, 0.16)' : '#EEF2FF',
                  color: C.primary,
                }}>
                  ENROLLED
                </span>
              </div>
            </Card>

            {/* Language Selection Card */}
            <SectionLabel C={C}>{ctx.lang === 'hi' ? 'भाषा (LANGUAGE)' : 'LANGUAGE / भाषा'}</SectionLabel>
            <Card C={C}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  type="button"
                  onClick={async () => {
                    ctx.setLang('en');
                    await saveSettings({ ...settings, language: 'en' });
                  }}
                  style={{
                    padding: '11px 14px',
                    borderRadius: 9999,
                    border: `1.5px solid ${ctx.lang === 'en' ? 'transparent' : C.line}`,
                    background: ctx.lang === 'en' ? (C.primaryGradient || '#4F46E5') : 'transparent',
                    color: ctx.lang === 'en' ? '#ffffff' : C.inkSoft,
                    fontWeight: ctx.lang === 'en' ? 700 : 600,
                    cursor: 'pointer',
                    fontSize: 13.5,
                    boxShadow: ctx.lang === 'en' ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none',
                    transition: 'all 0.15s ease',
                  }}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    ctx.setLang('hi');
                    await saveSettings({ ...settings, language: 'hi' });
                  }}
                  style={{
                    padding: '11px 14px',
                    borderRadius: 9999,
                    border: `1.5px solid ${ctx.lang === 'hi' ? 'transparent' : C.line}`,
                    background: ctx.lang === 'hi' ? (C.primaryGradient || '#4F46E5') : 'transparent',
                    color: ctx.lang === 'hi' ? '#ffffff' : C.inkSoft,
                    fontWeight: ctx.lang === 'hi' ? 700 : 600,
                    cursor: 'pointer',
                    fontSize: 13.5,
                    boxShadow: ctx.lang === 'hi' ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none',
                    transition: 'all 0.15s ease',
                  }}
                >
                  हिन्दी (Hindi)
                </button>
              </div>
            </Card>

            {/* Security & Biometrics Status */}
            <SectionLabel C={C}>SECURITY & BIOMETRICS</SectionLabel>
            <Card C={C}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: C.ink }}>Biometric Unlock (Fingerprint / Face ID)</div>
                  <div style={{ fontSize: 12, color: C.inkSoft, marginTop: 2 }}>Hardware security for instant access</div>
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: C.green, background: C.isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7', padding: '4px 10px', borderRadius: 9999 }}>
                  Ready
                </span>
              </div>
            </Card>

            {/* Anti-Delete / Uninstall Protection */}
            <SectionLabel C={C}>{t.uninstallProtection.toUpperCase()}</SectionLabel>
            <Card C={C} style={{ border: `1.5px solid ${settings.uninstallProtection ? C.green : C.line}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: 19,
                    background: settings.uninstallProtection ? 'rgba(16, 185, 129, 0.12)' : 'rgba(100, 116, 139, 0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Shield size={20} color={settings.uninstallProtection ? C.green : C.inkSoft} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: C.ink }}>{t.uninstallProtection}</div>
                    <div style={{ fontSize: 12, color: C.inkSoft, marginTop: 1 }}>{t.uninstallProtectionDesc}</div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={!!settings.uninstallProtection}
                  onChange={handleToggleUninstallProtection}
                  style={{ width: 22, height: 22, cursor: "pointer", accentColor: C.primary }}
                />
              </div>
            </Card>

            {/* Backup & Recovery Card */}
            <SectionLabel C={C}>{t.backupAndData}</SectionLabel>
            <Card C={C}>
              <div style={{ fontSize: 13, color: C.inkSoft, marginBottom: 14 }}>
                Export your entire database to WhatsApp, Google Drive, or Downloads. Restore anytime if switching phones.
              </div>

              {backupMsg && (
                <div style={{ color: C.green, fontSize: 13, fontWeight: 700, marginBottom: 12 }}>
                  ✓ {backupMsg}
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {/* Google Drive Backup & Restore */}
                <button
                  type="button"
                  onClick={() => setModal("googleDriveBackup")}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    background: C.isDark ? "rgba(99, 102, 241, 0.08)" : "#EEF2FF", color: C.ink, padding: "13px 16px", borderRadius: 14,
                    border: `1.5px solid ${C.isDark ? "rgba(99, 102, 241, 0.3)" : "#C7D2FE"}`, fontSize: 13.5, fontWeight: 700, cursor: "pointer",
                    width: "100%", boxSizing: "border-box"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: 18,
                      background: C.isDark ? "rgba(99, 102, 241, 0.2)" : "#E0E7FF", color: C.primary,
                      display: "flex", alignItems: "center", justifyContent: "center"
                    }}>
                      <Cloud size={19} color={C.primary} />
                    </div>
                    <div style={{ textAlign: "left" }}>
                      <div style={{ fontWeight: 800, fontSize: 14, color: C.ink }}>{t.googleDriveBackup}</div>
                      <div style={{ fontSize: 11.5, fontWeight: 500, color: C.inkSoft }}>Google Drive Cloud AppData</div>
                    </div>
                  </div>
                  <ChevronRight size={18} color={C.primary} />
                </button>

                <PrimaryBtn onClick={handleExportBackup} C={C}>
                  <Download size={16} />
                  <span>{t.exportBackup}</span>
                </PrimaryBtn>

                <input type="file" ref={fileInputRef} accept=".surveybackup,.json" onChange={handleFileChange} style={{ display: "none" }} />
                <GhostBtn onClick={() => fileInputRef.current?.click()} C={C}>
                  <Upload size={16} />
                  <span>{t.restoreBackup}</span>
                </GhostBtn>

                <GhostBtn onClick={handleExportCsv} C={C} style={{ borderStyle: "dashed" }}>
                  <FileText size={15} />
                  <span>{t.exportCsv} (Excel)</span>
                </GhostBtn>
              </div>
            </Card>

            {/* Storage & Memory Cleaner */}
            <SectionLabel C={C}>{t.storageUsage}</SectionLabel>
            <Card C={C}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 13.5 }}>
                <span style={{ color: C.inkSoft }}>Database Size:</span>
                <span style={{ fontWeight: 800, color: C.ink }}>{stats ? `${stats.totalKb} KB` : "Calculating…"}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12, fontSize: 12, color: C.inkSoft }}>
                <span>Records: {stats?.consignmentsCount || 0} jobs, {stats?.surveyorsCount || 0} surveyors, {stats?.photosCount || 0} photos</span>
              </div>
              <GhostBtn onClick={handleClearCache} C={C} style={{ width: "100%", padding: "10px" }}>
                {t.clearCache}
              </GhostBtn>
            </Card>

            {/* Feedback */}
            <SectionLabel C={C}>SUPPORT & FEEDBACK</SectionLabel>
            <Card C={C} onClick={() => setModal("feedback")}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 19,
                  background: C.isDark ? "rgba(6, 182, 212, 0.12)" : "rgba(2, 132, 199, 0.1)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <MessageSquarePlus size={19} color={C.accent} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5, color: C.ink }}>Send Feedback</div>
                  <div style={{ fontSize: 12, color: C.inkSoft, marginTop: 1 }}>Report a bug or suggest improvements</div>
                </div>
              </div>
            </Card>

            {/* Interactive Guided Tour / Tutorial */}
            <SectionLabel C={C}>{t.tutorialTour || "APP TOUR & GUIDANCE"}</SectionLabel>
            <Card
              id="replay-tutorial-card"
              C={C}
              onClick={ctx.onReplayTutorial}
              style={{ cursor: "pointer", border: `1.5px solid ${C.isDark ? "rgba(99, 102, 241, 0.3)" : "#C7D2FE"}` }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: 19,
                    background: C.isDark ? "rgba(99, 102, 241, 0.2)" : "#EEF2FF",
                    color: C.primary, display: "flex", alignItems: "center", justifyContent: "center"
                  }}>
                    <Sparkles size={19} color={C.primary} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14, color: C.ink }}>{t.replayTutorial || "Replay App Tutorial"}</div>
                    <div style={{ fontSize: 12, color: C.inkSoft, marginTop: 1 }}>{t.replayTutorialDesc || "Take the 5-step guided tour of SurveyPulse anytime"}</div>
                  </div>
                </div>
                <div style={{
                  padding: "5px 12px", borderRadius: 9999, background: C.isDark ? "rgba(99,102,241,0.16)" : "#EEF2FF",
                  color: C.primary, fontSize: 12, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4
                }}>
                  <span>{t.startTour || "Start Tour"}</span>
                  <ChevronRight size={14} strokeWidth={2.4} />
                </div>
              </div>
            </Card>

            {/* Laptop Dev Preview Button: Non-destructive, kept only in development / localhost */}
            {(import.meta.env?.DEV || (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))) && (
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  id="settings-preview-welcome-btn"
                  onClick={() => {
                    lockApp();
                    try {
                      const url = new URL(window.location.href);
                      url.searchParams.set('preview', 'welcome');
                      window.history.replaceState({}, '', url.pathname + '?' + url.searchParams.toString());
                    } catch {}
                  }}
                  style={{
                    width: '100%',
                    padding: '11px 16px',
                    borderRadius: 14,
                    border: `1.5px dashed ${C.line}`,
                    background: '#FFFFFF',
                    color: C.primary,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  <Eye size={16} />
                  <span>{t.previewWelcomeDev || "Preview Welcome Screen (Dev Preview)"}</span>
                </button>
              </div>
            )}

            {/* Account & Session Section with Log Out */}
            <SectionLabel C={C}>{t.accountAndSession || "ACCOUNT & SESSION"}</SectionLabel>
            <Card C={C} style={{ border: `1.5px solid ${C.line}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 20,
                    background: C.primarySoft, color: C.primary,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontWeight: 800, fontSize: 15,
                  }}>
                    {user?.name ? user.name.slice(0, 2).toUpperCase() : <UserIcon size={18} />}
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14, color: C.ink }}>
                      {user?.name || "Surveyor"}
                    </div>
                    <div style={{ fontSize: 12, color: C.inkSoft, marginTop: 1 }}>
                      {user?.mobile ? `+91 ${user.mobile}` : "PIN Protected Profile"}
                    </div>
                  </div>
                </div>
                <span style={{
                  padding: "4px 10px", borderRadius: 9999, fontSize: 11, fontWeight: 700,
                  background: C.greenSoft, color: C.green,
                }}>
                  {t.sessionActive || "Active"}
                </span>
              </div>

              {confirmingLogout ? (
                <div style={{
                  background: "#FEF2F2",
                  border: "1px solid #FECDD3",
                  borderRadius: 14,
                  padding: "14px 16px",
                  textAlign: "center",
                }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#991B1B", marginBottom: 6 }}>
                    {t.logout}?
                  </div>
                  <div style={{ fontSize: 12, color: "#B91C1C", marginBottom: 14, lineHeight: 1.45 }}>
                    {t.logoutConfirm}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <button
                      type="button"
                      id="cancel-logout-btn"
                      onClick={() => setConfirmingLogout(false)}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 10,
                        border: "1px solid #CBD5E1",
                        background: "#FFFFFF",
                        color: "#475569",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {t.cancel || "Cancel"}
                    </button>
                    <button
                      type="button"
                      id="confirm-logout-btn"
                      onClick={async () => {
                        setConfirmingLogout(false);
                        await logout();
                      }}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 10,
                        border: "none",
                        background: "linear-gradient(135deg, #EF4444 0%, #DC2626 100%)",
                        color: "#FFFFFF",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                        boxShadow: "0 4px 12px rgba(220, 38, 38, 0.25)",
                      }}
                    >
                      {t.logout || "Log Out"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  id="logout-btn"
                  onClick={() => setConfirmingLogout(true)}
                  style={{
                    width: "100%",
                    padding: "12px 18px",
                    borderRadius: 12,
                    border: `1.5px solid #FECDD3`,
                    background: "#FFF1F2",
                    color: "#E11D48",
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    transition: "all 0.18s ease",
                  }}
                >
                  <LogOut size={16} strokeWidth={2.4} />
                  <span>{t.logout || "Log Out"}</span>
                </button>
              )}
            </Card>
          </>
        )}
      </div>
    </>
  );
}

function SectionLabel({ children, C }) {
  return <div style={{ fontSize: 11.5, color: C?.inkSoft || "#64748B", fontWeight: 800, margin: "18px 0 8px 4px", letterSpacing: 0.6, textTransform: "uppercase" }}>{children}</div>;
}

function FeedbackSheet({ ctx, onClose }) {
  const { reloadData, C } = ctx;
  const [type, setType] = useState("Suggestion");
  const [message, setMessage] = useState("");

  const submit = async () => {
    if (!message.trim()) return;
    await saveFeedback({ type, message });
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Send Feedback" onClose={onClose} C={C}>
      <Field label="Type" C={C}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {["Bug", "Suggestion", "Feature Request", "Other"].map((t) => (
            <FilterChip key={t} active={type === t} onClick={() => setType(t)} C={C}>{t}</FilterChip>
          ))}
        </div>
      </Field>
      <Field label="Message" required C={C}>
        <textarea style={{ ...textareaStyle(C), minHeight: 110 }} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe the problem or idea…" />
      </Field>
      <PrimaryBtn onClick={submit} C={C}>Submit Feedback</PrimaryBtn>
    </Sheet>
  );
}

/* ================= DETAIL SCREENS (WITH PHOTO ATTACHMENTS & PDF) ================= */
function DetailScreen({ ctx, detail, onClose }) {
  if (detail.type === "consignment") return <ConsignmentDetail ctx={ctx} id={detail.id} onClose={onClose} />;
  if (detail.type === "surveyor") return <SurveyorDetail ctx={ctx} id={detail.id} onClose={onClose} />;
  if (detail.type === "headSurveyor") return <HeadSurveyorDetail ctx={ctx} id={detail.id} onClose={onClose} />;
  return null;
}

function ConsignmentDetail({ ctx, id, onClose }) {
  const { data, reloadData, setModal, C, t } = ctx;
  const c = (data.consignments || []).find((x) => x.id === id);
  const photoInputRef = useRef(null);

  if (!c) return null;
  const hs = (data.headSurveyors || []).find((h) => h.id === c.headSurveyorId);
  const totals = consignmentTotals(data, c);
  const asgs = assignmentsFor(data, c.id);
  const payments = hsPaymentsFor(data, c.id);
  const attachments = (data.attachments || []).filter((a) => a.consignmentId === c.id);

  const cycleStatus = async () => {
    const i = STATUSES.indexOf(c.status);
    const next = STATUSES[(i + 1) % STATUSES.length];
    await saveConsignment({ ...c, status: next });
    await reloadData();
  };

  const removeAdditionalCharge = async (idx) => {
    const updated = [...(c.additionalCharges || [])];
    updated.splice(idx, 1);
    await saveConsignment({ ...c, additionalCharges: updated });
    await reloadData();
  };

  const addAdditionalCharge = async () => {
    const amount = prompt("Additional visit charge amount (₹)?");
    if (!amount || isNaN(Number(amount))) return;
    const updated = [...(c.additionalCharges || []), { id: uid(), amount: Number(amount), note: "" }];
    await saveConsignment({ ...c, additionalCharges: updated });
    await reloadData();
  };

  const removeAssignmentHandler = async (asgId) => {
    if (!confirm("Remove this surveyor assignment?")) return;
    await deleteAssignment(asgId);
    await reloadData();
  };

  // Handle Photo Attachment
  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result;
      if (dataUrl) {
        await saveAttachment({
          consignmentId: c.id,
          name: file.name,
          dataUrl,
        });
        await reloadData();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeletePhoto = async (photoId) => {
    if (!confirm("Delete this photo?")) return;
    await deleteAttachment(photoId);
    await reloadData();
  };

  return (
    <>
      <TopBar title={c.refId || "Consignment"} onBack={onClose} ctx={ctx} right={
        <div style={{ display: "flex", gap: 4 }}>
          {/* PDF Slip Generator */}
          <button
            onClick={() => printConsignmentSlip({ consignment: c, company: hs, payments })}
            title={t.generatePdf}
            style={{ ...iconBtnStyle, color: C.ink }}
          >
            <Printer size={18} />
          </button>
          {/* WhatsApp Direct Share */}
          <button
            onClick={() => openWhatsAppJobShare({ consignment: c, company: hs })}
            title={t.shareWhatsApp}
            style={{ ...iconBtnStyle, color: C.green }}
          >
            <Share2 size={18} />
          </button>
          {/* Delete Consignment */}
          <button
            onClick={async () => {
              if (window.confirm(`Delete consignment "${c.refId || 'this job'}"? All visits, photos and payment records will be permanently removed.`)) {
                await deleteConsignment(c.id);
                await reloadData();
                onClose();
              }
            }}
            title="Delete Consignment"
            style={{ ...iconBtnStyle, color: C.red }}
          >
            <Trash2 size={18} />
          </button>
          {/* Edit */}
          <button onClick={() => setModal({ type: "editConsignment", id })} style={{ ...iconBtnStyle, color: C.ink }}>
            <Edit2 size={18} />
          </button>
        </div>
      } />

      <div style={{ padding: 16 }}>
        {/* Status Chip (Tap to advance) */}
        <div onClick={cycleStatus} style={{ display: "inline-block", cursor: "pointer", marginBottom: 10 }}>
          <Chip color={STATUS_COLOR[c.status] || C.inkSoft}>{c.status || "New"} · tap to change</Chip>
        </div>

        {/* Consignment Core Info */}
        <Card C={C}>
          <Row label="Company" value={hs?.name || "—"} C={C} />
          <Row label="Received Date" value={fmtDate(c.receivedDate)} C={C} />
          <Row label="Product" value={c.product || "—"} C={C} />
          <Row label="Location" value={`${c.location || "—"}${c.state ? ", " + c.state : ""}`} C={C} />
          <Row label="Insured" value={c.insuredName || "—"} C={C} />
          {c.contactPerson && <Row label="Contact Person" value={c.contactPerson} C={C} />}
          {c.contactNumber && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0", fontSize: 13.5 }}>
              <span style={{ color: C.inkSoft }}>Contact Number</span>
              <a href={`tel:${c.contactNumber}`} style={{ color: C.navy, fontWeight: 700, textDecoration: "none" }}>
                {c.contactNumber} 📞
              </a>
            </div>
          )}
          {c.remarks && (
            <div style={{ marginTop: 8, padding: 8, background: C.paperDim, borderRadius: 8, fontSize: 12.5, color: C.ink }}>
              <b>Remarks:</b> {c.remarks}
            </div>
          )}
        </Card>

        {/* Charges from Client */}
        <SectionLabel C={C}>{t.chargesFromCompany}</SectionLabel>
        <Card C={C}>
          <Row label="Agreed Survey Charge" value={inr(c.agreedCharge)} C={C} />
          {(c.additionalCharges || []).map((a, i) => (
            <div key={a.id || i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0" }}>
              <span style={{ fontSize: 13.5, color: C.inkSoft }}>+ Additional Visit</span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontWeight: 600, fontSize: 13.5, color: C.ink }}>{inr(a.amount)}</span>
                <Trash2 size={14} color={C.red} style={{ cursor: "pointer" }} onClick={() => removeAdditionalCharge(i)} />
              </div>
            </div>
          ))}
          <button onClick={addAdditionalCharge} style={{ marginTop: 8, background: "none", border: "none", color: C.navy, fontSize: 12.5, fontWeight: 700, cursor: "pointer", padding: 0 }}>
            + Add Additional Visit Charge
          </button>
          <div style={{ height: 1, background: C.line, margin: "8px 0" }} />
          <Row label="Total Charge" value={inr(totals.totalCharge)} bold C={C} />
          <Row label="Received" value={inr(totals.received)} valueColor={C.green} C={C} />
          <Row label="Pending Receivable" value={inr(totals.pendingReceivable)} valueColor={totals.pendingReceivable > 0 ? C.red : C.green} C={C} />
        </Card>

        <GhostBtn onClick={() => setModal({ type: "hsPayment", consignmentId: c.id })} C={C} style={{ marginBottom: 14, width: "100%" }}>
          {t.recordPayment}
        </GhostBtn>

        {payments.length > 0 && payments.map((p) => (
          <div key={p.id} style={{ fontSize: 12, color: C.inkSoft, display: "flex", justifyContent: "space-between", padding: "3px 4px" }}>
            <span>{fmtDate(p.date)} · {p.mode}{p.txnId ? " · " + p.txnId : ""}</span>
            <span style={{ fontWeight: 700, color: C.ink }}>{inr(p.amount)}</span>
          </div>
        ))}

        {/* Assigned Surveyors */}
        <SectionLabel C={C}>ASSIGNED SURVEYORS ({asgs.length})</SectionLabel>
        {asgs.length === 0 ? (
          <div style={{ fontSize: 13, color: C.inkSoft, marginBottom: 10 }}>No surveyor recorded yet.</div>
        ) : asgs.map((a) => {
          const name = asgName(data, a);
          const pending = (Number(a.payable) || 0) - (Number(a.paid) || 0) - (Number(a.advance) || 0);
          return (
            <Card key={a.id} C={C}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: C.ink }}>{name}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Chip color={ASG_STATUS_COLOR[a.status] || C.inkSoft}>{a.status || "Assigned"}</Chip>
                  <Trash2 size={15} color={C.red} style={{ cursor: "pointer" }} onClick={() => removeAssignmentHandler(a.id)} />
                </div>
              </div>
              <div style={{ fontSize: 12, color: C.inkSoft, marginTop: 4 }}>
                Visits: {(a.visits || []).length} {a.visits?.length > 0 && " · latest " + fmtDate(a.visits[a.visits.length - 1].date)}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 12.5 }}>
                <span>Payable: <b>{inr(a.payable)}</b></span>
                <span>Paid: <b>{inr(Number(a.paid) || 0)}</b></span>
                <span style={{ color: pending > 0 ? C.red : C.green }}>Pending: <b>{inr(pending)}</b></span>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <GhostBtn onClick={() => setModal({ type: "addVisit", assignmentId: a.id })} C={C} style={{ flex: 1, padding: "6px" }}>+ Visit</GhostBtn>
                <GhostBtn onClick={() => setModal({ type: "surveyorPayment", assignmentId: a.id })} C={C} style={{ flex: 1, padding: "6px" }}>+ Payment</GhostBtn>
                <GhostBtn onClick={() => setModal({ type: "editAssignment", assignmentId: a.id })} C={C} style={{ flex: 1, padding: "6px" }}>Edit</GhostBtn>
              </div>
            </Card>
          );
        })}

        <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
          <GhostBtn onClick={() => setModal({ type: "assignSurveyor", consignmentId: c.id })} C={C} style={{ flex: 1 }}>+ Assign Surveyor</GhostBtn>
          <GhostBtn onClick={() => setModal({ type: "addSurveyorDetails", consignmentId: c.id })} C={C} style={{ flex: 1 }}>+ Add Details</GhostBtn>
        </div>

        {/* Photos & Inspection Documents Section */}
        <SectionLabel C={C}>{t.photoAttachments} ({attachments.length})</SectionLabel>
        <Card C={C}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <span style={{ fontSize: 12.5, color: C.inkSoft }}>Inspection / Damage Photos</span>
            <input type="file" ref={photoInputRef} accept="image/*" capture="environment" onChange={handlePhotoUpload} style={{ display: "none" }} />
            <button
              onClick={() => photoInputRef.current?.click()}
              style={{
                display: "inline-flex", alignItems: "center", gap: 5,
                background: C.paperDim, border: `1px solid ${C.line}`, borderRadius: 8,
                padding: "5px 10px", fontSize: 12, fontWeight: 700, color: C.ink, cursor: "pointer"
              }}
            >
              <Camera size={14} />
              <span>{t.addPhoto}</span>
            </button>
          </div>

          {attachments.length === 0 ? (
            <div style={{ textAlign: "center", padding: "16px 0", color: C.inkSoft, fontSize: 12.5 }}>
              No photos attached yet. Tap camera to attach inspection snapshots.
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {attachments.map((at) => (
                <div key={at.id} style={{ position: "relative", borderRadius: 8, overflow: "hidden", border: `1px solid ${C.line}` }}>
                  <img src={at.dataUrl} alt="Inspection" style={{ width: "100%", height: 110, objectFit: "cover", display: "block" }} />
                  <button
                    onClick={() => handleDeletePhoto(at.id)}
                    style={{
                      position: "absolute", top: 4, right: 4, background: "rgba(178, 58, 52, 0.85)",
                      color: "#fff", border: "none", borderRadius: 12, width: 24, height: 24,
                      display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer"
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                  <div style={{ padding: "4px 6px", fontSize: 10, color: C.inkSoft, background: C.card }}>
                    {fmtDate(at.timestamp)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

/* ---------- SURVEYOR DETAIL ---------- */
function SurveyorDetail({ ctx, id, onClose }) {
  const { data, setModal, C, t } = ctx;
  const s = (data.surveyors || []).find((x) => x.id === id);
  if (!s) return null;
  const totals = surveyorTotals(data, id);
  const asgs = (data.assignments || []).filter((a) => a.surveyorId === id);

  return (
    <>
      <TopBar title={s.name} onBack={onClose} ctx={ctx} right={
        <div style={{ display: "flex", gap: 4 }}>
          <button
            onClick={async () => {
              if (window.confirm(`Delete surveyor "${s.name}"?`)) {
                await deleteSurveyor(s.id);
                await reloadData();
                onClose();
              }
            }}
            title="Delete Surveyor"
            style={{ ...iconBtnStyle, color: C.red }}
          >
            <Trash2 size={18} />
          </button>
          <button onClick={() => setModal({ type: "editSurveyor", id })} style={{ ...iconBtnStyle, color: C.ink }}>
            <Edit2 size={18} />
          </button>
        </div>
      } />
      <div style={{ padding: 16 }}>
        <Card C={C}>
          {s.mobile && <Row label="Mobile" value={s.mobile} C={C} />}
          {s.whatsapp && <Row label="WhatsApp" value={s.whatsapp} C={C} />}
          <Row label="City" value={`${s.city || "—"}${s.state ? ", " + s.state : ""}`} C={C} />
          {s.perVisitCharge && <Row label="Per Visit Charge" value={inr(s.perVisitCharge)} C={C} />}
          {s.travelCharge && <Row label="Travel Charge" value={inr(s.travelCharge)} C={C} />}
          {s.experience && <Row label="Experience" value={s.experience} C={C} />}
          {s.availability && <Row label="Availability" value={s.availability} C={C} />}
          {s.upiId && <Row label="UPI ID" value={s.upiId} C={C} />}
          {s.bankDetails && <Row label="Bank" value={s.bankDetails} C={C} />}
          {s.notes && <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 6 }}>{s.notes}</div>}
        </Card>

        {s.mobile && (
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <a href={`tel:${s.mobile}`} style={{ flex: 1, textDecoration: "none" }}>
              <GhostBtn C={C} style={{ width: "100%" }}>📞 {t.call}</GhostBtn>
            </a>
            <a href={`https://wa.me/${(s.whatsapp || s.mobile).replace(/\D/g, "")}`} target="_blank" rel="noreferrer" style={{ flex: 1, textDecoration: "none" }}>
              <GhostBtn C={C} style={{ width: "100%" }} color={C.green}>💬 {t.shareWhatsApp}</GhostBtn>
            </a>
          </div>
        )}

        <SectionLabel C={C}>{t.paymentSummary}</SectionLabel>
        <Card C={C}>
          <Row label="Total Assignments" value={totals.assignments} C={C} />
          <Row label="Total Payable" value={inr(totals.totalPayable)} C={C} />
          <Row label="Total Paid" value={inr(totals.totalPaid)} valueColor={C.green} C={C} />
          <Row label="Pending Dues" value={inr(totals.pending)} valueColor={totals.pending > 0 ? C.red : C.green} bold C={C} />
        </Card>

        <SectionLabel C={C}>ASSIGNMENT HISTORY</SectionLabel>
        {asgs.length === 0 ? <div style={{ fontSize: 13, color: C.inkSoft }}>No history yet.</div> : asgs.slice().reverse().map((a) => {
          const c = (data.consignments || []).find((x) => x.id === a.consignmentId);
          const hs = (data.headSurveyors || []).find((h) => h.id === c?.headSurveyorId);
          const pending = (Number(a.payable) || 0) - (Number(a.paid) || 0) - (Number(a.advance) || 0);
          return (
            <Card key={a.id} C={C} onClick={() => c && ctx.setDetail({ type: "consignment", id: c.id })}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div style={{ fontWeight: 700, fontSize: 13.5, color: C.ink }}>{hs?.name || "—"}</div>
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

/* ---------- HEAD SURVEYOR DETAIL ---------- */
function HeadSurveyorDetail({ ctx, id, onClose }) {
  const { data, setModal, C } = ctx;
  const h = (data.headSurveyors || []).find((x) => x.id === id);
  if (!h) return null;
  const totals = hsTotals(data, id);
  const cons = (data.consignments || []).filter((c) => c.headSurveyorId === id).sort((a, b) => (b.receivedDate || "").localeCompare(a.receivedDate || ""));

  return (
    <>
      <TopBar title={h.name} onBack={onClose} ctx={ctx} right={
        <div style={{ display: "flex", gap: 4 }}>
          <button
            onClick={async () => {
              if (window.confirm(`Delete company "${h.name}"? Associated consignments will be unlinked.`)) {
                await deleteCompany(h.id);
                await reloadData();
                onClose();
              }
            }}
            title="Delete Company"
            style={{ ...iconBtnStyle, color: C.red }}
          >
            <Trash2 size={18} />
          </button>
          <button onClick={() => setModal({ type: "editHeadSurveyor", id })} style={{ ...iconBtnStyle, color: C.ink }}>
            <Edit2 size={18} />
          </button>
        </div>
      } />
      <div style={{ padding: 16 }}>
        <Card C={C}>
          {h.contactPerson && <Row label="Contact Person" value={h.contactPerson} C={C} />}
          {h.mobile && <Row label="Mobile" value={h.mobile} C={C} />}
          {h.email && <Row label="Email" value={h.email} C={C} />}
          {h.officeLocation && <Row label="Office" value={h.officeLocation} C={C} />}
          {h.paymentTerms && <Row label="Payment Terms" value={h.paymentTerms} C={C} />}
          {h.notes && <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 6 }}>{h.notes}</div>}
        </Card>

        <SectionLabel C={C}>FINANCIAL DASHBOARD</SectionLabel>
        <Card C={C}>
          <Row label="Total Consignments" value={totals.count} C={C} />
          <Row label="Total Amount" value={inr(totals.totalAmount)} C={C} />
          <Row label="Total Received" value={inr(totals.received)} valueColor={C.green} C={C} />
          <Row label="Total Pending" value={inr(totals.pending)} valueColor={totals.pending > 0 ? C.red : C.green} C={C} />
          <Row label="Surveyor Expenses" value={inr(totals.surveyorExpense)} C={C} />
          <Row label="Profit / Remaining" value={inr(totals.profit)} bold valueColor={C.green} C={C} />
        </Card>

        <SectionLabel C={C}>CONSIGNMENTS ({cons.length})</SectionLabel>
        {cons.length === 0 ? <div style={{ fontSize: 13, color: C.inkSoft }}>No consignments yet.</div> : cons.map((c) => <ConsignmentCard key={c.id} c={c} ctx={ctx} />)}
      </div>
    </>
  );
}

/* ---------- ASSIGNMENT & PAYMENT SHEETS ---------- */
function AssignSurveyorSheet({ ctx, consignmentId, onClose }) {
  const { data, reloadData, C } = ctx;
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
    });
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Assign a Surveyor" onClose={onClose} C={C}>
      <Field label="Search by location / name" C={C}><input style={inputStyle(C)} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search location or name" /></Field>
      {filtered.length === 0 ? (
        <div style={{ color: C.inkSoft, fontSize: 13.5, marginTop: 8 }}>No matching surveyors found. Add one from the Surveyors tab first.</div>
      ) : filtered.map((s) => {
        const totals = surveyorTotals(data, s.id);
        return (
          <Card key={s.id} C={C} onClick={() => assign(s.id)}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: C.ink }}>{s.name}</div>
                <div style={{ fontSize: 12, color: C.inkSoft }}>{s.city}{s.state ? ", " + s.state : ""} {s.perVisitCharge ? `· ~${inr(s.perVisitCharge)}/visit` : ""}</div>
                <div style={{ fontSize: 11.5, color: C.inkSoft, marginTop: 2 }}>{totals.assignments} past assignments</div>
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
  const { data, reloadData, C } = ctx;
  const [mode, setMode] = useState("existing");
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
    });

    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Add Surveyor Details" onClose={onClose} C={C}>
      <Field label="Surveyor" C={C}>
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <FilterChip active={mode === "existing"} onClick={() => setMode("existing")} C={C}>Select Existing</FilterChip>
          <FilterChip active={mode === "manual"} onClick={() => setMode("manual")} C={C}>Enter Manually</FilterChip>
        </div>
        {mode === "existing" ? (
          <select style={inputStyle(C)} value={surveyorId} onChange={(e) => setSurveyorId(e.target.value)}>
            <option value="">Select a surveyor</option>
            {(data.surveyors || []).map((s) => <option key={s.id} value={s.id}>{s.name}{s.city ? ` (${s.city})` : ""}</option>)}
          </select>
        ) : (
          <>
            <input style={{ ...inputStyle(C), marginBottom: 8 }} placeholder="Surveyor name" value={name} onChange={(e) => setName(e.target.value)} />
            <input style={inputStyle(C)} placeholder="Mobile Number" value={mobile} onChange={(e) => setMobile(e.target.value)} />
          </>
        )}
      </Field>
      <Field label="Visit Date" C={C}><input type="date" style={inputStyle(C)} value={visitDate} onChange={(e) => setVisitDate(e.target.value)} /></Field>
      <Field label="Status" C={C}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {ASG_STATUSES.map((s) => <FilterChip key={s} active={status === s} onClick={() => setStatus(s)} C={C}>{s}</FilterChip>)}
        </div>
      </Field>
      <Field label="Agreed / Payable Amount (₹)" C={C}><input type="number" style={inputStyle(C)} value={payable} onChange={(e) => setPayable(e.target.value)} /></Field>
      <PrimaryBtn onClick={save} C={C}>Save Surveyor Record</PrimaryBtn>
    </Sheet>
  );
}

function EditAssignmentSheet({ ctx, assignmentId, onClose }) {
  const { data, reloadData, C } = ctx;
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
    });
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Edit Surveyor Record" onClose={onClose} C={C}>
      {isManual ? (
        <Field label="Surveyor Name" C={C}><input style={inputStyle(C)} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      ) : (
        <Field label="Surveyor" C={C}><div style={{ fontSize: 14.5, fontWeight: 700, padding: "6px 0", color: C.ink }}>{asgName(data, a)}</div></Field>
      )}
      <Field label="Status" C={C}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {ASG_STATUSES.map((s) => <FilterChip key={s} active={status === s} onClick={() => setStatus(s)} C={C}>{s}</FilterChip>)}
        </div>
      </Field>
      <Field label="Payable (₹)" C={C}><input type="number" style={inputStyle(C)} value={payable} onChange={(e) => setPayable(e.target.value)} /></Field>
      <PrimaryBtn onClick={save} C={C}>Save Changes</PrimaryBtn>
    </Sheet>
  );
}

function AddVisitSheet({ ctx, assignmentId, onClose }) {
  const { data, reloadData, C } = ctx;
  const a = (data.assignments || []).find((x) => x.id === assignmentId);
  const [date, setDate] = useState(todayStr());
  const [note, setNote] = useState("");

  const save = async () => {
    const updatedVisits = [...(a?.visits || []), { date, note }];
    await saveAssignment({ ...a, visits: updatedVisits });
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Add Inspection Visit" onClose={onClose} C={C}>
      <Field label="Visit Date" C={C}>
        <TypeableDateInput value={date} onChange={(e) => setDate(e.target.value)} C={C} placeholder="YYYY-MM-DD" />
      </Field>
      <Field
        label="Observation Note"
        C={C}
        rightAction={<VoiceMicBtn onTranscript={(txt) => setNote((prev) => (prev ? prev + " " : "") + txt)} />}
      >
        <textarea style={textareaStyle(C)} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Spot inspection notes, damage estimate, etc." />
      </Field>
      <PrimaryBtn onClick={save} C={C}>Save Visit</PrimaryBtn>
    </Sheet>
  );
}

function HsPaymentSheet({ ctx, consignmentId, onClose }) {
  const { data, reloadData, C } = ctx;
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
    });
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Record Payment Received" onClose={onClose} C={C}>
      <Field label="Amount Received (₹)" required C={C}><input type="number" style={inputStyle(C)} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount in ₹" /></Field>
      <Field label="Date" C={C}>
        <TypeableDateInput value={date} onChange={(e) => setDate(e.target.value)} C={C} placeholder="YYYY-MM-DD" />
      </Field>
      <Field label="Payment Mode" C={C}>
        <select style={inputStyle(C)} value={mode} onChange={(e) => setMode(e.target.value)}>
          {PAY_MODES.map((m) => <option key={m}>{m}</option>)}
        </select>
      </Field>
      <Field label="Transaction / Reference ID" C={C}><input style={inputStyle(C)} value={txnId} onChange={(e) => setTxnId(e.target.value)} placeholder="UPI/NEFT/Cheque No" /></Field>
      <Field label="Notes" C={C}><textarea style={textareaStyle(C)} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes regarding payment" /></Field>
      <PrimaryBtn onClick={save} C={C}>Save Payment</PrimaryBtn>
    </Sheet>
  );
}

function SurveyorPaymentSheet({ ctx, assignmentId, onClose }) {
  const { data, reloadData, C } = ctx;
  const a = (data.assignments || []).find((x) => x.id === assignmentId);
  const [payable, setPayable] = useState(a?.payable ?? "");
  const [kind, setKind] = useState("Payment");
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

    await saveAssignment(updated);
    await reloadData();
    onClose();
  };

  return (
    <Sheet title="Surveyor Payment / Payout" onClose={onClose} C={C}>
      <Field label="Total Payable (₹)" C={C}><input type="number" style={inputStyle(C)} value={payable} onChange={(e) => setPayable(e.target.value)} placeholder="0" /></Field>
      <Field label="Payout Type" C={C}>
        <div style={{ display: "flex", gap: 8 }}>
          <FilterChip active={kind === "Payment"} onClick={() => setKind("Payment")} C={C}>Full/Partial Payment</FilterChip>
          <FilterChip active={kind === "Advance"} onClick={() => setKind("Advance")} C={C}>Advance</FilterChip>
        </div>
      </Field>
      <Field label={`${kind} Amount (₹)`} C={C}><input type="number" style={inputStyle(C)} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount to record" /></Field>
      <Field label="Date" C={C}>
        <TypeableDateInput value={date} onChange={(e) => setDate(e.target.value)} C={C} placeholder="YYYY-MM-DD" />
      </Field>
      <Field label="Payment Mode" C={C}>
        <select style={inputStyle(C)} value={mode} onChange={(e) => setMode(e.target.value)}>
          {PAY_MODES.map((m) => <option key={m}>{m}</option>)}
        </select>
      </Field>
      <Field label="Transaction / UPI ID" C={C}><input style={inputStyle(C)} value={txnId} onChange={(e) => setTxnId(e.target.value)} placeholder="UPI / Txn ID" /></Field>
      <PrimaryBtn onClick={save} C={C}>Record Surveyor Payment</PrimaryBtn>
    </Sheet>
  );
}

/* ---------- STYLES HELPERS ---------- */
const inputStyle = (C) => ({
  width: "100%", padding: "12px 14px", borderRadius: 14,
  border: `1.5px solid ${C?.line || "#E9EDF5"}`,
  background: C?.inputBg || "#FFFFFF", fontSize: 14,
  color: C?.ink || "#1E293B", boxSizing: "border-box", fontFamily: "inherit",
  transition: "border-color 0.15s ease, box-shadow 0.15s ease",
});
const textareaStyle = (C) => ({ ...inputStyle(C), minHeight: 74, resize: "vertical" });
