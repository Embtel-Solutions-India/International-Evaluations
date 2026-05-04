import React, { useEffect, useState } from "react";
import {
  Settings, Plus, X, Mail, Clock, Server, Globe,
  Layers, Bell, Webhook, Building2,
} from "lucide-react";
import { useDispatch } from "react-redux";
import { getOrgSettings, updateOrgSettings } from "../../api/orgApi.js";
import { showToast } from "../../store/uiSlice.js";
import { useAuth } from "../../hooks/useAuth.js";
import Spinner from "../../components/common/Spinner.jsx";

function SectionHeader({ Icon, title }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <Icon size={16} className="text-brand-600 flex-shrink-0" />
      <h2 className="font-semibold text-gray-900">{title}</h2>
    </div>
  );
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer group">
      <div className="relative flex-shrink-0 mt-0.5">
        <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
        <div className={`w-9 h-5 rounded-full transition-colors ${checked ? 'bg-brand-600' : 'bg-gray-200'}`} />
        <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
      </div>
      <div>
        <p className="text-sm font-medium text-gray-800">{label}</p>
        {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
      </div>
    </label>
  );
}

const BLANK_FORM = {
  companyName: "International Evaluations",
  ceoZoomLink: "",
  eodReportTime: "18:00",
  // SES
  smtpHost: "",
  smtpPort: "587",
  smtpUser: "",
  smtpPass: "",
  fromEmail: "",
  fromName: "International Evaluations",
  inboxEmail: "",
  sesRegion: "us-east-1",
  // Google Workspace
  googleClientId: "",
  googleClientSecret: "",
  googleCallbackUrl: "",
  // Service Configuration
  defaultSlaDays: "14",
  rushSlaDays: "5",
  rushSurchargePercent: "50",
  defaultEvaluationFee: "0",
  // Notification Preferences
  notifyOnNewOrder: true,
  notifyOnStageChange: false,
  notifyOnOverdue: true,
  notifyOnPaymentReceived: true,
  overdueAlertDays: "2",
  // GHL
  ghlWebhookSecret: "",
};

