import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Copy, LoaderCircle, MessageSquareText, RefreshCw, Search, ChevronLeft, ChevronRight } from "lucide-react";
import API from "../services/api";

const PAGE_SIZE = 12;

const fetchPreviews = ({ page, search, refresh = false }) =>
  API.get("/api/whatsapp-messages/previews", {
    params: { page, limit: PAGE_SIZE, search, refresh: refresh ? 1 : 0 },
  });

const formatShootDate = (date) => {
  if (!date) return "N/A";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "N/A";
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

const renderMessageBody = (messageBody) =>
  messageBody.split(/(https?:\/\/[^\s]+)/gi).map((part, index) =>
    /^https?:\/\//i.test(part) ? (
      <a
        key={`${part}-${index}`}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-indigo-600 underline"
      >
        {part}
      </a>
    ) : part
  );

const buildProjectSpecificMessage = (message) => {
  const parameters = message.templateParameters || [];
  const departments = (message.departmentNames || []).map((name) => name.toLowerCase());
  const hasSocialMedia = departments.some((name) => name.includes("social media"));
  const hasSeo = departments.some((name) => name.includes("seo"));
  const hasMetaAds = departments.some((name) =>
    name.includes("marketing") || name.includes("meta ads") || name.includes("ads"),
  );
  const divider = "━━━━━━━━━━━━━━━━━━━━";
  const reportSections = [];
  const pendingItemsByDepartment = message.pendingItemsByDepartment || {};

  if (hasMetaAds) {
    reportSections.push([
      `📣 META ADS REPORT : ${message.metaAdsReportDate || parameters[4] || ""}`,
      "",
      `Yesterday ad spend: ₹${parameters[1] || "0.00"}`,
      `Reach: ${parameters[2] || "0"}`,
      `Leads Obtained: ${parameters[3] || "0"}`,
      "",
      "📌 PENDING FROM YOUR SIDE",
      (pendingItemsByDepartment.marketing || []).join("\n") || "• None",
    ].join("\n"));
  }

  if (hasSeo) {
    const seoReports = message.seoReports?.length
      ? message.seoReports
      : [{
        projectName: parameters[5] || "Not available",
        keywords: parameters[6] ? parameters[6].split(", ") : [],
        rankingNo: parameters[7] || null,
        checkDate: null,
        hasReport: true,
        sheetUrl: null,
      }];
    reportSections.push([
      ...seoReports.flatMap((report, index) => [
        ...(index ? [""] : []),
        `🌐 SEO REPORT : ${report.checkDate ? formatShootDate(report.checkDate) : parameters[4] || ""}`,
        "",
        `Project: ${report.hasReport ? report.projectName : `${report.projectName} (no report submitted)`}`,
        `Keywords: ${report.hasReport && report.keywords?.length ? report.keywords.join(", ") : "Not reported"}`,
        `Ranking: ${report.hasReport && report.rankingNo != null ? `#${report.rankingNo}` : "N/A"}`,
        `Sheet link: ${report.hasReport && report.sheetUrl ? report.sheetUrl : "Not available"}`,
      ]),
      "",
      "📌 PENDING FROM YOUR SIDE",
      (pendingItemsByDepartment.seo || []).join("\n") || "• None",
    ].join("\n"));
  }

  if (hasSocialMedia) {
    const socialMediaReports = message.socialMediaReports || [];
    reportSections.push([
      "📱 SOCIAL MEDIA REPORT",
      "",
      ...socialMediaReports.flatMap((report) => [
        `${report.projectName}:`,
        `Last Content Uploaded: ${report.lastContentUploaded || "No content uploaded yet"}`,
        `Next Expected Upload Date: ${report.nextExpectedUploadDate || "Not scheduled"}`,
        "",
        "🎥 SHOOT STATUS",
        `Status: ${String(report.shootStatus || "").toUpperCase() === "PLANNED" ? "Planned" : String(report.shootStatus || "").toUpperCase() === "NOT_PLANNED" ? "Not Planned" : "Not updated"}`,
        `Tentative Shoot Date: ${String(report.shootStatus || "").toUpperCase() === "PLANNED" ? formatShootDate(report.tentativeShootDate) : "N/A"}`,
        ...(String(report.shootStatus || "").toUpperCase() === "NOT_PLANNED"
          ? [`Reason: ${report.shootStatusReason || "Not provided"}`]
          : []),
        "",
      ]),
      "📌 PENDING FROM YOUR SIDE",
      (pendingItemsByDepartment.socialMedia || []).join("\n") || "• None",
    ].join("\n").trim());
  }

  const messageBody = [
    `Hello ${message.clientName || "Client"},`,
    "",
    "Here is your complete daily report from We Promote.",
    "",
    ...reportSections.flatMap((section) => [section, divider, ""]),
    "Thank you for choosing We Promote",
  ].join("\n");

  return { ...message, messageBody };
};

