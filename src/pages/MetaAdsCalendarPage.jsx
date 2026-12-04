import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  FileText,
  Loader2,
  Search,
  UserRound,
} from "lucide-react";
import { toast } from "react-toastify";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";

const dateKey = (date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, "0"),
  String(date.getDate()).padStart(2, "0"),
].join("-");

const formatDate = (value, options = { day: "numeric", month: "long", year: "numeric" }) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", options);

const safeExternalUrl = (value) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

const MetaAdsCalendarPage = () => {
  const { role, roles = [] } = useAuth();
  const navigate = useNavigate();
  const canManageCalendar = [role, ...roles].some((userRole) =>
    ["ADMIN", "HR"].includes(String(userRole || "").toUpperCase()),
  );
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [activeDate, setActiveDate] = useState(() => dateKey(new Date()));
  const [selectedDates, setSelectedDates] = useState([]);
  const [entries, setEntries] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectionOverrides, setSelectionOverrides] = useState({});
  const [projectSearch, setProjectSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [projectsLoading, setProjectsLoading] = useState(canManageCalendar);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const monthYear = month.getFullYear();
  const monthIndex = month.getMonth();
  const monthStart = new Date(monthYear, monthIndex, 1);
  const monthEntries = useMemo(() => {
    const grouped = new Map();
    for (const entry of entries) {
      grouped.set(entry.date, [...(grouped.get(entry.date) || []), entry]);
    }
    return grouped;
  }, [entries]);
  const activeEntries = monthEntries.get(activeDate) || [];
  const selectedProjectIds = selectionOverrides[activeDate] ??
    activeEntries.map((entry) => entry.projectId);
  const visibleProjects = projects.filter((project) =>
    project.projectName?.toLowerCase().includes(projectSearch.trim().toLowerCase()),
  );
  const submittedCount = entries.filter(
    (entry) => entry.report && entry.report.approvalStatus !== "REJECTED",
  ).length;

  useEffect(() => {
    let active = true;
    const loadCalendar = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await API.get("/api/marketing-reports/calendar", {
          params: {
            from: dateKey(new Date(monthYear, monthIndex, 1)),
            to: dateKey(new Date(monthYear, monthIndex + 1, 0)),
          },
        });
        if (active) setEntries(response.data?.data || []);
      } catch (requestError) {
        if (active) {
          setError(requestError.response?.data?.message || "Could not load the Meta Ads calendar.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadCalendar();
    return () => {
      active = false;
    };
  }, [monthYear, monthIndex]);

  useEffect(() => {
    if (!canManageCalendar) return undefined;
    let active = true;
    const loadProjects = async () => {
      setProjectsLoading(true);
      try {
        const fetchDepartmentProjects = async (department) => {
          const firstResponse = await API.get("/api/projects", {
            params: { department, limit: 100, page: 1, summary: true },
          });
          const totalPages = firstResponse.data?.pagination?.totalPages || 1;
          const remainingPages = await Promise.all(
            Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
              API.get("/api/projects", {
                params: { department, limit: 100, page: index + 2, summary: true },
              }),
            ),
          );
          return [
            ...(firstResponse.data?.data || []),
            ...remainingPages.flatMap((response) => response.data?.data || []),
          ];
        };
        const [marketingProjects, metaProjects] = await Promise.all([
          fetchDepartmentProjects("Marketing"),
          fetchDepartmentProjects("Meta"),
        ]);
        if (active) {
          const uniqueProjects = new Map(
            [...marketingProjects, ...metaProjects]
              .filter((project) => /marketing|meta/i.test(project.department?.name || ""))
              .map((project) => [project.id, project]),
          );
          setProjects([...uniqueProjects.values()]);
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.response?.data?.message || "Could not load Meta Ads projects.");
        }
      } finally {
        if (active) setProjectsLoading(false);
      }
    };
    loadProjects();
    return () => {
      active = false;
    };
  }, [canManageCalendar]);

  const firstWeekday = monthStart.getDay();
  const calendarDays = Array.from({ length: 42 }, (_, index) =>
    new Date(monthYear, monthIndex, index - firstWeekday + 1),
  );

  const changeMonth = (offset) => {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setMonth(nextMonth);
    setActiveDate(dateKey(nextMonth));
    setSelectedDates([]);
  };

  const saveSchedule = async () => {
    setSaving(true);
    setError("");
    const datesToSave = [...selectedDates].sort();
    try {
      const response = await API.put("/api/marketing-reports/calendar", {
        dates: datesToSave,
        projectIds: selectedProjectIds,
      });
      const savedEntries = response.data?.data || [];
      setEntries((previous) => [
        ...previous.filter((entry) => !datesToSave.includes(entry.date)),
        ...savedEntries,
      ]);
      setSelectionOverrides((previous) => {
        const next = { ...previous };
        for (const date of datesToSave) delete next[date];
        return next;
      });
      toast.success(`Meta Ads schedule saved for ${datesToSave.length} date${datesToSave.length === 1 ? "" : "s"}.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save this Meta Ads schedule.");
    } finally {
      setSaving(false);
    }
  };

  const toggleProject = (projectId) => {
    setSelectionOverrides((previous) => {
      const currentSelection = previous[activeDate] ?? activeEntries.map((entry) => entry.projectId);
      return {
        ...previous,
        [activeDate]: currentSelection.includes(projectId)
          ? currentSelection.filter((id) => id !== projectId)
          : [...currentSelection, projectId],
      };
    });
  };

  const startReport = (projectId) => {
    navigate(`/project/${projectId}?metaAdsReportDate=${encodeURIComponent(activeDate)}`);
  };

  const isSelectionDirty = selectedDates.some((date) => {
    const dateEntries = monthEntries.get(date) || [];
    return selectedProjectIds.length !== dateEntries.length ||
      selectedProjectIds.some((projectId) => !dateEntries.some((entry) => entry.projectId === projectId));
  });

  const selectCalendarDate = (date) => {
    if (selectedDates.includes(date)) {
      const remainingDates = selectedDates.filter((selectedDate) => selectedDate !== date);
      setSelectedDates(remainingDates);
      if (activeDate === date && remainingDates.length > 0) setActiveDate(remainingDates[0]);
      return;
    }
    setSelectedDates((previous) => [...previous, date].sort());
    setActiveDate(date);
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-orange-700">
              <BarChart3 size={16} /> Meta Ads
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Meta Ads Calendar</h1>
            <p className="mt-2 text-sm text-slate-500">
              Schedule Meta Ads reports by date and track submissions from assigned managers.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <p className="text-xl font-black">{entries.length}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Scheduled</p>
            </div>
            <div className="rounded-2xl border border-emerald-100 bg-white px-4 py-3 shadow-sm">
              <p className="text-xl font-black text-emerald-700">{submittedCount}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Reports received</p>
            </div>
          </div>
        </header>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-lg font-extrabold">{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2>
                <p className="mt-0.5 text-xs text-slate-400">Select dates to view or schedule projects</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month" className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
                  <ChevronLeft size={18} />
                </button>
                <button type="button" onClick={() => changeMonth(1)} aria-label="Next month" className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day} className="py-3 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">{day}</div>
              ))}
            </div>
            {loading ? (
              <div className="flex min-h-80 items-center justify-center gap-3 text-sm font-medium text-slate-500">
                <Loader2 className="animate-spin text-orange-600" size={20} /> Loading calendar...
              </div>
            ) : (
              <div className="grid grid-cols-7">
                {calendarDays.map((day) => {
                  const key = dateKey(day);
                  const dayEntries = monthEntries.get(key) || [];
                  const isCurrentMonth = day.getMonth() === month.getMonth();
                  const isSelected = selectedDates.includes(key);
                  const isFocused = key === activeDate;
                  const received = dayEntries.filter(
                    (entry) => entry.report && entry.report.approvalStatus !== "REJECTED",
                  ).length;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!isCurrentMonth}
                      onClick={() => selectCalendarDate(key)}
                      aria-pressed={isSelected}
                      className={`min-h-[82px] border-b border-r border-slate-100 p-2 text-left transition hover:bg-orange-50/60 disabled:cursor-default disabled:hover:bg-white sm:min-h-[100px] sm:p-3 ${
                        isFocused ? "bg-orange-50 ring-2 ring-inset ring-orange-500" : isSelected ? "bg-orange-50/50" : ""
                      } ${isCurrentMonth ? "text-slate-800" : "text-slate-300"}`}
                    >
                      <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${
                        isSelected ? "bg-orange-600 text-white" : ""
                      }`}>{day.getDate()}</span>
                      {dayEntries.length > 0 && (
                        <span className="mt-2 block truncate rounded-lg bg-slate-100 px-1.5 py-1 text-[9px] font-bold text-slate-600 sm:text-[10px]">
                          {received}/{dayEntries.length} reports
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-orange-700">
                  <CalendarDays size={17} />
                  <span className="text-xs font-bold uppercase tracking-wider">Selected date</span>
                </div>
                <h2 className="mt-1 text-xl font-black">{formatDate(activeDate)}</h2>
                <p className="mt-1 text-xs font-medium text-slate-400">
                  {selectedDates.length} date{selectedDates.length === 1 ? "" : "s"} selected
                </p>
              </div>
              {canManageCalendar && (
                <button
                  type="button"
                  disabled={saving || projectsLoading || selectedDates.length === 0 || !isSelectionDirty}
                  onClick={saveSchedule}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  {selectedDates.length > 1 ? `Save ${selectedDates.length} dates` : "Save"}
                </button>
              )}
            </div>

            {canManageCalendar && (
              <div className="mb-5">
                <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-orange-50 px-3 py-2.5 text-xs text-orange-800">
                  <span>The selected project list applies to every selected date.</span>
                  {selectedDates.length > 1 && (
                    <button type="button" onClick={() => setSelectedDates([activeDate])} className="shrink-0 font-bold underline underline-offset-2">
                      Only this date
                    </button>
                  )}
                </div>
                <label className="relative block">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={projectSearch}
                    onChange={(event) => setProjectSearch(event.target.value)}
                    placeholder="Search Meta Ads projects"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                  />
                </label>
                <p className="mt-2 text-xs text-slate-400">
                  {selectedProjectIds.length} project{selectedProjectIds.length === 1 ? "" : "s"} selected
                </p>
                <div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-xl border border-slate-100 p-2">
                  {projectsLoading ? (
                    <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-400">
                      <Loader2 size={16} className="animate-spin" /> Loading projects...
                    </div>
                  ) : visibleProjects.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-400">No Meta Ads projects found.</p>
                  ) : visibleProjects.map((project) => (
                    <label key={project.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-orange-50">
                      <input
                        type="checkbox"
                        checked={selectedProjectIds.includes(project.id)}
                        onChange={() => toggleProject(project.id)}
                        className="h-4 w-4 accent-orange-600"
                      />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-700">{project.projectName}</span>
                      <span className="text-[10px] text-slate-400">
                        {project.assignments?.map((assignment) => assignment.manager?.name).filter(Boolean).join(", ") || "No manager"}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                Projects & reports ({activeEntries.length})
              </h3>
              {activeEntries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center">
                  <FileText size={24} className="mx-auto text-slate-300" />
                  <p className="mt-2 text-sm font-semibold text-slate-600">No projects scheduled</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {canManageCalendar ? "Select projects above and save this date." : "There are no Meta Ads reports scheduled for this date."}
                  </p>
                </div>
              ) : (
                <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
                  {activeEntries.map((entry) => {
                    const report = entry.report;
                    const isRejected = report?.approvalStatus === "REJECTED";
                    const hasUnableReason = Boolean(report?.unableToSubmitReason);
                    const evidenceUrl = safeExternalUrl(report?.unableToSubmitScreenshotUrl);
                    return (
                      <article key={entry.id} className="rounded-2xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="font-bold text-slate-800">{entry.project.projectName}</h4>
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                              <UserRound size={13} />
                              {report?.manager?.name ||
                                entry.project.assignments?.map((assignment) => assignment.manager?.name).filter(Boolean).join(", ") ||
                                "No manager assigned"}
                            </p>
                          </div>
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            report && !isRejected
                              ? hasUnableReason ? "bg-orange-50 text-orange-700" : "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}>
                            {report && !isRejected ? <CheckCircle2 size={12} /> : <Clock3 size={12} />}
                            {hasUnableReason ? "Unable to submit" : isRejected ? "Needs revision" : report ? "Report received" : "Awaiting report"}
                          </span>
                        </div>
                        {report ? (
                          <div className="mt-3 border-t border-slate-100 pt-3">
                            {hasUnableReason ? (
                              <p className="text-sm text-slate-600">{report.unableToSubmitReason}</p>
                            ) : (
                              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate-600">
                                <span>Ad running: {report.isAdRunning === null ? "—" : report.isAdRunning ? "Yes" : "No"}</span>
                                {report.typeOfAds && <span>Type: {report.typeOfAds}</span>}
                                {report.todayReachObtained != null && <span>Reach: {report.todayReachObtained}</span>}
                                {report.todayAmountSpend != null && <span>Spend: ₹{report.todayAmountSpend}</span>}
                                {report.leadObtained != null && <span>Leads: {report.leadObtained}</span>}
                              </div>
                            )}
                            {report.reasonNotRunning && <p className="mt-2 text-xs text-slate-500">{report.reasonNotRunning}</p>}
                            {report.reviewNote && <p className="mt-2 text-xs text-rose-600">Review: {report.reviewNote}</p>}
                            <div className="mt-3 flex flex-wrap gap-2">
                              {(report.videoLinks || []).map((link, index) => (
                                safeExternalUrl(link) ? (
                                  <a key={`${link}-${index}`} href={safeExternalUrl(link)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200">
                                    <ExternalLink size={13} /> Video {index + 1}
                                  </a>
                                ) : null
                              ))}
                              {evidenceUrl && (
                                <a href={evidenceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-700 hover:bg-orange-100">
                                  <ExternalLink size={13} /> View evidence
                                </a>
                              )}
                            </div>
                          </div>
                        ) : null}
                        {(!report || isRejected) && !canManageCalendar && (
                          <button
                            type="button"
                            onClick={() => startReport(entry.projectId)}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-2 text-xs font-bold text-white hover:bg-orange-700"
                          >
                            <FileText size={13} /> Submit this report
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
};

export default MetaAdsCalendarPage;
