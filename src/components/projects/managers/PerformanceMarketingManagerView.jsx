import React, { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "../../../context/AuthContext";
import API from "../../../services/api";
import ProfessionalLoader from "../../ProfessionalLoader";
import {
  TrendingUp,
  Plus,
  RefreshCw,
  Search,
  X,
  CheckCircle2,
  XCircle,
  BarChart3,
  DollarSign,
  Users,
  Eye,
  Calendar,
  ArrowLeft,
  Trash2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  getLocalDateString,
  refreshManagerLogoutStatus,
} from "../../../utils/managerLogoutStatus";

/* ─── helpers ─────────────────────────────────────────────────────────────── */
const fmt = (n) =>
  n != null ? Number(n).toLocaleString("en-IN") : "—";
const fmtCur = (n) =>
  n != null
    ? "₹ " + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2 })
    : "—";
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

const INITIAL_FORM = {
  clientName: "",
  clientContactNumber: "",
  videoLinks: [""],
  areaName: "",
  isAdRunning: "",
  campaignStartDate: "",
  campaignEndDate: "",
  todayReachObtained: "",
  todayAmountSpend: "",
  reasonNotRunning: "",
  typeOfAds: "",
  leadObtained: "",
  decidedDailyBudget: "",
  leadSentToClient: "",
  startDate: "",
  date: new Date().toISOString().split("T")[0],
};