export default function MessagesPage() {
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedGroupId, setCopiedGroupId] = useState(null);
  const [copyFailedGroupId, setCopyFailedGroupId] = useState(null);
  const requestSequence = useRef(0);

  const copyMessage = async (message) => {
    const text = message.messageBody || "";

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(textarea);
        if (!copied) throw new Error("Copy command failed");
      }

      setCopiedGroupId(message.groupId);
      setCopyFailedGroupId(null);
      window.setTimeout(() => setCopiedGroupId((current) => (
        current === message.groupId ? null : current
      )), 1800);
    } catch (copyError) {
      console.error("Unable to copy client message:", copyError);
      setCopiedGroupId(null);
      setCopyFailedGroupId(message.groupId);
      window.setTimeout(() => setCopyFailedGroupId((current) => (
        current === message.groupId ? null : current
      )), 1800);
    }
  };

  const updatePreviews = useCallback((response) => {
    const data = response.data?.data;
    if (!Array.isArray(data)) {
      throw new Error("The server returned an invalid preview list.");
    }
    setMessages(data.map(buildProjectSpecificMessage));
    const pageInfo = response.data?.pagination;
    setPagination({
      page: pageInfo?.page || 1,
      limit: pageInfo?.limit || PAGE_SIZE,
      total: pageInfo?.total ?? data.length,
      totalPages: pageInfo?.totalPages ?? Math.ceil(data.length / PAGE_SIZE),
    });
    if (pageInfo?.page) setCurrentPage(pageInfo.page);
  }, []);

  const loadPreviews = useCallback(async (refresh = false) => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError("");
    try {
      const response = await fetchPreviews({ page: currentPage, search: debouncedSearch, refresh });
      if (requestId === requestSequence.current) updatePreviews(response);
    } catch (requestError) {
      console.error("Unable to load client message previews:", requestError);
      if (requestId === requestSequence.current) {
        setError(requestError.response?.data?.message || "Could not load client message previews.");
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [currentPage, debouncedSearch, updatePreviews]);

  useEffect(() => {
    const debounce = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(debounce);
  }, [search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    loadPreviews();
  }, [loadPreviews]);

  const visibleMessages = messages;
  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <header className="mx-auto mb-7 flex max-w-7xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-indigo-600 p-3 text-white shadow-lg shadow-indigo-200">
            <MessageSquareText size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 md:text-3xl">Client Messages</h1>
            <p className="mt-1 text-sm text-slate-500">
              Each client has one combined report across all departments and projects, shared with everyone. Phone-number spaces are ignored when matching projects.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => loadPreviews(true)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </header>

      <section className="mx-auto max-w-7xl">
        {error && (
          <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <label className="mb-5 flex max-w-md items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-400">
          <Search size={18} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search clients or projects"
            className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
          />
        </label>

        {loading && messages.length > 0 && (
          <p className="mb-4 text-xs font-medium text-indigo-600" role="status">
            Loading client messages...
          </p>
        )}

        {loading && messages.length === 0 ? (
          <div className="flex justify-center py-20 text-indigo-600"><LoaderCircle className="animate-spin" /></div>
        ) : visibleMessages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center text-slate-500">
            {debouncedSearch ? "No clients match your search." : "No messaging-enabled client projects were found."}
          </div>
        ) : (
          <div className={`grid gap-5 xl:grid-cols-2 ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            {visibleMessages.map((message) => (
              <article key={message.groupId} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-bold text-slate-900">{message.clientName}</h2>
                      <p className="text-sm text-slate-500">{message.projectNames.join(", ")}</p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                      {message.departmentNames.join(" + ") || "Message preview"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {message.clientPhone || "No client phone"}
                    {message.clientPhone && !message.isClientPhoneValid ? " · Invalid number (message preview only)" : ""}
                    {message.managerNames.length ? ` · Manager: ${message.managerNames.join(", ")}` : ""}
                  </p>
                </div>

                <div className="p-5">
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-slate-700">Message preview</h3>
                      <button
                        type="button"
                        onClick={() => copyMessage(message)}
                        className={`inline-flex min-w-20 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                          copiedGroupId === message.groupId
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : copyFailedGroupId === message.groupId
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                        }`}
                        title="Copy message"
                        aria-label={`Copy message for ${message.clientName}`}
                      >
                        {copiedGroupId === message.groupId ? (
                          <>
                            <Check size={14} />
                            Copied
                          </>
                        ) : copyFailedGroupId === message.groupId ? (
                          "Copy failed"
                        ) : (
                          <>
                            <Copy size={14} />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-sans text-sm leading-6 text-slate-700">{renderMessageBody(message.messageBody)}</pre>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {pagination.total > 0 && (
          <nav
            aria-label="Client message pages"
            className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm text-slate-600">
              Showing {(pagination.page - 1) * pagination.limit + 1}-
              {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} clients
            </p>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={loading || pagination.page <= 1}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={16} /> Previous
              </button>
              <span className="min-w-20 text-center text-sm font-semibold text-slate-700">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((page) => page + 1)}
                disabled={loading || pagination.page >= pagination.totalPages}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </nav>
        )}
      </section>
    </main>
  );
}
