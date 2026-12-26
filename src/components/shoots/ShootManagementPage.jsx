import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import API from "../../services/api";
import { Activity, CalendarDays, Camera, CheckCircle2, Edit3, FolderOpen, Link2, Loader2, PencilLine, UploadCloud, Video, Wand2, X } from "lucide-react";

const statCardClass = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
const mediaLinkCards = {
  "Extra Reels": { key: "extraReelLinks", title: "Extra Reels" },
  "Extra Pics": { key: "extraPicLinks", title: "Extra Pics" },
  "Videos Uploaded": { key: "uploadedVideoLinks", title: "Videos Uploaded" },
  "Pics Uploaded": { key: "uploadedPicLinks", title: "Pics Uploaded" },
};

const formatNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;

const parseShootDate = (value) => {
  if (!value) return null;
  const dateValue = /^\d{4}-\d{2}-\d{2}/.test(value)
    ? new Date(`${value.slice(0, 10)}T00:00:00`)
    : new Date(value);
  return Number.isNaN(dateValue.getTime()) ? null : dateValue;
};

const getSafeExternalUrl = (value) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
};

const ShootManagementPage = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalReels: 0,
    totalPics: 0,
    extraReels: 0,
    extraPics: 0,
    reelsApprovedByManager: 0,
    picsApprovedByManager: 0,
    totalVideosAvailable: 0,
    totalPicsAvailable: 0,
    rawDataLink: "",
    pendingForEdit: 0,
    pendingForVideoEdit: 0,
    pendingForPicEdit: 0,
    pendingForUpload: 0,
    videosUploaded: 0,
    videosEdited: 0,
    picsEdited: 0,
    workspaces: 0,
    workspacesList: [],
  });
  const [error, setError] = useState("");
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [isCalendarView, setIsCalendarView] = useState(false);
  
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  const [isMetricsEditorOpen, setIsMetricsEditorOpen] = useState(false);
  const [metricsForm, setMetricsForm] = useState({ pendingUploadCount: "0", videosUploadedCount: "0" });
  const [metricsSaving, setMetricsSaving] = useState(false);
  const [uploadFeed, setUploadFeed] = useState(null);
  const [uploadFeedLoading, setUploadFeedLoading] = useState(false);
  const [uploadFeedError, setUploadFeedError] = useState("");
  const [taskAction, setTaskAction] = useState({ id: null, type: null });
  const [activeMediaCard, setActiveMediaCard] = useState("");

  const fetchSummary = async (monthToFetch = selectedMonth) => {
    try {
      setLoading(true);
      const query = monthToFetch ? `?month=${monthToFetch}` : "";
      const response = await API.get(`/api/shoot-workspaces/management-summary${query}`);
      if (response?.data?.success) {
        const nextSummary = response.data.data || summary;
        setSummary(nextSummary);
        setSelectedWorkspaceId((currentId) => currentId || nextSummary.workspaceSummaries?.[0]?.id || "");
      } else {
        setError("Failed to load shoot management summary.");
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load shoot management summary.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadSummary = async () => {
      try {
        setLoading(true);
        const query = selectedMonth ? `?month=${selectedMonth}` : "";
        const response = await API.get(`/api/shoot-workspaces/management-summary${query}`);
        if (cancelled) return;
        if (response?.data?.success) {
          const nextSummary = response.data.data || {};
          setSummary(nextSummary);
          setSelectedWorkspaceId((currentId) => currentId || nextSummary.workspaceSummaries?.[0]?.id || "");
        } else {
          setError("Failed to load shoot management summary.");
        }
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.message || "Failed to load shoot management summary.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadSummary();
    return () => { cancelled = true; };
  }, [selectedMonth]);

  useEffect(() => {
    if (!selectedWorkspaceId) return undefined;
    let cancelled = false;
    let latestRequest = 0;

    const loadUploadFeed = async () => {
      const requestId = ++latestRequest;
      try {
        setUploadFeedLoading(true);
        setUploadFeedError("");
        const response = await API.get(`/api/shoot-workspaces/${selectedWorkspaceId}/upload-feed`);
        if (!cancelled && requestId === latestRequest && response?.data?.success) {
          setUploadFeed(response.data.data || null);
        }
      } catch (err) {
        if (!cancelled && requestId === latestRequest) {
          setUploadFeed(null);
          setUploadFeedError(err?.response?.data?.message || "Could not load upload details.");
        }
      } finally {
        if (!cancelled && requestId === latestRequest) setUploadFeedLoading(false);
      }
    };

    const refreshVisibleUploadFeed = () => {
      if (document.visibilityState === "visible") loadUploadFeed();
    };

    loadUploadFeed();
    window.addEventListener("focus", refreshVisibleUploadFeed);
    document.addEventListener("visibilitychange", refreshVisibleUploadFeed);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refreshVisibleUploadFeed);
      document.removeEventListener("visibilitychange", refreshVisibleUploadFeed);
    };
  }, [selectedWorkspaceId]);

  const workspaceSummaries = useMemo(
    () => Array.isArray(summary.workspaceSummaries) ? summary.workspaceSummaries : [],
    [summary.workspaceSummaries],
  );
  const selectedWorkspace = workspaceSummaries.find((workspace) => workspace.id === selectedWorkspaceId) || workspaceSummaries[0];
  const displayedSummary = selectedWorkspace || summary;
  const calendarMonth = useMemo(() => {
    const [year, month] = selectedMonth.split("-").map(Number);
    return year && month ? new Date(year, month - 1, 1) : new Date();
  }, [selectedMonth]);
  const calendarDays = useMemo(() => {
    const firstWeekday = calendarMonth.getDay();
    const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
    return [
      ...Array(firstWeekday).fill(null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
  }, [calendarMonth]);
  const calendarShootsByDate = useMemo(() => {
    const shootsByDate = new Map();
    workspaceSummaries.forEach((workspace) => {
      (workspace.shoots || []).forEach((shoot) => {
        const date = parseShootDate(shoot.date);
        if (
          !date
          || date.getFullYear() !== calendarMonth.getFullYear()
          || date.getMonth() !== calendarMonth.getMonth()
        ) return;
        const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        const entries = shootsByDate.get(dateKey) || [];
        entries.push({
          id: shoot.id,
          shootName: shoot.name || "Untitled shoot",
          projectName: workspace.project?.projectName || workspace.name || "Project not specified",
          managerName: workspace.createdBy?.name || "Manager not specified",
        });
        shootsByDate.set(dateKey, entries);
      });
    });
    return shootsByDate;
  }, [workspaceSummaries, calendarMonth]);
  const uploadedVideoLinks = (uploadFeed?.editorItems || [])
    .filter((item) => item.instagramUploaded && item.mediaType === "VIDEO")
    .flatMap((item) => (item.assignments || [])
      .filter((assignment) => assignment.submission?.driveLink)
      .map((assignment) => ({
        id: assignment.submission.id || assignment.id,
        title: item.title,
        shootTitle: item.shoot?.title || "Shoot",
        submittedBy: assignment.employee?.name || "Editor",
        submittedAt: assignment.submission.submittedAt,
        url: assignment.submission.driveLink,
      })));
  const uploadedPicLinks = (uploadFeed?.editorItems || [])
    .filter((item) => item.instagramUploaded && item.mediaType === "PIC")
    .flatMap((item) => (item.assignments || [])
      .filter((assignment) => assignment.submission?.driveLink)
      .map((assignment) => ({
        id: assignment.submission.id || assignment.id,
        title: item.title,
        shootTitle: item.shoot?.title || "Shoot",
        submittedBy: assignment.employee?.name || "Editor",
        submittedAt: assignment.submission.submittedAt,
        url: assignment.submission.driveLink,
      })));

  const openMetricsEditor = () => {
    setMetricsForm({
      pendingUploadCount: String(displayedSummary.pendingForUpload || 0),
      videosUploadedCount: String(displayedSummary.videosUploaded || 0),
    });
    setIsMetricsEditorOpen(true);
  };

  const saveMetrics = async (event) => {
    event.preventDefault();
    if (!selectedWorkspace?.id) return;
    setMetricsSaving(true);
    try {
      await API.patch(`/api/shoot-workspaces/${selectedWorkspace.id}`, {
        pendingUploadCount: Number(metricsForm.pendingUploadCount) || 0,
        videosUploadedCount: Number(metricsForm.videosUploadedCount) || 0,
      });
      setIsMetricsEditorOpen(false);
      await fetchSummary();
    } catch (err) {
      alert(err.response?.data?.message || "Could not update upload metrics.");
    } finally {
      setMetricsSaving(false);
    }
  };

  const updateEditorTask = async (itemId, action) => {
    if (!selectedWorkspace?.id || !itemId || taskAction.id) return;

    setTaskAction({ id: itemId, type: action });
    try {
      const endpoint = action === "approve"
        ? `/api/shoot-workspaces/${selectedWorkspace.id}/editor-items/${itemId}/client-approve`
        : `/api/shoot-workspaces/${selectedWorkspace.id}/editor-items/${itemId}/uploaded`;
      const response = await API.post(endpoint);
      const responseItem = response?.data?.data?.item || response?.data?.data;
      const nextCount = response?.data?.data?.workspace?.videosUploadedCount;
      const alreadyApproved = response?.data?.data?.alreadyApproved;

      setUploadFeed((currentFeed) => currentFeed ? {
        ...currentFeed,
        approvedByClientCount: currentFeed.approvedByClientCount + (action === "approve" && !alreadyApproved ? 1 : 0),
        videosUploadedCount: Number.isFinite(Number(nextCount)) ? Number(nextCount) : currentFeed.videosUploadedCount,
        editorItems: currentFeed.editorItems?.map((item) => item.id === itemId ? { ...item, ...responseItem } : item),
      } : currentFeed);

      if (Number.isFinite(Number(nextCount))) {
        setSummary((currentSummary) => ({
          ...currentSummary,
          workspaceSummaries: (currentSummary.workspaceSummaries || []).map((workspace) =>
            workspace.id === selectedWorkspace.id
              ? { ...workspace, videosUploaded: Number(nextCount) }
              : workspace
          ),
        }));
      }
    } catch (err) {
      alert(err.response?.data?.message || "Could not mark this video as uploaded.");
    } finally {
      setTaskAction({ id: null, type: null });
    }
  };

  const cards = useMemo(() => [
    { label: "Total Shoots", value: formatNumber(displayedSummary.shoots?.length || 0), icon: Camera, tone: "indigo" },
    { label: "Extra Reels", value: formatNumber(displayedSummary.extraReels), icon: Video, tone: "rose", linkKey: "extraReelLinks" },
    { label: "Extra Pics", value: formatNumber(displayedSummary.extraPics), icon: Camera, tone: "amber", linkKey: "extraPicLinks" },
    { label: "Reels Approved", value: formatNumber(displayedSummary.reelsApprovedByManager), icon: CheckCircle2, tone: "green" },
    { label: "Pics Approved", value: formatNumber(displayedSummary.picsApprovedByManager), icon: CheckCircle2, tone: "emerald" },
    { label: "Total Videos Available", value: formatNumber(displayedSummary.totalVideosAvailable), icon: Activity, tone: "violet" },
    { label: "Total Pics Available", value: formatNumber(displayedSummary.totalPicsAvailable), icon: FolderOpen, tone: "cyan" },
    { label: "Pending Video Edit", value: formatNumber(displayedSummary.pendingForVideoEdit), icon: PencilLine, tone: "orange" },
    { label: "Pending Pic Edit", value: formatNumber(displayedSummary.pendingForPicEdit), icon: PencilLine, tone: "amber" },
    { label: "Pending for Upload", value: formatNumber(displayedSummary.pendingForUpload), icon: UploadCloud, tone: "red" },
    { label: "Videos Uploaded", value: formatNumber(displayedSummary.videosUploaded), icon: UploadCloud, tone: "indigo", linkKey: "uploadedVideoLinks" },
    { label: "Pics Uploaded", value: formatNumber(uploadedPicLinks.length), icon: UploadCloud, tone: "cyan", linkKey: "uploadedPicLinks" },
    { label: "Approved by Client", value: formatNumber(uploadFeed?.approvedByClientCount), icon: CheckCircle2, tone: "red" },
    { label: "Videos Edited", value: formatNumber(displayedSummary.videosEdited), icon: Wand2, tone: "teal" },
    { label: "Pics Edited", value: formatNumber(displayedSummary.picsEdited), icon: Wand2, tone: "cyan" },
  ], [displayedSummary, uploadFeed?.approvedByClientCount, uploadedPicLinks.length]);
  const activeMediaLinks = activeMediaCard
    ? mediaLinkCards[activeMediaCard]?.key === "uploadedVideoLinks"
      ? uploadedVideoLinks
      : mediaLinkCards[activeMediaCard]?.key === "uploadedPicLinks"
        ? uploadedPicLinks
        : displayedSummary[mediaLinkCards[activeMediaCard]?.key] || []
    : [];

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin" />
        <span className="text-sm font-medium">Loading shoot management summary...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-600">Management overview</p>
            <h1 className="mt-2 text-3xl font-black text-slate-900">Shoot Management</h1>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              onClick={() => setIsCalendarView((isOpen) => !isOpen)}
              aria-pressed={isCalendarView}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold shadow-sm transition ${isCalendarView ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700"}`}
            >
              <CalendarDays className="h-4 w-4" />
              {isCalendarView ? "Hide Calendar" : "Calendar"}
            </button>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
              <span className="font-semibold text-slate-800">Project link:</span>{" "}
              {displayedSummary.rawDataLink ? (
                <a href={displayedSummary.rawDataLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-indigo-600 underline decoration-indigo-300 underline-offset-2">
                  <Link2 className="h-3.5 w-3.5" /> Raw data
                </a>
              ) : (
                <span className="text-slate-500">No raw data link added yet</span>
              )}
            </div>
          </div>
        </div>

        {isCalendarView && (
          <section aria-label="Monthly shoot calendar" className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })} shoots
              </h2>
              <p className="text-sm text-slate-500">Manager · Project · Shoot</p>
            </div>
            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day} className="bg-slate-50 px-2 py-2 text-center text-xs font-bold text-slate-500">{day}</div>
              ))}
              {calendarDays.map((day, index) => {
                if (!day) {
                  return <div key={`empty-${index}`} aria-hidden="true" className="min-h-28 bg-slate-50/70 p-2" />;
                }

                const dateKey = `${selectedMonth}-${String(day).padStart(2, "0")}`;
                const shoots = calendarShootsByDate.get(dateKey) || [];
                return (
                  <div key={dateKey} className="min-h-28 bg-white p-2">
                    <span className={`text-xs font-bold ${shoots.length ? "text-indigo-700" : "text-slate-500"}`}>{day}</span>
                    <div className="mt-1 space-y-1">
                      {shoots.map((shoot) => (
                        <div key={shoot.id} className="rounded-lg bg-indigo-50 px-2 py-1.5 text-[11px] leading-snug text-indigo-950">
                          <p className="font-bold">{shoot.projectName}</p>
                          <p className="truncate">{shoot.shootName}</p>
                          <p className="mt-0.5 truncate text-indigo-700">Manager: {shoot.managerName}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            {calendarShootsByDate.size === 0 && (
              <p className="py-4 text-center text-sm text-slate-500">No dated shoots in this month.</p>
            )}
          </section>
        )}

        {workspaceSummaries.length > 0 && (
          <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              {workspaceSummaries.map((workspace) => (
                <button
                  key={workspace.id}
                  type="button"
                  onClick={() => setSelectedWorkspaceId(workspace.id)}
                  className={`rounded-xl px-4 py-2 text-sm font-bold transition ${displayedSummary.id === workspace.id ? "bg-indigo-600 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"}`}
                >
                  {workspace.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mb-4 flex items-center gap-3">
          <span className="text-sm font-semibold text-slate-500">Showing workspace:</span>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700">{displayedSummary.name || "All workspaces"}</span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ label, value, icon: Icon, tone, linkKey }) => (
            <div
              key={label}
              className={`${statCardClass} ${linkKey ? "cursor-pointer text-left transition hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500" : ""}`}
              role={linkKey ? "button" : undefined}
              tabIndex={linkKey ? 0 : undefined}
              onClick={linkKey ? () => setActiveMediaCard(label) : undefined}
              onKeyDown={linkKey ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveMediaCard(label);
                }
              } : undefined}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.08em] text-slate-500">{label}</p>
                  <p className="mt-3 text-3xl font-black text-slate-900">{value}</p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-${tone}-100 text-${tone}-600`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              {linkKey && <p className="mt-3 text-xs font-semibold text-indigo-600">Click to view submitted links</p>}
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Shoots in {displayedSummary.name || "workspace"}</h2>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{displayedSummary.shoots?.length || 0} shoots</span>
          </div>

        {selectedWorkspace && (user?.role === "MANAGER" || user?.role === "ADMIN" || user?.role === "HR") && (
          <div className="mb-4 flex justify-end">
            <button type="button" onClick={openMetricsEditor} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-slate-700">
              <Edit3 className="h-4 w-4" /> Edit Upload Metrics
            </button>
          </div>
        )}

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Shoot Name</th>
                  <th className="px-4 py-3 font-semibold">Videos Provided</th>
                  <th className="px-4 py-3 font-semibold">Photos Provided</th>
                  <th className="px-4 py-3 font-semibold">Extra (Vid/Pic)</th>
                  <th className="px-4 py-3 font-semibold">Approved (Vid/Pic)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedSummary.shoots?.length > 0 ? (
                  displayedSummary.shoots.map((shoot) => (
                    <tr key={shoot.id} className="align-top">
                      <td className="px-4 py-3 font-semibold text-slate-800">{shoot.name}</td>
                      <td className="px-4 py-3 text-slate-700">{shoot.totalReels}</td>
                      <td className="px-4 py-3 text-slate-700">{shoot.totalPics}</td>
                      <td className="px-4 py-3 text-slate-700">{shoot.extraReels}/{shoot.extraPics}</td>
                      <td className="px-4 py-3 text-slate-700">{shoot.reelsApprovedByManager}/{shoot.picsApprovedByManager}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-500">No shoots available in this workspace yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Uploaded media and task links</h2>
              <p className="mt-1 text-sm text-slate-500">Shoot submissions and editor task links for this workspace.</p>
            </div>
          </div>

          {uploadFeedLoading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading upload details...</div>
          ) : uploadFeedError ? (
            <p role="alert" className="py-8 text-sm text-rose-600">{uploadFeedError}</p>
          ) : uploadFeed ? (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <span>Uploaded videos: <strong className="text-slate-900">{uploadFeed.videosUploadedCount || 0}</strong></span>
                <span>Pending upload: <strong className="text-slate-900">{uploadFeed.pendingUploadCount || 0}</strong></span>
                <span>Approved by client: <strong className="text-slate-900">{uploadFeed.approvedByClientCount || 0}</strong></span>
              </div>

              {uploadFeed.editorItems?.length > 0 ? uploadFeed.editorItems.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-100 p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900">{item.title}</h3>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">{item.status}</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-500">{item.description || "No task description."}</p>
                      <p className="mt-2 text-xs text-slate-500">Shoot: <strong className="text-slate-700">{item.shoot?.title || "Unmapped"}</strong> · Employee: <strong className="text-slate-700">{item.assignments?.[0]?.employee?.name || "Editor"}</strong></p>
                    </div>
                    {user?.role === "MANAGER" && (
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => updateEditorTask(item.id, "approve")} disabled={Boolean(item.clientApproved) || taskAction.id === item.id} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold ${item.clientApproved ? "bg-emerald-100 text-emerald-700" : "bg-rose-600 text-white hover:bg-rose-700"}`}>
                          {taskAction.id === item.id && taskAction.type === "approve" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          {item.clientApproved ? "Approved by Client" : "Approve by Client"}
                        </button>
                        <button type="button" onClick={() => updateEditorTask(item.id, "upload")} disabled={!item.clientApproved || Boolean(item.instagramUploaded) || taskAction.id === item.id} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold ${item.instagramUploaded ? "bg-emerald-100 text-emerald-700" : item.clientApproved ? "bg-indigo-600 text-white hover:bg-indigo-700" : "cursor-not-allowed bg-slate-200 text-slate-400"}`}>
                          {taskAction.id === item.id && taskAction.type === "upload" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          {item.instagramUploaded ? "Uploaded to Instagram" : "Uploaded"}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-3">
                    {item.assignments?.flatMap((assignment) => assignment.submission?.driveLink ? [assignment.submission.driveLink] : []).map((link, index) => <a key={`${item.id}-${index}`} href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-800"><Link2 className="h-3.5 w-3.5" /> Edited video {index + 1}</a>)}
                    {item.rawDataLink && <a href={item.rawDataLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><Link2 className="h-3.5 w-3.5" /> Source media</a>}
                  </div>
                </div>
              )) : <p className="py-8 text-sm text-slate-500">No verified editor submissions found for this workspace.</p>}

            </div>
          ) : (
            <p className="py-8 text-sm text-slate-500">No upload details available for this workspace.</p>
          )}
        </div>
      </div>

      {isMetricsEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <form onSubmit={saveMetrics} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-slate-900">Edit Upload Metrics</h2>
                <p className="mt-1 text-sm text-slate-500">{displayedSummary.name}</p>
              </div>
              <button type="button" onClick={() => setIsMetricsEditorOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-4">
              <label className="block text-sm font-semibold text-slate-700">Pending for Upload
                <input type="number" min="0" required value={metricsForm.pendingUploadCount} onChange={(event) => setMetricsForm({ ...metricsForm, pendingUploadCount: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-indigo-500" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Videos Uploaded
                <input type="number" min="0" required value={metricsForm.videosUploadedCount} onChange={(event) => setMetricsForm({ ...metricsForm, videosUploadedCount: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-indigo-500" />
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setIsMetricsEditorOpen(false)} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200">Cancel</button>
              <button type="submit" disabled={metricsSaving} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50">{metricsSaving ? "Saving..." : "Save Metrics"}</button>
            </div>
          </form>
        </div>
      )}

      {activeMediaCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActiveMediaCard("");
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="media-links-title"
            className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 id="media-links-title" className="text-lg font-black text-slate-900">
                  {mediaLinkCards[activeMediaCard]?.title} submitted links
                </h2>
                <p className="mt-1 text-sm text-slate-500">{displayedSummary.name || "All workspaces"}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveMediaCard("")}
                aria-label="Close links"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto p-5">
              {(["Videos Uploaded", "Pics Uploaded"].includes(activeMediaCard) && uploadFeedLoading) ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading uploaded links...
                </div>
              ) : (["Videos Uploaded", "Pics Uploaded"].includes(activeMediaCard) && uploadFeedError) ? (
                <p role="alert" className="rounded-xl bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
                  {uploadFeedError}
                </p>
              ) : activeMediaLinks.length ? (
                <ul className="space-y-3">
                  {activeMediaLinks.map((item, index) => {
                    const url = getSafeExternalUrl(item.url);
                    const referenceUrl = getSafeExternalUrl(item.referenceLink);
                    return (
                      <li key={item.id || `${item.url}-${index}`} className="rounded-xl border border-slate-200 p-4">
                        <p className="font-bold text-slate-800">{item.title || `${mediaLinkCards[activeMediaCard]?.title} link ${index + 1}`}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.shootTitle || "Shoot"}{item.submittedBy ? ` · Submitted by ${item.submittedBy}` : ""}
                          {item.submittedAt ? ` · ${new Date(item.submittedAt).toLocaleDateString()}` : ""}
                        </p>
                        {url ? (
                          <a href={url} target="_blank" rel="noopener noreferrer" className="mt-3 flex min-w-0 items-center gap-2 text-sm font-semibold text-indigo-600 underline underline-offset-2 hover:text-indigo-800">
                            <Link2 className="h-4 w-4 shrink-0" />
                            <span className="break-all">{item.url}</span>
                          </a>
                        ) : (
                          <p className="mt-3 break-all text-sm text-slate-600">{item.url || "No valid URL was submitted."}</p>
                        )}
                        {referenceUrl && (
                          <a href={referenceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-500 underline underline-offset-2 hover:text-slate-700">
                            <Link2 className="h-4 w-4 shrink-0" />
                            <span className="break-all">{item.referenceLink}</span>
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                  No links have been submitted for this category in this workspace.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default ShootManagementPage;