/* ─── component ───────────────────────────────────────────────────────────── */
export default function PerformanceMarketingManagerView({
  projectId,
  campaignId = null,
  initialProject = null,
  initialReportDate = "",
}) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [project, setProject] = useState(initialProject);
  const [reports, setReports] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [monthlyBudget, setMonthlyBudget] = useState(null);
  const [loading, setLoading] = useState(!initialProject);
  const [submitting, setSubmitting] = useState(false);
  const [campaignCount, setCampaignCount] = useState("1");
  const [campaignNames, setCampaignNames] = useState([""]);
  const [creatingCampaigns, setCreatingCampaigns] = useState(false);
  const submitInFlight = useRef(false);
  const [showForm, setShowForm] = useState(false);
  const [showUnableReasonForm, setShowUnableReasonForm] = useState(false);
  const [unableReason, setUnableReason] = useState("");
  const [unableReasonDate, setUnableReasonDate] = useState(getLocalDateString());
  const [unableReasonScreenshot, setUnableReasonScreenshot] = useState(null);
  const [submittingUnableReason, setSubmittingUnableReason] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [search, setSearch] = useState("");
  const [adTypeFilter, setAdTypeFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [toast, setToast] = useState(null);

  /* toast helper */
  const showToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const handleDeleteProject = async () => {
    if (window.confirm("Are you sure you want to delete this project? This action cannot be undone.")) {
      try {
        await API.delete(`/api/projects/${projectId}`);
        navigate("/projects");
      } catch (err) {
        showToast("error", err.response?.data?.message || err.message || "Failed to delete project.");
      }
    }
  };

  /* ─── load project & reports ─────────────────────────────────────────── */
  const loadData = useCallback(async () => {
    if (!projectId) return;
    if (!initialProject) setLoading(true);
    try {
      const currentDate = getLocalDateString();
      const [year, month] = currentDate.split("-").map(Number);
      const roles = [user?.role, ...(Array.isArray(user?.roles) ? user.roles : [])]
        .filter(Boolean)
        .map((role) => String(role).toUpperCase());
      const canViewMonthlyBudget = roles.some((role) =>
        ["MANAGER", "ADMIN", "HR"].includes(role),
      );
      const budgetRequest = canViewMonthlyBudget
        ? API.get("/api/marketing-reports/monthly-plans", {
            params: { year, month },
          })
        : Promise.resolve(null);
      const [reportsResult, campaignsResult, budgetResult] = await Promise.all([
        campaignId
          ? API.get(`/api/campaigns/${campaignId}/reports`)
          : API.get(`/api/marketing-reports?projectId=${projectId}`),
        API.get(`/api/projects/${projectId}/campaigns`),
        budgetRequest,
      ]);
      const reportData = Array.isArray(reportsResult.data)
        ? reportsResult.data
        : reportsResult.data?.data || [];
      setReports(reportData);
      setCampaigns(campaignsResult.data?.data || []);
      const monthlyPlan = (budgetResult?.data?.data || []).find(
        (plan) => String(plan.projectId) === String(projectId),
      );
      setMonthlyBudget(
        monthlyPlan?.amount != null && Number.isFinite(Number(monthlyPlan.amount))
          ? Number(monthlyPlan.amount)
          : null,
      );
    } catch {
      showToast("error", "Failed to load marketing details.");
    } finally {
      setLoading(false);
    }
  }, [campaignId, initialProject, projectId, user?.role, user?.roles]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /* ─── form helpers ─────────────────────────────────────────────────────── */
  const openCreate = () => {
    if (!campaignId) {
      showToast("error", "Open a campaign before adding a report.");
      return;
    }
    setEditTarget(null);
    setForm({
      ...INITIAL_FORM,
      clientName: project?.clientName || project?.projectName || "",
      clientContactNumber: project?.phone || "",
      date: initialReportDate || getLocalDateString(),
    });
    setShowForm(true);
  };

  const createCampaigns = async (event) => {
    event.preventDefault();
    const count = Number(campaignCount);
    if (!Number.isInteger(count) || count < 1 || count > 50) {
      showToast("error", "Choose a number of campaigns from 1 to 50.");
      return;
    }

    const namesToCreate = campaignNames.slice(0, count).map((name) => name.trim());
    if (namesToCreate.length !== count || namesToCreate.some((name) => !name)) {
      showToast("error", "Enter a name for every campaign.");
      return;
    }

    const existingNames = new Set(
      campaigns.map((campaign) => campaign.name.trim().toLowerCase()),
    );
    const requestedNames = new Set();
    for (const name of namesToCreate) {
      const normalizedName = name.toLowerCase();
      if (existingNames.has(normalizedName) || requestedNames.has(normalizedName)) {
        showToast("error", "Campaign names must be unique within this project.");
        return;
      }
      requestedNames.add(normalizedName);
    }

    setCreatingCampaigns(true);
    let createdCount = 0;
    try {
      for (const name of namesToCreate) {
        await API.post(`/api/projects/${projectId}/campaigns`, { name });
        createdCount += 1;
      }
      showToast(
        "success",
        `${createdCount} campaign${createdCount === 1 ? "" : "s"} created successfully.`,
      );
      await loadData();
    } catch (err) {
      await loadData();
      showToast(
        "error",
        createdCount
          ? `Created ${createdCount} of ${count} campaigns. ${err.response?.data?.message || "The remaining campaigns could not be created."}`
          : err.response?.data?.message || "Failed to create campaigns.",
      );
    } finally {
      setCreatingCampaigns(false);
    }
  };

  const openEdit = (report) => {
    setEditTarget(report);
    setForm({
      clientName: report.clientName || "",
      clientContactNumber: report.clientContactNumber || "",
      videoLinks: Array.isArray(report.videoLinks) && report.videoLinks.length > 0
        ? report.videoLinks
        : report.videoLink
          ? [report.videoLink]
          : [""],
      areaName: report.areaName || "",
      isAdRunning:
        report.isAdRunning === true
          ? "true"
          : report.isAdRunning === false
          ? "false"
          : "",
      campaignStartDate: report.campaignStartDate
        ? report.campaignStartDate.split("T")[0]
        : "",
      campaignEndDate: report.campaignEndDate
        ? report.campaignEndDate.split("T")[0]
        : "",
      todayReachObtained:
        report.todayReachObtained != null ? String(report.todayReachObtained) : "",
      todayAmountSpend:
        report.todayAmountSpend != null ? String(report.todayAmountSpend) : "",
      reasonNotRunning: report.reasonNotRunning || "",
      typeOfAds: report.typeOfAds || "",
      leadObtained: report.leadObtained != null ? String(report.leadObtained) : "",
      decidedDailyBudget: report.decidedDailyBudget != null ? String(report.decidedDailyBudget) : "",
      leadSentToClient: typeof report.leadSentToClient === "boolean" ? String(report.leadSentToClient) : "",
      startDate: report.startDate ? report.startDate.split("T")[0] : "",
      date: report.date ? report.date.split("T")[0] : "",
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitInFlight.current) return;
    if (!["Awareness", "Lead"].includes(form.typeOfAds)) return showToast("error", "Please select Awareness or Lead.");
    if (!["true", "false"].includes(form.isAdRunning)) return showToast("error", "Please select whether the ad is running.");
    if (form.typeOfAds !== "Lead" && form.decidedDailyBudget !== "" && Number(form.decidedDailyBudget) < 0) return showToast("error", "Decided daily budget cannot be negative.");
    if (form.typeOfAds === "Lead" && !["true", "false"].includes(form.leadSentToClient)) return showToast("error", "Please select whether the lead was sent to the client.");
    submitInFlight.current = true;
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        videoLinks: form.videoLinks.map((link) => link.trim()).filter(Boolean),
        projectId,
        clientContactNumber: form.clientContactNumber?.trim() || null,
        todayReachObtained: form.todayReachObtained !== "" ? Number(form.todayReachObtained) : null,
        todayAmountSpend: form.todayAmountSpend !== "" ? Number(form.todayAmountSpend) : null,
        leadObtained: form.leadObtained !== "" ? Number(form.leadObtained) : null,
        decidedDailyBudget: form.typeOfAds === "Lead" ? null : form.decidedDailyBudget !== "" ? Number(form.decidedDailyBudget) : null,
        leadSentToClient: form.leadSentToClient === "true" ? true : form.leadSentToClient === "false" ? false : null,
        startDate: form.startDate || null,
        isAdRunning: form.isAdRunning === "true" ? true : form.isAdRunning === "false" ? false : null,
      };

      if (editTarget) {
        await API.patch(`/api/marketing-reports/${editTarget.id}`, payload);
        showToast("success", "Report updated successfully!");
      } else {
        await API.post(`/api/campaigns/${campaignId}/reports`, payload);
        showToast("success", "Report submitted successfully!");
      }
      await refreshManagerLogoutStatus(true);
      setShowForm(false);
      await loadData();
    } catch (err) {
      showToast("error", err?.response?.data?.message || "Failed to save report.");
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  };

  const handleUnableReasonSubmit = async (event) => {
    event.preventDefault();
    const reason = unableReason.trim();
    if (!campaignId || !projectId || !unableReasonDate || !reason || !unableReasonScreenshot) {
      showToast("error", "Choose a report date, enter a reason, and attach a screenshot.");
      return;
    }

    setSubmittingUnableReason(true);
    try {
      const formData = new FormData();
      formData.append("projectId", projectId);
      formData.append("clientName", project?.clientName || project?.projectName || "");
      formData.append("date", unableReasonDate);
      formData.append("unableToSubmitReason", reason);
      formData.append("screenshot", unableReasonScreenshot);
      await API.post(`/api/campaigns/${campaignId}/reports`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await refreshManagerLogoutStatus(true);
      setShowUnableReasonForm(false);
      setUnableReason("");
      setUnableReasonScreenshot(null);
      await loadData();
      showToast("success", "Your reason was submitted to HR.");
    } catch (err) {
      showToast("error", err?.response?.data?.message || "Failed to submit the reason.");
    } finally {
      setSubmittingUnableReason(false);
    }
  };

  /* ─── filtered list ───────────────────────────────────────────────────── */
  const filtered = reports.filter((r) => {
    const q = search.toLowerCase();
    const reportDateStr = r.date ? new Date(r.date).toISOString().split("T")[0] : "";
    const matchesDate = !dateFilter || reportDateStr === dateFilter;
    
    return matchesDate && (
      !q ||
      r.clientName?.toLowerCase().includes(q) ||
      r.areaName?.toLowerCase().includes(q) ||
      r.typeOfAds?.toLowerCase().includes(q)
    ) && (!adTypeFilter || r.typeOfAds === adTypeFilter);
  });

  /* ─── summary stats ───────────────────────────────────────────────────── */
  const totalSpend = reports.reduce((s, r) => s + (r.todayAmountSpend || 0), 0);
  const totalReach = reports.reduce((s, r) => s + (r.todayReachObtained || 0), 0);
  const totalLeads = reports.reduce((s, r) => s + (r.leadObtained || 0), 0);
  const currentDate = getLocalDateString();
  const [currentYear, currentMonth, currentDay] = currentDate.split("-").map(Number);
  const currentMonthKey = currentDate.slice(0, 7);
  const currentMonthSpend = reports.reduce((spend, report) => {
    if (!report.date) return spend;
    const reportDate = new Date(report.date);
    if (Number.isNaN(reportDate.getTime())) return spend;
    return getLocalDateString(reportDate).slice(0, 7) === currentMonthKey
      ? spend + (Number(report.todayAmountSpend) || 0)
      : spend;
  }, 0);
  const daysInCurrentMonth = new Date(currentYear, currentMonth, 0).getDate();
  const daysLeftThisMonth = Math.max(0, daysInCurrentMonth - currentDay + 1);
  const budgetLeft = monthlyBudget == null ? null : monthlyBudget - currentMonthSpend;
  const dailySpendNeeded = budgetLeft != null && budgetLeft > 0 && daysLeftThisMonth > 0
    ? budgetLeft / daysLeftThisMonth
    : null;
  const activeCampaign = campaigns.find(
    (campaign) => String(campaign.id) === String(campaignId),
  );

  const inputCls =
    "w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3.5 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 transition-all";
  const selectCls =
    "w-full appearance-none bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 transition-all";

  /* ─── render ──────────────────────────────────────────────────────────── */
  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-8 animate-fadeIn pb-20">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-[9999] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl text-sm font-semibold border backdrop-blur-md transition-all ${
            toast.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={18} />
          ) : (
            <XCircle size={18} />
          )}
          {toast.msg}
        </div>
      )}

      {showUnableReasonForm && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <form
            onSubmit={handleUnableReasonSubmit}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Unable to submit this report?</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Select the report date and explain why you could not submit it.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUnableReasonForm(false)}
                className="text-slate-500 hover:text-slate-900"
                aria-label="Close reason form"
              >
                <X />
              </button>
            </div>
            <label htmlFor="campaign-unable-report-date" className="mt-5 block text-sm font-semibold text-slate-700">
              Report date
            </label>
            <input
              id="campaign-unable-report-date"
              type="date"
              required
              value={unableReasonDate}
              onChange={(event) => setUnableReasonDate(event.target.value)}
              disabled={Boolean(initialReportDate)}
              className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
            <label htmlFor="campaign-unable-report-reason" className="mt-4 block text-sm font-semibold text-slate-700">
              Reason
            </label>
            <textarea
              id="campaign-unable-report-reason"
              autoFocus
              required
              rows={5}
              value={unableReason}
              onChange={(event) => setUnableReason(event.target.value)}
              placeholder="Explain why you could not submit this report."
              className="mt-1 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
            <label htmlFor="campaign-unable-report-screenshot" className="mt-4 block text-sm font-semibold text-slate-700">
              Screenshot evidence
            </label>
            <input
              id="campaign-unable-report-screenshot"
              type="file"
              accept="image/*"
              required
              onChange={(event) => setUnableReasonScreenshot(event.target.files?.[0] || null)}
              className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowUnableReasonForm(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingUnableReason}
                className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {submittingUnableReason ? "Submitting..." : "Submit reason"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ACTION BAR */}
      <div className="flex items-center justify-between mb-8">
        <button
          onClick={() => window.history.back()}
          className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition group"
        >
          <ArrowLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
          Back to Projects
        </button>

        <div className="flex items-center gap-3">
          {["ADMIN", "HR", "EA", "COORDINATOR"].includes(user?.role) && (
            <button
              onClick={handleDeleteProject}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-sm font-medium transition shadow-sm"
            >
              <Trash2 size={16} />
              Delete Project
            </button>
          )}

          {campaignId && user?.role === "MANAGER" && (
            <button
              onClick={openCreate}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition shadow-sm"
            >
              <Plus size={16} />
              Add Meta Ads Report
            </button>
          )}
        </div>
      </div>

      {loading && (
        <ProfessionalLoader text="Loading marketing reports..." />
      )}

      {!loading && (
        <>
          {campaignId ? (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-5 py-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-500">
                  Campaign report workspace
                </p>
                <h2 className="mt-1 text-lg font-black text-slate-900">
                  {activeCampaign?.name || "Campaign"}
                </h2>
                {initialReportDate && (
                  <p className="mt-1 text-sm font-semibold text-indigo-700">
                    Scheduled report date: {initialReportDate}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {user?.role === "MANAGER" && (
                  <button
                    type="button"
                    onClick={() => {
                      setUnableReason("");
                      setUnableReasonDate(initialReportDate || getLocalDateString());
                      setUnableReasonScreenshot(null);
                      setShowUnableReasonForm(true);
                    }}
                    className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-2 text-sm font-bold text-orange-700 transition hover:bg-orange-100"
                  >
                    Unable to submit report?
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const scheduledDateQuery = initialReportDate
                      ? `?metaAdsReportDate=${encodeURIComponent(initialReportDate)}`
                      : "";
                    navigate(`/project/${projectId}${scheduledDateQuery}`);
                  }}
                  className="rounded-xl border border-indigo-200 bg-white px-4 py-2 text-sm font-bold text-indigo-700 transition hover:bg-indigo-100"
                >
                  Back to campaigns
                </button>
              </div>
            </div>
          ) : (
            <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Campaigns</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Create campaigns for this project, then open one to enter its reports.
                  </p>
                </div>
                <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700">
                  {campaigns.length} {campaigns.length === 1 ? "campaign" : "campaigns"}
                </span>
              </div>

              {user?.role === "MANAGER" && (
                <form
                  onSubmit={createCampaigns}
                  className="mb-5 flex flex-wrap items-end gap-3 rounded-2xl bg-slate-50 p-4"
                >
                  <label className="w-full max-w-[220px]">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                      Number of campaigns to create
                    </span>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      step="1"
                      value={campaignCount}
                      onChange={(event) => {
                        const value = event.target.value;
                        setCampaignCount(value);
                        const count = Number(value);
                        if (Number.isInteger(count) && count >= 0 && count <= 50) {
                          setCampaignNames((names) =>
                            Array.from({ length: count }, (_, index) => names[index] || ""),
                          );
                        }
                      }}
                      className={inputCls}
                      disabled={creatingCampaigns}
                    />
                  </label>
                  {campaignNames.map((name, index) => (
                    <label key={index} className="w-full max-w-[220px]">
                      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                        Campaign {index + 1} name
                      </span>
                      <input
                        type="text"
                        value={name}
                        onChange={(event) =>
                          setCampaignNames((names) =>
                            names.map((currentName, nameIndex) =>
                              nameIndex === index ? event.target.value : currentName,
                            ),
                          )
                        }
                        placeholder={`Campaign ${index + 1}`}
                        maxLength={100}
                        className={inputCls}
                        disabled={creatingCampaigns}
                      />
                    </label>
                  ))}
                  <button
                    type="submit"
                    disabled={creatingCampaigns}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {creatingCampaigns ? (
                      <RefreshCw size={15} className="animate-spin" />
                    ) : (
                      <Plus size={16} />
                    )}
                    {creatingCampaigns ? "Creating..." : "Create campaigns"}
                  </button>
                </form>
              )}

              {campaigns.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {campaigns.map((campaign) => (
                    <button
                      key={campaign.id}
                      type="button"
                      onClick={() => {
                        const scheduledDateQuery = initialReportDate
                          ? `?metaAdsReportDate=${encodeURIComponent(initialReportDate)}`
                          : "";
                        navigate(`/project/${projectId}/campaign/${campaign.id}${scheduledDateQuery}`);
                      }}
                      className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-300 hover:shadow-md"
                    >
                      <span>
                        <span className="block font-bold text-slate-900 group-hover:text-indigo-700">
                          {campaign.name}
                        </span>
                        <span className="mt-1 block text-xs font-medium text-slate-500">
                          {campaign.reports?.length || 0} reports
                        </span>
                      </span>
                      <TrendingUp
                        size={18}
                        className="text-slate-300 transition group-hover:text-indigo-500"
                      />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm font-medium text-slate-500">
                  No campaigns yet. Choose how many to create above.
                </p>
              )}
            </section>
          )}

          {/* HEADER */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 mb-8">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                <TrendingUp size={22} className="text-indigo-600" />
              </div>
              <div>
                <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 mb-2">
                  Marketing Department
                </span>
                <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
                  {project?.projectName || "Marketing Project"}
                </h1>
                {campaignId && (
                  <p className="mt-1 text-sm font-semibold text-indigo-600">
                    {activeCampaign?.name || "Campaign"}
                  </p>
                )}
              </div>
            </div>
            
            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
              {[
                { icon: BarChart3, label: "Total Reports", value: reports.length, color: "text-indigo-600", bg: "bg-indigo-50" },
                { icon: DollarSign, label: "Total Spend", value: fmtCur(totalSpend), color: "text-pink-600", bg: "bg-pink-50", alert: true },
                { icon: Eye, label: "Total Reach", value: fmt(totalReach), color: "text-cyan-600", bg: "bg-cyan-50" },
                { icon: Users, label: "Total Leads", value: fmt(totalLeads), color: "text-emerald-600", bg: "bg-emerald-50" },
                {
                  icon: DollarSign,
                  label: "Budget This Month",
                  value: monthlyBudget == null ? "Not set" : fmtCur(monthlyBudget),
                  detail: `Spent this month: ${fmtCur(currentMonthSpend)}`,
                  alert: true,
                },
                {
                  icon: DollarSign,
                  label: "Budget Left",
                  value: budgetLeft == null ? "—" : fmtCur(Math.max(0, budgetLeft)),
                  detail: budgetLeft == null
                    ? "Monthly budget not set"
                    : budgetLeft < 0
                      ? `Over budget by ${fmtCur(Math.abs(budgetLeft))}`
                      : dailySpendNeeded == null
                        ? "Monthly budget reached"
                        : `Average ${fmtCur(dailySpendNeeded)} per day to use the balance`,
                  alert: true,
                },
                {
                  icon: Calendar,
                  label: "Days Left This Month",
                  value: `${daysLeftThisMonth} ${daysLeftThisMonth === 1 ? "day" : "days"}`,
                  detail: "Including today",
                  alert: true,
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className={`${s.alert ? "animate-pulse border-red-200 bg-red-50" : "border-slate-100 bg-slate-50"} border rounded-2xl p-5`}
                >
                  <div className={`w-10 h-10 rounded-xl ${s.alert ? "bg-red-100" : s.bg} flex items-center justify-center mb-3`}>
                    <s.icon size={18} className={s.alert ? "text-red-600" : s.color} />
                  </div>
                  <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">{s.label}</p>
                  <p className="text-slate-900 text-lg font-black">{s.value}</p>
                  {s.detail && <p className="mt-1 text-xs font-medium text-red-700">{s.detail}</p>}
                </div>
              ))}
            </div>

          </div>

          {/* Search + refresh */}
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <div className="relative flex-1 max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search reports by client, area or ad type..."
                className="w-full bg-white border border-slate-200 text-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 transition-all"
              />
            </div>
            
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="bg-white border border-slate-200 text-slate-500 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20"
            />
            
            <select value={adTypeFilter} onChange={(e) => setAdTypeFilter(e.target.value)} className="bg-white border border-slate-200 text-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60">
              <option value="">All Ad Types</option>
              <option value="Awareness">Awareness</option>
              <option value="Lead">Lead</option>
            </select>
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-800 transition-all"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
          </div>

          {/* Reports table */}
          {reports.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded-3xl border border-slate-200">
              <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mb-4">
                <TrendingUp size={28} className="text-slate-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-1">No Meta Ads reports yet</h3>
              <p className="text-slate-500 text-sm">Add your first performance report for this campaign.</p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-sm">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200">
                      {["Date","Client","Contact","Area","Ad Running","Type of Ads","Reach","Spend","Leads","Daily Budget","Lead Sent","Start Date","Actions"].map((h) => (
                        <th key={h} className="text-left px-5 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-5 py-4 text-slate-700 whitespace-nowrap">
                          <span className="flex items-center gap-1.5"><Calendar size={13} className="text-slate-400" />{fmtDate(r.date)}</span>
                        </td>
                        <td className="px-5 py-4 text-slate-900 font-semibold">{r.clientName || "—"}</td>
                        <td className="px-5 py-4 text-slate-500 font-mono text-xs">{r.clientContactNumber || "—"}</td>
                        <td className="px-5 py-4 text-slate-600">{r.areaName || "—"}</td>
                        <td className="px-5 py-4">
                          {r.isAdRunning === true ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-bold bg-emerald-50 border border-emerald-100 px-2 py-1 rounded-lg"><CheckCircle2 size={12} /> Yes</span>
                          ) : r.isAdRunning === false ? (
                            <span className="inline-flex items-center gap-1 text-red-700 text-xs font-bold bg-red-50 border border-red-100 px-2 py-1 rounded-lg"><XCircle size={12} /> No</span>
                          ) : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="px-5 py-4 text-slate-600">{r.typeOfAds || "—"}</td>
                        <td className="px-5 py-4 text-indigo-600 font-semibold">{fmt(r.todayReachObtained)}</td>
                        <td className="px-5 py-4 text-pink-600 font-semibold">{fmtCur(r.todayAmountSpend)}</td>
                        <td className="px-5 py-4 text-emerald-600 font-semibold">{fmt(r.leadObtained)}</td>
                        <td className="px-5 py-4 text-slate-700">{fmtCur(r.decidedDailyBudget)}</td>
                        <td className="px-5 py-4">{r.leadSentToClient === true ? "Yes" : r.leadSentToClient === false ? "No" : "—"}</td>
                        <td className="px-5 py-4 text-slate-500 text-xs whitespace-nowrap">{fmtDate(r.startDate || r.campaignStartDate)}</td>
                        
                        <td className="px-5 py-4">
                          <button onClick={() => openEdit(r)} className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold hover:underline transition-colors">Edit</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* ─── Form Modal ─────────────────────────────────────────────────────── */}
      {showForm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">
                {editTarget ? "Edit Meta Ads Report" : "New Meta Ads Report"}
              </h2>
              <button onClick={() => setShowForm(false)} className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Client Contact Number</label>
                  <input type="text" name="clientContactNumber" value={form.clientContactNumber || ''} onChange={(e) => setForm((f) => ({ ...f, clientContactNumber: e.target.value }))} placeholder="e.g. 9876543210" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Client Name</label>
                  <input value={form.clientName} onChange={(e) => setForm((f) => ({ ...f, clientName: e.target.value }))} placeholder="e.g. ABC Corp" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Area Name</label>
                  <input value={form.areaName} onChange={(e) => setForm((f) => ({ ...f, areaName: e.target.value }))} placeholder="e.g. Mumbai North" className={inputCls} />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Video Links</label>
                {form.videoLinks.map((link, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="url"
                      value={link}
                      onChange={(e) => setForm((current) => ({
                        ...current,
                        videoLinks: current.videoLinks.map((value, rowIndex) => rowIndex === index ? e.target.value : value),
                      }))}
                      placeholder="https://..."
                      aria-label={`Video link ${index + 1}`}
                      className={inputCls}
                    />
                    {form.videoLinks.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setForm((current) => ({
                          ...current,
                          videoLinks: current.videoLinks.filter((_, rowIndex) => rowIndex !== index),
                        }))}
                        className="shrink-0 rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove video link ${index + 1}`}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setForm((current) => ({ ...current, videoLinks: [...current.videoLinks, ""] }))}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  <Plus size={14} />
                  Add another link
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Is Ad Running?</label>
                  <select value={form.isAdRunning} onChange={(e) => setForm((f) => ({ ...f, isAdRunning: e.target.value }))} className={selectCls}>
                    <option value="">— Select —</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Type of Ads</label>
                  <select value={form.typeOfAds} onChange={(e) => setForm((f) => ({ ...f, typeOfAds: e.target.value }))} className={selectCls}>
                    <option value="">— Select —</option>
                    <option value="Awareness">Awareness</option>
                    <option value="Lead">Lead</option>
                  </select>
                </div>
              </div>

              {form.isAdRunning === "false" && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Reason Not Running</label>
                  <textarea value={form.reasonNotRunning} onChange={(e) => setForm((f) => ({ ...f, reasonNotRunning: e.target.value }))} rows={2} placeholder="Describe reason..." className={inputCls + " resize-none"} />
                </div>
              )}

              {form.typeOfAds === "Awareness" && (
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Today's Reach</label><input type="number" min="0" value={form.todayReachObtained} onChange={(e) => setForm((f) => ({ ...f, todayReachObtained: e.target.value }))} placeholder="0" className={inputCls} /></div>
                  <div><label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Amount Spent Today (₹)</label><input type="number" min="0" step="0.01" value={form.todayAmountSpend} onChange={(e) => setForm((f) => ({ ...f, todayAmountSpend: e.target.value }))} placeholder="0.00" className={inputCls} /></div>
                </div>
              )}

              {form.typeOfAds === "Lead" && (
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Leads Obtained</label><input type="number" min="0" value={form.leadObtained} onChange={(e) => setForm((f) => ({ ...f, leadObtained: e.target.value }))} placeholder="0" className={inputCls} /></div>
                  <div><label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Lead Sent to Client</label><select value={form.leadSentToClient} onChange={(e) => setForm((f) => ({ ...f, leadSentToClient: e.target.value }))} className={selectCls}><option value="">— Select —</option><option value="true">Yes</option><option value="false">No</option></select></div>
                  <div><label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Amount Spent Today (₹)</label><input type="number" min="0" step="0.01" value={form.todayAmountSpend} onChange={(e) => setForm((f) => ({ ...f, todayAmountSpend: e.target.value }))} placeholder="0.00" className={inputCls} /></div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Campaign Start Date</label><input type="date" value={form.campaignStartDate} onChange={(e) => setForm((f) => ({ ...f, campaignStartDate: e.target.value }))} className={inputCls} /></div>
                <div><label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Report Date</label><input type="date" value={form.date} disabled={!editTarget && Boolean(initialReportDate)} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className={inputCls} /></div>
              </div>

              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors font-semibold text-sm">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm shadow-sm hover:opacity-90 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                  {submitting ? <RefreshCw size={15} className="animate-spin" /> : editTarget ? "Update Details" : "Save Details"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}