export default function OrgSettings() {
  const { isSuperAdmin, isAdmin } = useAuth();
  const dispatch = useDispatch();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(BLANK_FORM);
  const [newVisa, setNewVisa] = useState("");
  const [newReviewer, setNewReviewer] = useState("");

  const set = (k) => (e) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggle = (k) => () =>
    setForm((f) => ({ ...f, [k]: !f[k] }));

  const load = async () => {
    setLoading(true);
    try {
      const s = await getOrgSettings();
      setSettings(s);
      setForm({
        companyName:    s.companyName    || "International Evaluations",
        ceoZoomLink:    s.ceoZoomLink    || "",
        eodReportTime:  s.eodReportTime  || "18:00",
        // SES
        smtpHost:   s.smtpHost   || "",
        smtpPort:   s.smtpPort?.toString() || "587",
        smtpUser:   s.smtpUser   || "",
        smtpPass:   "",
        fromEmail:  s.fromEmail  || "",
        fromName:   s.fromName   || "International Evaluations",
        inboxEmail: s.inboxEmail || "",
        sesRegion:  s.sesRegion  || "us-east-1",
        // Google Workspace
        googleClientId:     s.googleClientId     || "",
        googleClientSecret: "",
        googleCallbackUrl:  s.googleCallbackUrl  || "",
        // Service Configuration
        defaultSlaDays:       s.defaultSlaDays?.toString()       || "14",
        rushSlaDays:          s.rushSlaDays?.toString()          || "5",
        rushSurchargePercent: s.rushSurchargePercent?.toString() || "50",
        defaultEvaluationFee: s.defaultEvaluationFee?.toString() || "0",
        // Notification Preferences
        notifyOnNewOrder:        s.notifyOnNewOrder        ?? true,
        notifyOnStageChange:     s.notifyOnStageChange     ?? false,
        notifyOnOverdue:         s.notifyOnOverdue         ?? true,
        notifyOnPaymentReceived: s.notifyOnPaymentReceived ?? true,
        overdueAlertDays:        s.overdueAlertDays?.toString() || "2",
        // GHL
        ghlWebhookSecret: "",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        companyName:   form.companyName,
        ceoZoomLink:   form.ceoZoomLink,
        eodReportTime: form.eodReportTime,
        // SES
        smtpHost:   form.smtpHost,
        smtpPort:   parseInt(form.smtpPort) || 587,
        smtpUser:   form.smtpUser,
        fromEmail:  form.fromEmail,
        fromName:   form.fromName,
        inboxEmail: form.inboxEmail,
        sesRegion:  form.sesRegion,
        ...(form.smtpPass ? { smtpPass: form.smtpPass } : {}),
        // Google Workspace
        googleClientId:    form.googleClientId,
        googleCallbackUrl: form.googleCallbackUrl,
        ...(form.googleClientSecret ? { googleClientSecret: form.googleClientSecret } : {}),
        // Service Configuration
        defaultSlaDays:       parseInt(form.defaultSlaDays)       || 14,
        rushSlaDays:          parseInt(form.rushSlaDays)          || 5,
        rushSurchargePercent: parseFloat(form.rushSurchargePercent) || 50,
        defaultEvaluationFee: parseFloat(form.defaultEvaluationFee) || 0,
        // Notification Preferences
        notifyOnNewOrder:        form.notifyOnNewOrder,
        notifyOnStageChange:     form.notifyOnStageChange,
        notifyOnOverdue:         form.notifyOnOverdue,
        notifyOnPaymentReceived: form.notifyOnPaymentReceived,
        overdueAlertDays:        parseInt(form.overdueAlertDays) || 2,
        // GHL
        ...(form.ghlWebhookSecret ? { ghlWebhookSecret: form.ghlWebhookSecret } : {}),
      };
      await updateOrgSettings(payload);
      dispatch(showToast({ message: "Settings saved." }));
      localStorage.setItem("orgSettingsUpdatedAt", Date.now().toString());
      window.dispatchEvent(new Event("org-settings-updated"));
      load();
    } catch {
      dispatch(showToast({ message: "Save failed.", type: "error" }));
    } finally {
      setSaving(false);
    }
  };

  const handleAddVisa = async () => {
    if (!newVisa.trim()) return;
    try {
      await updateOrgSettings({
        visaCategories: [...(settings?.visaCategories || []), newVisa.trim()],
      });
      dispatch(showToast({ message: "Category added." }));
      setNewVisa("");
      load();
    } catch {
      dispatch(showToast({ message: "Failed.", type: "error" }));
    }
  };

  const handleRemoveVisa = async (cat) => {
    try {
      await updateOrgSettings({
        visaCategories: (settings?.visaCategories || []).filter((v) => v !== cat),
      });
      load();
    } catch {
      dispatch(showToast({ message: "Failed.", type: "error" }));
    }
  };

  const handleAddReviewer = async () => {
    if (!newReviewer.trim()) return;
    try {
      await updateOrgSettings({
        internalReviewers: [...(settings?.internalReviewers || []), newReviewer.trim()],
      });
      dispatch(showToast({ message: "Reviewer added." }));
      setNewReviewer("");
      load();
    } catch {
      dispatch(showToast({ message: "Failed.", type: "error" }));
    }
  };

  const handleRemoveReviewer = async (name) => {
    try {
      await updateOrgSettings({
        internalReviewers: (settings?.internalReviewers || []).filter((r) => r !== name),
      });
      load();
    } catch {
      dispatch(showToast({ message: "Failed.", type: "error" }));
    }
  };

  if (!isAdmin && !isSuperAdmin) {
    return <div className="text-center py-24 text-gray-400">Admin access required.</div>;
  }

  if (loading) {
    return <div className="flex justify-center py-16"><Spinner size="lg" /></div>;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-2">
        <Settings size={20} className="text-brand-600" />
        <h1 className="text-xl font-bold text-gray-900">Organization Settings</h1>
      </div>

      <form onSubmit={handleSave} className="space-y-6">

        {/* ── General ─────────────────────────────────────────────────── */}
        <div className="card p-5 space-y-4">
          <SectionHeader Icon={Building2} title="General" />
          <div>
            <label className="label">Company Name</label>
            <input className="input" value={form.companyName} onChange={set("companyName")} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Meeting / Zoom Link</label>
              <input
                className="input"
                type="url"
                placeholder="https://us02web.zoom.us/j/..."
                value={form.ceoZoomLink}
                onChange={set("ceoZoomLink")}
              />
              <p className="text-xs text-gray-400 mt-1">
                Appears as a quick-join button in the navigation bar.
              </p>
            </div>
            <div>
              <label className="label">EOD Auto-generate Time</label>
              <input
                className="input max-w-[120px]"
                type="time"
                value={form.eodReportTime}
                onChange={set("eodReportTime")}
              />
              <p className="text-xs text-gray-400 mt-1">24-hour format.</p>
            </div>
          </div>
        </div>

        {/* ── Amazon SES ──────────────────────────────────────────────── */}
        <div className="card p-5 space-y-4">
          <SectionHeader Icon={Server} title="Amazon SES (Email)" />
          <p className="text-xs text-gray-500 -mt-2">
            Use SES SMTP credentials. Host is typically{" "}
            <span className="font-mono">email-smtp.us-east-1.amazonaws.com</span>.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="label">SES SMTP Host</label>
              <input
                className="input"
                placeholder="email-smtp.us-east-1.amazonaws.com"
                value={form.smtpHost}
                onChange={set("smtpHost")}
              />
            </div>
            <div>
              <label className="label">Port</label>
              <input
                className="input"
                type="number"
                placeholder="587"
                value={form.smtpPort}
                onChange={set("smtpPort")}
              />
            </div>
            <div>
              <label className="label">AWS Region</label>
              <input
                className="input"
                placeholder="us-east-1"
                value={form.sesRegion}
                onChange={set("sesRegion")}
              />
            </div>
            <div>
              <label className="label">SES SMTP Username</label>
              <input
                className="input font-mono text-sm"
                placeholder="AKIA…"
                value={form.smtpUser}
                onChange={set("smtpUser")}
              />
            </div>
            <div>
              <label className="label">SES SMTP Password (leave blank to keep)</label>
              <input
                className="input"
                type="password"
                placeholder="••••••••"
                value={form.smtpPass}
                onChange={set("smtpPass")}
              />
            </div>
            <div>
              <label className="label">From Email</label>
              <input
                className="input"
                type="email"
                placeholder="evaluations@internationalevaluations.com"
                value={form.fromEmail}
                onChange={set("fromEmail")}
              />
            </div>
            <div>
              <label className="label">From Name</label>
              <input
                className="input"
                placeholder="International Evaluations"
                value={form.fromName}
                onChange={set("fromName")}
              />
            </div>
            <div className="col-span-2">
              <label className="label">Inbox / Reply-To Address</label>
              <input
                className="input"
                type="email"
                placeholder="inbox@internationalevaluations.com"
                value={form.inboxEmail}
                onChange={set("inboxEmail")}
              />
              <p className="text-xs text-gray-400 mt-1">
                Client replies are directed to this address.
              </p>
            </div>
          </div>
        </div>

        {/* ── Google Workspace ────────────────────────────────────────── */}
        {isSuperAdmin && (
          <div className="card p-5 space-y-4">
            <SectionHeader Icon={Globe} title="Google Workspace (OAuth2)" />
            <p className="text-xs text-gray-500 -mt-2">
              Required for Google Sign-In. Create credentials at{" "}
              <span className="font-mono">console.cloud.google.com</span>.
            </p>
            <div className="space-y-3">
              <div>
                <label className="label">Client ID</label>
                <input
                  className="input font-mono text-sm"
                  placeholder="xxxxxxxx.apps.googleusercontent.com"
                  value={form.googleClientId}
                  onChange={set("googleClientId")}
                />
              </div>
              <div>
                <label className="label">Client Secret (leave blank to keep)</label>
                <input
                  className="input font-mono text-sm"
                  type="password"
                  placeholder="GOCSPX-…"
                  value={form.googleClientSecret}
                  onChange={set("googleClientSecret")}
                />
              </div>
              <div>
                <label className="label">OAuth Callback URL</label>
                <input
                  className="input font-mono text-sm"
                  placeholder="https://yourdomain.com/api/auth/google/callback"
                  value={form.googleCallbackUrl}
                  onChange={set("googleCallbackUrl")}
                />
              </div>
            </div>
          </div>
        )}

        {/* ── Service Configuration ────────────────────────────────────── */}
        <div className="card p-5 space-y-4">
          <SectionHeader Icon={Layers} title="Service Configuration" />
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Standard SLA (days)</label>
              <input
                className="input"
                type="number"
                min="1"
                value={form.defaultSlaDays}
                onChange={set("defaultSlaDays")}
              />
              <p className="text-xs text-gray-400 mt-1">
                Default deadline applied to new orders.
              </p>
            </div>
            <div>
              <label className="label">Rush SLA (days)</label>
              <input
                className="input"
                type="number"
                min="1"
                value={form.rushSlaDays}
                onChange={set("rushSlaDays")}
              />
            </div>
            <div>
              <label className="label">Rush Surcharge (%)</label>
              <input
                className="input"
                type="number"
                min="0"
                step="5"
                value={form.rushSurchargePercent}
                onChange={set("rushSurchargePercent")}
              />
            </div>
            <div>
              <label className="label">Default Evaluation Fee ($)</label>
              <input
                className="input"
                type="number"
                min="0"
                step="0.01"
                value={form.defaultEvaluationFee}
                onChange={set("defaultEvaluationFee")}
              />
            </div>
          </div>
        </div>

        {/* ── Notification Preferences ─────────────────────────────────── */}
        <div className="card p-5 space-y-4">
          <SectionHeader Icon={Bell} title="Notification Preferences" />
          <div className="space-y-4">
            <Toggle
              label="New order received"
              description="Email the team when a new evaluation order is created."
              checked={form.notifyOnNewOrder}
              onChange={toggle("notifyOnNewOrder")}
            />
            <Toggle
              label="Stage changes"
              description="Notify when an order moves to a new pipeline stage."
              checked={form.notifyOnStageChange}
              onChange={toggle("notifyOnStageChange")}
            />
            <Toggle
              label="Overdue orders"
              description="Alert the assigned team when an SLA deadline is approaching or missed."
              checked={form.notifyOnOverdue}
              onChange={toggle("notifyOnOverdue")}
            />
            <Toggle
              label="Payment received"
              description="Notify when an order is marked as paid."
              checked={form.notifyOnPaymentReceived}
              onChange={toggle("notifyOnPaymentReceived")}
            />
          </div>
          <div>
            <label className="label">Overdue alert — days before SLA</label>
            <input
              className="input max-w-[100px]"
              type="number"
              min="0"
              value={form.overdueAlertDays}
              onChange={set("overdueAlertDays")}
            />
            <p className="text-xs text-gray-400 mt-1">
              Send alert this many days before the SLA deadline. Set 0 to alert only on the day.
            </p>
          </div>
        </div>

        {/* ── GoHighLevel Webhook ──────────────────────────────────────── */}
        {isSuperAdmin && (
          <div className="card p-5 space-y-4">
            <SectionHeader Icon={Webhook} title="GoHighLevel Webhook" />
            <div>
              <label className="label">Webhook Secret (HMAC SHA-256, leave blank to keep)</label>
              <input
                className="input font-mono text-sm"
                type="password"
                placeholder="Enter new secret to update…"
                value={form.ghlWebhookSecret}
                onChange={set("ghlWebhookSecret")}
              />
              <p className="text-xs text-gray-400 mt-1">
                Endpoint:{" "}
                <span className="font-mono text-gray-600">/api/webhooks/gohighlevel</span>
              </p>
            </div>
          </div>
        )}

        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Saving…" : "Save Settings"}
        </button>
      </form>

      {/* ── Visa Categories ──────────────────────────────────────────────── */}
      <div className="card p-5">
        <h2 className="font-semibold text-gray-900 mb-1">Visa Categories</h2>
        <p className="text-xs text-gray-500 mb-4">Used to tag evaluation orders by immigration pathway.</p>
        <div className="flex flex-wrap gap-2 mb-3">
          {(settings?.visaCategories || []).map((cat) => (
            <span
              key={cat}
              className="flex items-center gap-1 bg-brand-50 text-brand-700 border border-brand-200 text-sm px-3 py-1 rounded-full"
            >
              {cat}
              <button onClick={() => handleRemoveVisa(cat)} className="ml-1 hover:text-red-600 transition-colors">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            className="input max-w-[200px] text-sm"
            placeholder="e.g. H-1B, EB-2…"
            value={newVisa}
            onChange={(e) => setNewVisa(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddVisa())}
          />
          <button onClick={handleAddVisa} className="btn-secondary text-sm flex items-center gap-1">
            <Plus size={14} /> Add
          </button>
        </div>
      </div>

      {/* ── Internal Reviewers ──────────────────────────────────────────── */}
      <div className="card p-5">
        <h2 className="font-semibold text-gray-900 mb-1">Internal Reviewers</h2>
        <p className="text-xs text-gray-500 mb-4">Names available as reviewer options on evaluation orders.</p>
        <div className="flex flex-wrap gap-2 mb-3">
          {(settings?.internalReviewers || []).map((name) => (
            <span
              key={name}
              className="flex items-center gap-1 bg-gray-100 text-gray-700 border border-gray-200 text-sm px-3 py-1 rounded-full"
            >
              {name}
              <button onClick={() => handleRemoveReviewer(name)} className="ml-1 hover:text-red-600 transition-colors">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            className="input max-w-[200px] text-sm"
            placeholder="Reviewer name…"
            value={newReviewer}
            onChange={(e) => setNewReviewer(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddReviewer())}
          />
          <button onClick={handleAddReviewer} className="btn-secondary text-sm flex items-center gap-1">
            <Plus size={14} /> Add
          </button>
        </div>
      </div>
    </div>
  );
}
