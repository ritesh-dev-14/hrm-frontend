import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  FolderOpen,
  Loader2,
  Package,
  Search,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Sparkles,
  Eye,
  CheckCircle,
  XCircle,
  X,
  FileText,
  FileAudio,
} from "lucide-react";
import API from "../../services/api";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import ProfessionalLoader from "../../components/ProfessionalLoader";

// ─────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────
const todayISO = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const dateParts = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
};

const dateKey = (date) => String(date || "").slice(0, 10);

const formatDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    : "—";

const parseLinks = (value) =>
  value
    .split(",")
    .map((link) => link.trim())
    .filter(Boolean);

const getSafeExternalUrl = (value) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

const normalizeUrlList = (value) => {
  if (Array.isArray(value)) return value.filter((url) => typeof url === "string");
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((url) => typeof url === "string") : [];
  } catch {
    return [];
  }
};

const parseWeeklyClients = (clients) => {
  if (Array.isArray(clients)) return clients;
  if (typeof clients !== "string") return [];
  try {
    const parsed = JSON.parse(clients);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const loadCalendarUploads = async () => {
  const sheetsRes = await API.get("/api/monthly-sheets/uploads?activeProjectsOnly=true");
  const sheets = sheetsRes.data?.data || [];
  return sheets.flatMap((sheet) =>
    (sheet.days || []).map((day) => ({
      id: `${sheet.id}-${day.id}`,
      projectId: sheet.projectId,
      sheetId: sheet.id,
      dayId: day.id,
      projectName: sheet.projectName,
      clientName: sheet.clientName || "-",
      uploadDate: day.date,
      title: day.title,
      reelType: day.reelType || null,
      postType: day.postType || null,
      videoType: day.videoType || null,
      contentUploadLinks: day.contentUploadLinks || [],
      videoUploadLinks: day.videoUploadLinks || [],
      uploadStatus: day.uploadStatus || "PENDING",
      uploadRejectReason: day.uploadRejectReason,
      uploadRetryDate: day.uploadRetryDate,
    })),
  );
};

// ─────────────────────────────────────────────────────────
// Single Upload Card
// ─────────────────────────────────────────────────────────
function UploadCard({ item, user, onUpdateStatus }) {
  const [expanded, setExpanded] = useState(false);

  const isToday =
    new Date(item.uploadDate).toISOString().slice(0, 10) === todayISO();
  const canManage = ["MANAGER", "HR"].includes(user?.role);

  const contentLinks = item.contentUploadLinks || [];
  const videoLinks = item.videoUploadLinks || [];
  const hasLinks = contentLinks.length > 0 || videoLinks.length > 0;

  // Determine styling based on status
  let cardStyles = "border-slate-200 bg-white";
  let statusBadge = null;

  if (item.uploadStatus === "APPROVED") {
    cardStyles = "border-green-300 ring-1 ring-green-200 bg-green-50/30";
    statusBadge = (
      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700 flex items-center gap-1">
        <CheckCircle size={12} /> APPROVED
      </span>
    );
  } else if (item.uploadStatus === "REJECTED") {
    cardStyles = "border-red-300 ring-1 ring-red-200 bg-red-50/30";
    statusBadge = (
      <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700 flex items-center gap-1">
        <XCircle size={12} /> REJECTED
      </span>
    );
  } else if (item.isRetry) {
    cardStyles = "border-amber-300 ring-1 ring-amber-200 bg-amber-50/30";
    statusBadge = (
      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700 flex items-center gap-1">
        RETRY DUE
      </span>
    );
  } else if (isToday) {
    cardStyles = "border-indigo-300 ring-1 ring-indigo-200 bg-white";
  }

  return (
    <div
      className={`rounded-2xl border shadow-sm transition-all ${cardStyles}`}
    >
      {isToday && (!item.uploadStatus || item.uploadStatus === "PENDING") && (
        <div className="flex items-center gap-2 rounded-t-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2">
          <span className="text-xs font-bold text-white tracking-wide">
            {item.isRetry ? "RETRY UPLOAD DUE TODAY" : "📌 TODAY'S UPLOAD"}
          </span>
        </div>
      )}

      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div
            role="button"
            tabIndex={0}
            aria-expanded={expanded}
            onClick={() => setExpanded((previous) => !previous)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setExpanded((previous) => !previous);
              }
            }}
            className="flex-1 min-w-0 cursor-pointer rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title={hasLinks ? "Click to view uploaded links" : "No upload links added yet"}
          >
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
                {item.projectName}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {item.clientName}
              </span>
              {statusBadge}
            </div>

            <div className="flex flex-wrap gap-4 text-sm text-slate-500 mb-3">
              <span className="flex items-center gap-1.5">
                <CalendarDays
                  size={14}
                  className={
                    item.uploadStatus === "APPROVED"
                      ? "text-green-500"
                      : item.uploadStatus === "REJECTED"
                        ? "text-red-500"
                        : "text-indigo-400"
                  }
                />
                {formatDate(item.uploadDate)}
              </span>
              <span className="flex items-center gap-1.5">
                <Package
                  size={14}
                  className={
                    item.uploadStatus === "APPROVED"
                      ? "text-green-500"
                      : item.uploadStatus === "REJECTED"
                        ? "text-red-500"
                        : "text-indigo-400"
                  }
                />
                {(() => {
                  // Derive label from reelType / postType from the monthly sheet day
                  const parts = [];
                  if (item.reelType && item.reelType !== "NONE") parts.push("Reel");
                  if (item.postType && item.postType !== "NONE") parts.push("Post");
                  if (item.videoType && item.videoType !== "NONE" && parts.length === 0) parts.push("Video");
                  // Fallback to explicit upload items (dataType array) if present
                  if (parts.length === 0 && item.items && item.items.length > 0) {
                    return item.items
                      .map((i) => i.platform ? `${i.dataType} (${i.platform})` : i.dataType)
                      .join(" · ");
                  }
                  return parts.length > 0 ? parts.join(" · ") : "Upload";
                })()}
              </span>
            </div>

            {item.uploadStatus === "REJECTED" && item.uploadRejectReason && (
              <div className="mt-2 text-sm text-red-600 bg-red-50 p-2 rounded-lg border border-red-100 inline-block">
                <strong>Reason:</strong> {item.uploadRejectReason}
              </div>
            )}
            {item.isRetry && (
              <div className="mt-2 text-sm text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-100 inline-block">
                <strong>Carried over from {formatDate(item.originalUploadDate)}.</strong>
                {item.uploadRejectReason ? ` ${item.uploadRejectReason}` : " It was not uploaded by its scheduled date."}
              </div>
            )}
            <span className="mt-1 inline-block text-xs font-semibold text-indigo-600">
              {hasLinks
                ? `${contentLinks.length + videoLinks.length} link${contentLinks.length + videoLinks.length === 1 ? "" : "s"} · Click to view`
                : "Click to view upload details"}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canManage &&
              (!item.uploadStatus || item.uploadStatus === "PENDING") && (
                <div className="flex gap-2 mr-2">
                  <button
                    onClick={() => onUpdateStatus(item, "APPROVED")}
                    className="p-1.5 rounded-lg text-green-500 hover:text-green-700 hover:bg-green-100 transition"
                    title="Approve Upload"
                  >
                    <CheckCircle size={20} />
                  </button>
                  <button
                    onClick={() => onUpdateStatus(item, "REJECTED")}
                    className="p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-100 transition"
                    title="Reject Upload"
                  >
                    <XCircle size={20} />
                  </button>
                </div>
              )}

            {hasLinks && (
              <button
                onClick={() => setExpanded((p) => !p)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            )}
          </div>
        </div>

        {/* Links List */}
        {expanded && (
          <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
            {!hasLinks && (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                No upload links have been added yet.
              </p>
            )}
            {contentLinks.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Eye size={16} /> Content Uploads
                </div>
                <div className="flex flex-wrap gap-2">
                  {contentLinks.map((link, index) => (
                    getSafeExternalUrl(link) ? (
                      <a
                        key={index}
                        href={getSafeExternalUrl(link)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-indigo-700 hover:bg-indigo-50 transition"
                      >
                        <ExternalLink size={14} />
                        <span className="break-all">{link}</span>
                      </a>
                    ) : (
                      <span
                        key={index}
                        className="inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"
                      >
                        <span className="break-all">{link}</span>
                      </span>
                    )
                  ))}
                </div>
              </div>
            )}

            {videoLinks.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Sparkles size={16} /> Video Uploads
                </div>
                <div className="flex flex-wrap gap-2">
                  {videoLinks.map((link, index) => (
                    getSafeExternalUrl(link) ? (
                      <a
                        key={index}
                        href={getSafeExternalUrl(link)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-indigo-700 hover:bg-indigo-50 transition"
                      >
                        <ExternalLink size={14} />
                        <span className="break-all">{link}</span>
                      </a>
                    ) : (
                      <span
                        key={index}
                        className="inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"
                      >
                        <span className="break-all">{link}</span>
                      </span>
                    )
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SeoReportUploadCard({ item }) {
  const sheetUrl = getSafeExternalUrl(item.sheetUrl);
  const screenshotUrl = getSafeExternalUrl(item.screenshotUrl);
  const projectName = item.project?.projectName || "SEO project";
  const clientName = item.project?.clientName;

  return (
    <article className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">{projectName}</h3>
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
              Report uploaded
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {clientName ? `${clientName} · ` : ""}
            {formatDate(item.checkDate)}
            {item.manager?.name ? ` · Submitted by ${item.manager.name}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
            <span>Ranking: <strong className="text-slate-800">{item.rankingNo}</strong></span>
            {item.keywords?.length > 0 && (
              <span>Keywords: {item.keywords.join(", ")}</span>
            )}
          </div>
          {item.remarks && (
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{item.remarks}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {sheetUrl && (
              <a
                href={sheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
              >
                <FileText size={14} /> Open report sheet
              </a>
            )}
            {screenshotUrl && (
              <a
                href={screenshotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                <Eye size={14} /> View screenshot
              </a>
            )}
          </div>
        </div>
        {screenshotUrl && (
          <a
            href={screenshotUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block h-28 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:w-40"
            aria-label={`View SEO report screenshot for ${projectName}`}
          >
            <img src={screenshotUrl} alt="" className="h-full w-full object-cover" />
          </a>
        )}
      </div>
    </article>
  );
}

function MetaAdsReportUploadCard({ item }) {
  const projectName = item.project?.projectName || "Meta Ads project";
  const screenshotUrl = getSafeExternalUrl(item.unableToSubmitScreenshotUrl);
  const videoLinks = normalizeUrlList(item.videoLinks);
  if (item.videoLink && !videoLinks.includes(item.videoLink)) videoLinks.unshift(item.videoLink);

  return (
    <article className="overflow-hidden rounded-2xl border border-orange-200 bg-white shadow-sm">
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">{projectName}</h3>
            <p className="mt-1 text-xs text-slate-500">
              {item.project?.clientName ? `${item.project.clientName} · ` : ""}
              {formatDate(item.date)}
              {item.manager?.name ? ` · Submitted by ${item.manager.name}` : ""}
            </p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
            item.unableToSubmitReason
              ? "bg-amber-100 text-amber-700"
              : item.approvalStatus === "REJECTED"
                ? "bg-rose-100 text-rose-700"
                : "bg-emerald-100 text-emerald-700"
          }`}>
            {item.unableToSubmitReason
              ? "Unable to submit"
              : item.approvalStatus === "REJECTED"
                ? "Needs revision"
                : "Report submitted"}
          </span>
        </div>
        {item.unableToSubmitReason ? (
          <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">{item.unableToSubmitReason}</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
            <span>Ad running: <strong>{item.isAdRunning === null ? "—" : item.isAdRunning ? "Yes" : "No"}</strong></span>
            {item.typeOfAds && <span>Type: <strong>{item.typeOfAds}</strong></span>}
            {item.todayReachObtained != null && <span>Reach: <strong>{item.todayReachObtained}</strong></span>}
            {item.todayAmountSpend != null && <span>Spend: <strong>₹{item.todayAmountSpend}</strong></span>}
            {item.leadObtained != null && <span>Leads: <strong>{item.leadObtained}</strong></span>}
            {item.decidedDailyBudget != null && <span>Daily budget: <strong>₹{item.decidedDailyBudget}</strong></span>}
            {item.leadSentToClient != null && <span>Lead sent: <strong>{item.leadSentToClient ? "Yes" : "No"}</strong></span>}
          </div>
        )}
        {item.reasonNotRunning && (
          <p className="mt-2 text-sm text-slate-500">Not running: {item.reasonNotRunning}</p>
        )}
        {item.reviewNote && (
          <p className="mt-2 text-sm text-rose-600">Review note: {item.reviewNote}</p>
        )}
        {(videoLinks.length > 0 || screenshotUrl) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {videoLinks.map((link, index) => {
              const safeUrl = getSafeExternalUrl(link);
              return safeUrl ? (
                <a
                  key={`${link}-${index}`}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100"
                >
                  <ExternalLink size={14} /> Open video {index + 1}
                </a>
              ) : null;
            })}
            {screenshotUrl && (
              <a
                href={screenshotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                <Eye size={14} /> View evidence
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function WeeklyVoiceUploadCard({ item }) {
  const clients = parseWeeklyClients(item.clients);
  const audioUrls = normalizeUrlList(item.audioUrls);
  if (item.audioUrl && !audioUrls.includes(item.audioUrl)) audioUrls.unshift(item.audioUrl);
  const screenshotUrls = normalizeUrlList(item.screenshots);

  return (
    <article className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            {clients.map((client) => client.name || client.id).filter(Boolean).join(", ") || item.department}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {item.department} · Week {item.weekNumber}, {item.year}
            {item.manager?.name ? ` · Submitted by ${item.manager.name}` : ""}
            {item.scheduledDate || item.reportDate
              ? ` · ${formatDate(item.scheduledDate || item.reportDate)}`
              : ""}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
          item.status === "Unable to Submit"
            ? "bg-amber-100 text-amber-700"
            : item.qaStatus === "REJECTED"
              ? "bg-rose-100 text-rose-700"
              : "bg-emerald-100 text-emerald-700"
        }`}>
          {item.status === "Unable to Submit" ? "Unable to Submit" : item.qaStatus === "REJECTED" ? "Needs Revision" : "Submitted"}
        </span>
      </div>
      {clients.some((client) => client.reason) && (
        <p className="mt-2 text-sm text-slate-600">
          {clients.map((client) => client.reason).filter(Boolean).join(" · ")}
        </p>
      )}
      {item.qaFeedback && (
        <p className="mt-2 text-sm text-rose-600">QA feedback: {item.qaFeedback}</p>
      )}
      {(audioUrls.length > 0 || screenshotUrls.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {audioUrls.map((value, index) => {
            const url = getSafeExternalUrl(value);
            return url ? (
              <a key={`${item.id}-audio-${index}`} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100">
                <FileAudio size={14} /> Recording {index + 1}
              </a>
            ) : null;
          })}
          {screenshotUrls.map((value, index) => {
            const url = getSafeExternalUrl(value);
            return url ? (
              <a key={`${item.id}-screenshot-${index}`} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200">
                <Eye size={14} /> Screenshot {index + 1}
              </a>
            ) : null;
          })}
        </div>
      )}
    </article>
  );
}

// ─────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────
const HrUploads = ({ embedded = false }) => {
  const { user } = useAuth();
  const isManager = user?.role === "MANAGER";
  const canViewSeoUploads = [user?.role, ...(user?.roles || [])].some((role) =>
    ["ADMIN", "HR", "MANAGER", "EA", "COORDINATOR"].includes(String(role || "").toUpperCase()),
  );
  const canViewWeeklyVoiceUploads = canViewSeoUploads;
  const [activeUploadType, setActiveUploadType] = useState("content");
  const [uploads, setUploads] = useState([]);
  const [seoUploads, setSeoUploads] = useState([]);
  const [metaAdsUploads, setMetaAdsUploads] = useState([]);
  const [weeklyVoiceUploads, setWeeklyVoiceUploads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seoLoading, setSeoLoading] = useState(false);
  const [metaAdsLoading, setMetaAdsLoading] = useState(false);
  const [weeklyVoiceLoading, setWeeklyVoiceLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [today, setToday] = useState(todayISO());
  const [filterMode, setFilterMode] = useState("date"); // "date" | "all"

  // Rejection Modal State
  const [rejectItem, setRejectItem] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  // Approval Modal State
  const [approveItem, setApproveItem] = useState(null);
  const [approveContentLinks, setApproveContentLinks] = useState("");
  const [approveVideoLinks, setApproveVideoLinks] = useState("");
  const approveContentLinkList = parseLinks(approveContentLinks);
  const approveVideoLinkList = parseLinks(approveVideoLinks);
  const hasApproveLinks =
    approveContentLinkList.length > 0 || approveVideoLinkList.length > 0;

  // ── Fetch from Content Calendar (Monthly Sheets) ─────────
  const fetchUploads = async () => {
    setLoading(true);
    try {
      setUploads(await loadCalendarUploads());
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load uploads");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadInitialUploads = async () => {
      try {
        const loadedUploads = await loadCalendarUploads();
        if (active) setUploads(loadedUploads);
      } catch (error) {
        if (active) toast.error(error.response?.data?.message || "Failed to load uploads");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitialUploads();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (activeUploadType !== "seo") return undefined;
    let active = true;
    const loadSeoUploads = async () => {
      setSeoLoading(true);
      try {
        const response = await API.get("/api/seo-reports/uploads");
        if (active) setSeoUploads(response.data?.data || []);
      } catch (error) {
        if (active) toast.error(error.response?.data?.message || "Failed to load SEO reports");
      } finally {
        if (active) setSeoLoading(false);
      }
    };
    loadSeoUploads();
    return () => {
      active = false;
    };
  }, [activeUploadType]);

  useEffect(() => {
    if (activeUploadType !== "meta-ads") return undefined;
    let active = true;
    const loadMetaAdsUploads = async () => {
      setMetaAdsLoading(true);
      try {
        const response = await API.get("/api/marketing-reports/uploads");
        if (active) setMetaAdsUploads(response.data?.data || []);
      } catch (error) {
        if (active) toast.error(error.response?.data?.message || "Failed to load Meta Ads reports");
      } finally {
        if (active) setMetaAdsLoading(false);
      }
    };
    loadMetaAdsUploads();
    return () => {
      active = false;
    };
  }, [activeUploadType]);

  useEffect(() => {
    if (activeUploadType !== "weekly-voice") return undefined;
    let active = true;
    const loadWeeklyVoiceUploads = async () => {
      setWeeklyVoiceLoading(true);
      try {
        const response = await API.get("/api/weekly-voice-reports/uploads");
        if (active) setWeeklyVoiceUploads(response.data?.data || []);
      } catch (error) {
        if (active) toast.error(error.response?.data?.message || "Failed to load weekly voice reports");
      } finally {
        if (active) setWeeklyVoiceLoading(false);
      }
    };
    loadWeeklyVoiceUploads();
    return () => {
      active = false;
    };
  }, [activeUploadType]);

  const projectOptions = useMemo(() => {
    const projectsById = new Map();
    if (activeUploadType === "seo") {
      seoUploads.forEach((report) => {
        if (report.projectId && !projectsById.has(report.projectId)) {
          projectsById.set(report.projectId, {
            id: report.projectId,
            projectName: report.project?.projectName || "SEO project",
            clientName: report.project?.clientName || "-",
          });
        }
      });
    } else if (activeUploadType === "meta-ads") {
      metaAdsUploads.forEach((report) => {
        if (report.projectId && !projectsById.has(report.projectId)) {
          projectsById.set(report.projectId, {
            id: report.projectId,
            projectName: report.project?.projectName || "Meta Ads project",
            clientName: report.project?.clientName || "-",
          });
        }
      });
    } else if (activeUploadType === "weekly-voice") {
      weeklyVoiceUploads.forEach((report) => {
        parseWeeklyClients(report.clients).forEach((client) => {
          if (client.id && !projectsById.has(client.id)) {
            projectsById.set(client.id, {
              id: client.id,
              projectName: client.name || "Weekly voice project",
              clientName: report.department,
            });
          }
        });
      });
    } else {
      uploads.forEach((upload) => {
        if (upload.projectId && !projectsById.has(upload.projectId)) {
          projectsById.set(upload.projectId, {
            id: upload.projectId,
            projectName: upload.projectName,
            clientName: upload.clientName,
          });
        }
      });
    }
    return [...projectsById.values()].sort((a, b) => a.projectName.localeCompare(b.projectName));
  }, [activeUploadType, metaAdsUploads, seoUploads, uploads, weeklyVoiceUploads]);

  const projectUploads = useMemo(
    () => selectedProjectId
      ? uploads.filter((upload) => upload.projectId === selectedProjectId)
      : uploads,
    [uploads, selectedProjectId],
  );

  const projectSeoUploads = useMemo(
    () => selectedProjectId
      ? seoUploads.filter((report) => report.projectId === selectedProjectId)
      : seoUploads,
    [seoUploads, selectedProjectId],
  );

  const projectWeeklyVoiceUploads = useMemo(
    () => selectedProjectId
      ? weeklyVoiceUploads.filter((report) =>
        parseWeeklyClients(report.clients).some((client) => String(client.id) === selectedProjectId),
      )
      : weeklyVoiceUploads,
    [weeklyVoiceUploads, selectedProjectId],
  );

  const projectMetaAdsUploads = useMemo(
    () => selectedProjectId
      ? metaAdsUploads.filter((report) => report.projectId === selectedProjectId)
      : metaAdsUploads,
    [metaAdsUploads, selectedProjectId],
  );

  useEffect(() => {
    const interval = setInterval(() => {
      const nextToday = todayISO();
      if (nextToday !== today) {
        setToday(nextToday);
        setSelectedDate((currentDate) =>
          currentDate === today ? nextToday : currentDate,
        );
      }
    }, 60_000);

    return () => clearInterval(interval);
  }, [today]);

  // ── Update Status Handler ───────────────────────────────
  const handleUpdateStatus = async (item, status, reason = "", extraData = {}) => {
    if (status === "REJECTED" && !reason) {
      setRejectItem(item);
      setRejectReason("");
      return;
    }

    if (status === "APPROVED" && !extraData.isModalSubmit) {
      setApproveItem(item);
      setApproveContentLinks(item.contentUploadLinks ? item.contentUploadLinks.join(", ") : "");
      setApproveVideoLinks(item.videoUploadLinks ? item.videoUploadLinks.join(", ") : "");
      return;
    }

    setIsUpdating(true);
    try {
      const payload = {
        uploadStatus: status,
        uploadRejectReason: reason,
      };

      if (status === "APPROVED") {
        if (extraData.contentUploadLinks !== undefined) {
          payload.contentUploadLinks = extraData.contentUploadLinks;
        }
        if (extraData.videoUploadLinks !== undefined) {
          payload.videoUploadLinks = extraData.videoUploadLinks;
        }
      }

      await API.patch(
        `/api/projects/${item.projectId}/monthly-sheets/${item.sheetId}/days/${item.dayId}/upload-status`,
        payload
      );

      toast.success(
        status === "REJECTED"
          ? "Upload rejected; a retry is now due the next day. Other calendar dates were not changed."
          : `Upload ${status.toLowerCase()} successfully`,
      );
      await fetchUploads();

      setRejectItem(null);
      setRejectReason("");
      setApproveItem(null);
      setApproveContentLinks("");
      setApproveVideoLinks("");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update status");
    } finally {
      setIsUpdating(false);
    }
  };

  const submitRejection = () => {
    if (!rejectReason.trim()) {
      toast.error("Please provide a rejection reason");
      return;
    }
    handleUpdateStatus(rejectItem, "REJECTED", rejectReason);
  };

  const submitApproval = () => {
    if (!hasApproveLinks) {
      toast.error("Please provide at least one post or video upload link");
      return;
    }

    handleUpdateStatus(approveItem, "APPROVED", "", {
      isModalSubmit: true,
      contentUploadLinks: approveContentLinkList,
      videoUploadLinks: approveVideoLinkList,
    });
  };

  // ── Filter ────────────────────────────────────────────
  const filteredUploads = useMemo(() => {
    const retries = projectUploads.flatMap((item) => {
      if (item.uploadStatus === "APPROVED") return [];

      const originalDate = dateKey(item.uploadDate);
      if (originalDate.slice(0, 7) !== today.slice(0, 7)) return [];

      const storedRetryDate = dateKey(item.uploadRetryDate);
      const retryDate = storedRetryDate || (
        item.uploadStatus === "PENDING" && originalDate < today ? today : ""
      );
      if (!retryDate) return [];

      return [{
        ...item,
        id: `${item.id}-retry`,
        originalUploadDate: item.uploadDate,
        uploadDate: retryDate < today ? today : retryDate,
        uploadStatus: "PENDING",
        isRetry: true,
      }];
    });

    let list = [...projectUploads, ...retries];

    if (filterMode === "date" && selectedDate) {
      list = list.filter((u) => {
        return dateKey(u.uploadDate) === selectedDate;
      });
    }

    if (search.trim()) {
      const term = search.toLowerCase();
      list = list.filter((u) =>
        [
          u.projectName,
          u.clientName,
          u.title,
          ...(u.contentUploadLinks || []),
          ...(u.videoUploadLinks || []),
        ].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(term),
        ),
      );
    }

    return list.sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate));
  }, [projectUploads, selectedDate, search, filterMode, today]);

  const filteredSeoUploads = useMemo(() => {
    let list = [...projectSeoUploads];
    if (filterMode === "date" && selectedDate) {
      list = list.filter((report) => dateKey(report.checkDate) === selectedDate);
    }
    if (search.trim()) {
      const term = search.toLowerCase();
      list = list.filter((report) =>
        [
          report.project?.projectName,
          report.project?.clientName,
          report.manager?.name,
          report.keywords?.join(" "),
          report.remarks,
          report.rankingNo,
        ].some((value) => String(value || "").toLowerCase().includes(term)),
      );
    }
    return list.sort((a, b) => new Date(b.checkDate) - new Date(a.checkDate));
  }, [projectSeoUploads, selectedDate, search, filterMode]);

  const filteredWeeklyVoiceUploads = useMemo(() => {
    let list = [...projectWeeklyVoiceUploads];
    if (filterMode === "date" && selectedDate) {
      list = list.filter((report) => dateKey(report.scheduledDate || report.reportDate) === selectedDate);
    }
    if (search.trim()) {
      const term = search.toLowerCase();
      list = list.filter((report) =>
        [
          report.department,
          report.manager?.name,
          report.year,
          report.weekNumber,
          ...parseWeeklyClients(report.clients).flatMap((client) => [client.name, client.reason]),
        ].some((value) => String(value || "").toLowerCase().includes(term)),
      );
    }
    return list.sort((a, b) =>
      new Date(b.scheduledDate || b.reportDate) - new Date(a.scheduledDate || a.reportDate),
    );
  }, [projectWeeklyVoiceUploads, selectedDate, search, filterMode]);

  const filteredMetaAdsUploads = useMemo(() => {
    let list = [...projectMetaAdsUploads];
    if (filterMode === "date" && selectedDate) {
      list = list.filter((report) => dateKey(report.date) === selectedDate);
    }
    if (search.trim()) {
      const term = search.toLowerCase();
      list = list.filter((report) =>
        [
          report.project?.projectName,
          report.project?.clientName,
          report.manager?.name,
          report.clientName,
          report.typeOfAds,
          report.unableToSubmitReason,
          ...(report.videoLinks || []),
        ].some((value) => String(value || "").toLowerCase().includes(term)),
      );
    }
    return list.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [projectMetaAdsUploads, selectedDate, search, filterMode]);

  const stats = useMemo(() => {
    const currentMonthPrefix = today.slice(0, 7);
    const thisMonthUploads = projectUploads.filter(
      (u) => String(u.uploadDate || "").slice(0, 7) === currentMonthPrefix
    );
    const total = thisMonthUploads.length;
    const done = thisMonthUploads.filter((u) => u.uploadStatus === "APPROVED").length;
    const pending = total - done;

    return { total, done, pending };
  }, [projectUploads, today]);

  const seoStats = useMemo(() => {
    const currentMonthPrefix = today.slice(0, 7);
    const thisMonthReports = projectSeoUploads.filter(
      (report) => dateKey(report.checkDate).slice(0, 7) === currentMonthPrefix,
    );
    return {
      total: thisMonthReports.length,
      sheets: thisMonthReports.filter((report) => report.sheetUrl).length,
      screenshots: thisMonthReports.filter((report) => report.screenshotUrl).length,
    };
  }, [projectSeoUploads, today]);
  const weeklyVoiceStats = useMemo(() => {
    const currentMonthPrefix = today.slice(0, 7);
    const thisMonthReports = projectWeeklyVoiceUploads.filter(
      (report) => dateKey(report.scheduledDate || report.reportDate).slice(0, 7) === currentMonthPrefix,
    );
    return {
      total: thisMonthReports.length,
      audio: thisMonthReports.filter((report) => report.audioUrl || normalizeUrlList(report.audioUrls).length).length,
      screenshots: thisMonthReports.filter((report) => normalizeUrlList(report.screenshots).length).length,
    };
  }, [projectWeeklyVoiceUploads, today]);
  const metaAdsStats = useMemo(() => {
    const currentMonthPrefix = today.slice(0, 7);
    const thisMonthReports = projectMetaAdsUploads.filter(
      (report) => dateKey(report.date).slice(0, 7) === currentMonthPrefix,
    );
    return {
      total: thisMonthReports.length,
      withVideos: thisMonthReports.filter((report) =>
        report.videoLink || normalizeUrlList(report.videoLinks).length,
      ).length,
      unable: thisMonthReports.filter((report) => report.unableToSubmitReason).length,
    };
  }, [projectMetaAdsUploads, today]);
  const displayedStats = activeUploadType === "seo"
    ? seoStats
    : activeUploadType === "meta-ads"
      ? metaAdsStats
      : activeUploadType === "weekly-voice" ? weeklyVoiceStats : stats;
  const displayedUploads = activeUploadType === "seo"
    ? filteredSeoUploads
    : activeUploadType === "meta-ads"
      ? filteredMetaAdsUploads
      : activeUploadType === "weekly-voice" ? filteredWeeklyVoiceUploads : filteredUploads;
  const displayedLoading = activeUploadType === "seo"
    ? seoLoading
    : activeUploadType === "meta-ads"
      ? metaAdsLoading
      : activeUploadType === "weekly-voice" ? weeklyVoiceLoading : loading;

  // ─────────────────────────────────────────────────────
  return (
    <div className={embedded ? "" : "min-h-screen bg-slate-50 p-4 sm:p-8"}>
      {/* Header */}
      {!embedded && (
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl flex items-center gap-2">
              <FolderOpen className="text-indigo-600" size={28} />
              {activeUploadType === "seo"
                ? "SEO Report Uploads"
                : activeUploadType === "meta-ads"
                  ? "Meta Ads Report Uploads"
                  : activeUploadType === "weekly-voice" ? "Weekly Voice Report Uploads" : "Content Calendar Uploads"}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {activeUploadType === "seo"
                ? "View submitted SEO reports, spreadsheets, and screenshots."
                : activeUploadType === "meta-ads"
                  ? "View Meta Ads reports submitted for scheduled projects."
                  : activeUploadType === "weekly-voice"
                    ? "View submitted weekly voice recordings, screenshots, and submission status."
                    : "View and manage uploads sourced directly from the Content Calendar (Monthly Sheets)."}
            </p>
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveUploadType("content");
            setSelectedProjectId("");
          }}
          className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeUploadType === "content"
              ? "bg-indigo-600 text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          Content Calendar Uploads
        </button>
        {canViewSeoUploads && (
          <button
            type="button"
            onClick={() => {
              setActiveUploadType("seo");
              setSelectedProjectId("");
            }}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              activeUploadType === "seo"
                ? "bg-emerald-600 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            SEO Report Uploads
          </button>
        )}
        {canViewSeoUploads && (
          <button
            type="button"
            onClick={() => {
              setActiveUploadType("meta-ads");
              setSelectedProjectId("");
            }}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              activeUploadType === "meta-ads"
                ? "bg-orange-600 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            Meta Ads Report Uploads
          </button>
        )}
        {canViewWeeklyVoiceUploads && (
          <button
            type="button"
            onClick={() => {
              setActiveUploadType("weekly-voice");
              setSelectedProjectId("");
            }}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              activeUploadType === "weekly-voice"
                ? "bg-blue-600 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            Weekly Voice Report Uploads
          </button>
        )}
      </div>

      {/* Statistics Cards */}
      {isManager && selectedProjectId && (
        <p className="mb-3 text-sm font-medium text-slate-500">
          Showing upload totals for{" "}
          <span className="font-semibold text-indigo-700">
            {projectOptions.find((project) => project.id === selectedProjectId)?.projectName || "selected project"}
          </span>
        </p>
      )}
      <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-[0_4px_20px_rgb(0,0,0,0.03)] flex items-center gap-5 transition hover:shadow-[0_4px_20px_rgb(0,0,0,0.06)]">
          <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center shrink-0">
            <CalendarDays size={28} />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-0.5">
              {activeUploadType === "seo" || activeUploadType === "meta-ads" || activeUploadType === "weekly-voice" ? "Reports this month" : "This Month"}
            </p>
            <p className="text-3xl font-black text-slate-800 leading-none">{displayedStats.total}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-[0_4px_20px_rgb(0,0,0,0.03)] flex items-center gap-5 transition hover:shadow-[0_4px_20px_rgb(0,0,0,0.06)]">
          <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0">
            <CheckCircle size={28} />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-0.5">
              {activeUploadType === "seo"
                ? "With report sheet"
                : activeUploadType === "meta-ads"
                  ? "With video links"
                : activeUploadType === "weekly-voice"
                  ? "With recording"
                : isManager && selectedProjectId ? "Uploaded / approved" : "Done"}
            </p>
            <p className="text-3xl font-black text-slate-800 leading-none">
              {activeUploadType === "seo"
                ? seoStats.sheets
                : activeUploadType === "meta-ads"
                  ? metaAdsStats.withVideos
                  : activeUploadType === "weekly-voice" ? weeklyVoiceStats.audio : stats.done}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-[0_4px_20px_rgb(0,0,0,0.03)] flex items-center gap-5 transition hover:shadow-[0_4px_20px_rgb(0,0,0,0.06)]">
          <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center shrink-0">
            <Loader2 size={28} />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-0.5">
              {activeUploadType === "seo"
                ? "With screenshot"
                : activeUploadType === "meta-ads"
                  ? "Unable to submit"
                : activeUploadType === "weekly-voice"
                  ? "With screenshots"
                : isManager && selectedProjectId ? "Not OK / pending" : "Pending"}
            </p>
            <p className="text-3xl font-black text-slate-800 leading-none">
              {activeUploadType === "seo"
                ? seoStats.screenshots
                : activeUploadType === "meta-ads"
                  ? metaAdsStats.unable
                  : activeUploadType === "weekly-voice" ? weeklyVoiceStats.screenshots : stats.pending}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        {isManager && (
          <label className="min-w-52">
            <span className="sr-only">Filter uploads by project</span>
            <select
              value={selectedProjectId}
              onChange={(event) => setSelectedProjectId(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm outline-none transition focus:border-indigo-500"
            >
              <option value="">All my projects</option>
              {projectOptions.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectName}{project.clientName && project.clientName !== "-" && project.clientName !== project.projectName ? ` · ${project.clientName}` : ""}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* Search */}
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            size={16}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={activeUploadType === "seo"
              ? "Search project, client, keywords, or manager…"
              : activeUploadType === "meta-ads"
                ? "Search project, client, report, or manager…"
                : activeUploadType === "weekly-voice"
                  ? "Search project, department, or manager…"
                  : "Search project, client, or links…"}
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 transition shadow-sm"
          />
        </div>

        {/* Date / All toggle */}
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-2 py-1.5 shadow-sm">
          <button
            onClick={() => setFilterMode("date")}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${filterMode === "date"
                ? "bg-indigo-600 text-white"
                : "text-slate-500 hover:text-slate-700"
              }`}
          >
            By Date
          </button>
          <button
            onClick={() => setFilterMode("all")}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${filterMode === "all"
                ? "bg-indigo-600 text-white"
                : "text-slate-500 hover:text-slate-700"
              }`}
          >
            All
          </button>
        </div>

        {filterMode === "date" && (
          <div className="relative">
            <CalendarDays
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 shadow-sm transition"
            />
          </div>
        )}
      </div>

      {/* Results */}
      {displayedLoading ? (
        <ProfessionalLoader text="Loading. Please wait..." />
      ) : displayedUploads.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
          <FolderOpen className="mx-auto mb-3 text-slate-300" size={40} />
          <p className="text-slate-500 font-medium">
            {activeUploadType === "seo"
              ? "No SEO reports found."
              : activeUploadType === "meta-ads"
                ? "No Meta Ads reports found."
                : activeUploadType === "weekly-voice" ? "No weekly voice reports found." : "No uploads found."}
          </p>
          <p className="text-slate-400 text-sm mt-1">
            {filterMode === "date"
              ? `No ${activeUploadType === "content" ? "entries" : "reports"} found for ${formatDate(selectedDate + "T00:00:00")}${activeUploadType === "content" ? " in the content calendar." : "."}`
              : "No entries yet."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
            {displayedUploads.length} result
            {displayedUploads.length !== 1 ? "s" : ""}
          </p>
          {activeUploadType === "seo"
            ? filteredSeoUploads.map((item) => <SeoReportUploadCard key={item.id} item={item} />)
            : activeUploadType === "meta-ads"
              ? filteredMetaAdsUploads.map((item) => <MetaAdsReportUploadCard key={item.id} item={item} />)
              : activeUploadType === "weekly-voice"
               ? filteredWeeklyVoiceUploads.map((item) => <WeeklyVoiceUploadCard key={item.id} item={item} />)
               : filteredUploads.map((item) => (
              <UploadCard
                key={item.id}
                item={item}
                user={user}
                onUpdateStatus={handleUpdateStatus}
              />
            ))}
        </div>
      )}

      {/* Rejection Modal */}
      {rejectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <XCircle className="text-red-500" size={20} /> Reject Upload
              </h3>
              <button
                onClick={() => setRejectItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 flex-1 overflow-y-auto">
              <p className="text-sm text-slate-600 mb-4">
                Please provide a reason for rejecting this upload for{" "}
                <strong>{rejectItem.projectName}</strong> on{" "}
                {formatDate(rejectItem.uploadDate)}.
              </p>
              <textarea
                autoFocus
                className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 min-h-[100px] resize-none"
                placeholder="Enter rejection reason..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
            <div className="border-t border-slate-100 bg-slate-50 px-5 py-4 flex justify-end gap-3">
              <button
                onClick={() => setRejectItem(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition"
                disabled={isUpdating}
              >
                Cancel
              </button>
              <button
                onClick={submitRejection}
                disabled={isUpdating || !rejectReason.trim()}
                className="flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition"
              >
                {isUpdating ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : null}
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approval Modal */}
      {approveItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <CheckCircle className="text-green-500" size={20} /> Approve & Upload Links
              </h3>
              <button
                onClick={() => setApproveItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 flex-1 overflow-y-auto space-y-4">
              <p className="text-sm text-slate-600 mb-4">
                Provide links for <strong>{approveItem.projectName}</strong> on{" "}
                {formatDate(approveItem.uploadDate)}.
              </p>
              <p className="text-xs text-slate-500">
                At least one post or video upload link is required.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Post Upload Links (comma separated)
                </label>
                <textarea
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500 min-h-[80px] resize-none"
                  placeholder="https://link1.com, https://link2.com"
                  value={approveContentLinks}
                  onChange={(e) => setApproveContentLinks(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Video Upload Links (comma separated)
                </label>
                <textarea
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500 min-h-[80px] resize-none"
                  placeholder="https://link1.com, https://link2.com"
                  value={approveVideoLinks}
                  onChange={(e) => setApproveVideoLinks(e.target.value)}
                />
              </div>
            </div>
            <div className="border-t border-slate-100 bg-slate-50 px-5 py-4 flex justify-end gap-3">
              <button
                onClick={() => setApproveItem(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition"
                disabled={isUpdating}
              >
                Cancel
              </button>
              <button
                onClick={submitApproval}
                disabled={isUpdating || !hasApproveLinks}
                className="flex items-center gap-2 rounded-xl bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50 transition"
              >
                {isUpdating ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : null}
                Approve
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HrUploads;
