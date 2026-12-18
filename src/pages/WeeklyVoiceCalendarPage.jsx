import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  ExternalLink,
  FileAudio,
  FileText,
  Loader2,
  Search,
  UserRound,
} from "lucide-react";
import { toast } from "react-toastify";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  ALL_MANAGERS_FILTER,
  getProjectManagers,
  getUniqueProjectManagers,
  projectMatchesManager,
  UNASSIGNED_MANAGER_FILTER,
} from "../utils/projectManagerFilters";

const dateKey = (date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, "0"),
  String(date.getDate()).padStart(2, "0"),
].join("-");

const getWeeklyPeriod = (value) => {
  const date = String(value || "").slice(0, 10);
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return null;

  const periodStart = new Date(year, month - 1, Math.floor((day - 1) / 7) * 7 + 1);
  const yearStart = new Date(year, 0, 1);
  return {
    year,
    weekNumber: Math.floor((periodStart - yearStart) / (7 * 24 * 60 * 60 * 1000)) + 1,
  };
};

const reportClients = (clients) => {
  if (Array.isArray(clients)) return clients;
  if (typeof clients !== "string") return [];
  try {
    const parsed = JSON.parse(clients);
    return Array.isArray(parsed) ? parsed : [];
  } catch (parseError) {
    console.error("Unable to parse clients in weekly voice report:", parseError);
    return [];
  }
};

const formatDate = (value) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const departmentCategory = (department) => {
  const name = String(department || "").toLowerCase();
  if (name.includes("seo")) return "SEO";
  if (name.includes("social") || name.includes("smm")) return "Social Media";
  if (name.includes("marketing") || name.includes("meta")) return "Marketing";
  return null;
};

const mediaUrls = (value) => {
  if (Array.isArray(value)) return value.filter((url) => typeof url === "string");
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter((url) => typeof url === "string") : [];
    } catch {
      return [];
    }
  }
  return [];
};

const reportIsComplete = (report) => report && report.qaStatus !== "REJECTED";
const entryIsComplete = (entry) =>
  entry.project.assignments.length > 0
  && entry.reports.filter(reportIsComplete).length >= entry.project.assignments.length;

const WeeklyVoiceCalendarPage = () => {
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
  const [copyMode, setCopyMode] = useState(false);
  const [copySourceDate, setCopySourceDate] = useState("");
  const [copySourceProjectIds, setCopySourceProjectIds] = useState([]);
  const [copyDestinationDates, setCopyDestinationDates] = useState([]);
  const [projectSearch, setProjectSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [managerFilter, setManagerFilter] = useState(ALL_MANAGERS_FILTER);
  const [loading, setLoading] = useState(true);
  const [projectsLoading, setProjectsLoading] = useState(canManageCalendar);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const calendarDays = useMemo(() => {
    const first = new Date(year, monthIndex, 1);
    return Array.from({ length: 42 }, (_, index) =>
      new Date(year, monthIndex, index - first.getDay() + 1),
    );
  }, [year, monthIndex]);

  const entriesByDate = useMemo(() => {
    const grouped = new Map();
    entries.forEach((entry) => grouped.set(entry.date, [...(grouped.get(entry.date) || []), entry]));
    return grouped;
  }, [entries]);
  const activeEntries = entriesByDate.get(activeDate) || [];
  const selectedProjectIds = selectionOverrides[activeDate]
    ?? activeEntries.map((entry) => entry.projectId);
  const managerOptions = useMemo(() => getUniqueProjectManagers(projects), [projects]);
  const visibleProjects = projects.filter((project) => {
    const category = departmentCategory(project.department?.name);
    return (departmentFilter === "ALL" || category === departmentFilter)
      && projectMatchesManager(project, managerFilter)
      && project.projectName?.toLowerCase().includes(projectSearch.trim().toLowerCase());
  });
  const receivedCount = entries.filter(entryIsComplete).length;
  const scheduledCount = entries.length;
  const isSelectionDirty = selectedDates.some((date) => {
    const existingIds = (entriesByDate.get(date) || []).map((entry) => entry.projectId);
    return selectedProjectIds.length !== existingIds.length
      || selectedProjectIds.some((projectId) => !existingIds.includes(projectId));
  });

  useEffect(() => {
    let active = true;
    const loadCalendar = async () => {
      setLoading(true);
      setError("");
      try {
        const [calendarResponse, reportsResponse] = await Promise.all([
          API.get("/api/weekly-voice-reports/calendar", {
            params: {
              from: dateKey(new Date(year, monthIndex, 1)),
              to: dateKey(new Date(year, monthIndex + 1, 0)),
            },
          }),
          canManageCalendar
            ? API.get("/api/weekly-voice-reports", { params: { year } })
            : Promise.resolve({ data: { data: [] } }),
        ]);
        const reports = reportsResponse.data?.data || [];
        const calendarEntries = (calendarResponse.data?.data || []).map((entry) => {
          const period = getWeeklyPeriod(entry.date);
          if (!period) return entry;

          const assignedManagerIds = new Set(
            (entry.project.assignments || []).map((assignment) => assignment.manager?.id).filter(Boolean),
          );
          const reportsById = new Map(
            (entry.reports || []).map((report) => [report.id, report]),
          );

          reports.forEach((report) => {
            const reportPeriod = report.scheduledDate
              ? getWeeklyPeriod(report.scheduledDate)
              : { year: report.year, weekNumber: report.weekNumber };
            const managerId = report.managerId || report.manager?.id;
            if (
              !reportPeriod
              || reportPeriod.year !== period.year
              || reportPeriod.weekNumber !== period.weekNumber
              || !assignedManagerIds.has(managerId)
            ) {
              return;
            }

            const client = reportClients(report.clients)
              .find((item) => String(item?.id) === String(entry.projectId));
            if (!client) return;

            reportsById.set(report.id, {
              ...report,
              reason: client.reason || (
                report.reportType === "UNABLE_TO_SUBMIT" ? report.status : null
              ),
            });
          });

          return {
            ...entry,
            year: period.year,
            weekNumber: period.weekNumber,
            reports: [...reportsById.values()],
          };
        });
        if (active) setEntries(calendarEntries);
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.message || "Could not load the weekly voice calendar.");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadCalendar();
    return () => {
      active = false;
    };
  }, [year, monthIndex, canManageCalendar]);

  useEffect(() => {
    if (!canManageCalendar) return undefined;
    let active = true;
    const loadProjects = async () => {
      setProjectsLoading(true);
      try {
        const firstResponse = await API.get("/api/projects", {
          params: { limit: 100, page: 1, summary: true },
        });
        const totalPages = firstResponse.data?.pagination?.totalPages || 1;
        const pages = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, index) =>
            API.get("/api/projects", {
              params: { limit: 100, page: index + 2, summary: true },
            }),
          ),
        );
        const allProjects = [
          ...(firstResponse.data?.data || []),
          ...pages.flatMap((response) => response.data?.data || []),
        ].filter((project) =>
          departmentCategory(project.department?.name)
          && String(project.status || "").toUpperCase() !== "PAUSED"
          && (project.isRunning === true || project.isRunning === "true" || project.status === "ONGOING"),
        );
        if (active) setProjects(allProjects);
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.message || "Could not load projects.");
      } finally {
        if (active) setProjectsLoading(false);
      }
    };
    loadProjects();
    return () => {
      active = false;
    };
  }, [canManageCalendar]);

  const changeMonth = (offset) => {
    const next = new Date(year, monthIndex + offset, 1);
    setMonth(next);
    if (!copyMode) setActiveDate(dateKey(next));
    setSelectedDates([]);
    if (copyMode) setCopyDestinationDates([]);
  };

  const selectDate = (value) => {
    if (copyMode) {
      if (value === copySourceDate) return;
      setCopyDestinationDates((previous) =>
        previous.includes(value)
          ? previous.filter((date) => date !== value)
          : [...previous, value].sort(),
      );
      return;
    }
    setActiveDate(value);
    if (!canManageCalendar) return;
    setSelectedDates((previous) =>
      previous.includes(value)
        ? previous.filter((date) => date !== value)
        : [...previous, value].sort(),
    );
  };

  const toggleProject = (projectId) => {
    setSelectionOverrides((previous) => {
      const current = previous[activeDate] ?? activeEntries.map((entry) => entry.projectId);
      return {
        ...previous,
        [activeDate]: current.includes(projectId)
          ? current.filter((id) => id !== projectId)
          : [...current, projectId],
      };
    });
  };

  const startCopySchedule = () => {
    const sourceProjectIds = [...new Set(selectedProjectIds)];
    if (sourceProjectIds.length === 0) return;
    setCopySourceDate(activeDate);
    setCopySourceProjectIds(sourceProjectIds);
    setCopyDestinationDates([]);
    setCopyMode(true);
  };

  const cancelCopySchedule = () => {
    setCopyMode(false);
    setCopySourceDate("");
    setCopySourceProjectIds([]);
    setCopyDestinationDates([]);
  };

  const copyScheduleToDates = async () => {
    if (copyDestinationDates.length === 0 || copySourceProjectIds.length === 0) return;

    setSaving(true);
    setError("");
    let copiedCount = 0;
    try {
      for (const date of copyDestinationDates) {
        const existingProjectIds = selectionOverrides[date]
          ?? (entriesByDate.get(date) || []).map((entry) => entry.projectId);
        const projectIds = [...new Set([...existingProjectIds, ...copySourceProjectIds])];
        const response = await API.put("/api/weekly-voice-reports/calendar", {
          dates: [date],
          projectIds,
        });
        const savedEntries = response.data?.data || [];
        setEntries((previous) => [
          ...previous.filter((entry) => entry.date !== date),
          ...savedEntries,
        ]);
        setSelectionOverrides((previous) => {
          const next = { ...previous };
          delete next[date];
          return next;
        });
        copiedCount += 1;
      }

      toast.success(`Schedule copied to ${copiedCount} date${copiedCount === 1 ? "" : "s"}. Existing projects were kept.`);
      cancelCopySchedule();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not copy the schedule.";
      setError(copiedCount > 0
        ? `Copied to ${copiedCount} date${copiedCount === 1 ? "" : "s"}, but another destination failed: ${message}`
        : message);
    } finally {
      setSaving(false);
    }
  };

  const saveSchedule = async () => {
    const dates = [...selectedDates].sort();
    setSaving(true);
    setError("");
    try {
      const response = await API.put("/api/weekly-voice-reports/calendar", {
        dates,
        projectIds: selectedProjectIds,
      });
      const savedEntries = response.data?.data || [];
      setEntries((previous) => [
        ...previous.filter((entry) => !dates.includes(entry.date)),
        ...savedEntries,
      ]);
      setSelectionOverrides((previous) => {
        const next = { ...previous };
        dates.forEach((date) => delete next[date]);
        return next;
      });
      toast.success(`Weekly voice schedule saved for ${dates.length} date${dates.length === 1 ? "" : "s"}.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save this schedule.");
    } finally {
      setSaving(false);
    }
  };

  const submitReport = (entry) => {
    const department = departmentCategory(entry.project.department?.name) || "Marketing";
    navigate("/manager/weekly-voice-report", {
      state: {
        department,
        scheduledDate: activeDate,
        projectId: entry.projectId,
      },
    });
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-blue-700">
              <FileAudio size={16} /> Client Feedback Reports
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Weekly Voice Calendar</h1>
            <p className="mt-2 text-sm text-slate-500">
              Assign Meta Ads, SEO, and Social Media projects to their weekly report due dates.
            </p>
          </div>
          <div className="flex gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <p className="text-xl font-black">{scheduledCount}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Scheduled</p>
            </div>
            <div className="rounded-2xl border border-emerald-100 bg-white px-4 py-3 shadow-sm">
              <p className="text-xl font-black text-emerald-700">{receivedCount}</p>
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
                <p className="mt-0.5 text-xs text-slate-400">
                  {copyMode
                    ? `Select destination dates to copy the schedule from ${formatDate(copySourceDate)}`
                    : canManageCalendar
                      ? "Select one or more dates to schedule projects"
                      : "Choose a date to view assigned reports"}
                </p>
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
                <Loader2 className="animate-spin text-blue-600" size={20} /> Loading calendar...
              </div>
            ) : (
              <div className="grid grid-cols-7">
                {calendarDays.map((day) => {
                  const key = dateKey(day);
                  const dayEntries = entriesByDate.get(key) || [];
                  const currentMonth = day.getMonth() === monthIndex;
                  const selected = copyMode
                    ? copyDestinationDates.includes(key)
                    : selectedDates.includes(key);
                  const focused = key === activeDate;
                  const received = dayEntries.filter(entryIsComplete).length;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!currentMonth}
                      onClick={() => selectDate(key)}
                      aria-pressed={canManageCalendar ? selected : focused}
                      className={`min-h-[82px] border-b border-r border-slate-100 p-2 text-left transition hover:bg-blue-50/60 disabled:cursor-default disabled:hover:bg-white sm:min-h-[100px] sm:p-3 ${
                        focused ? "bg-blue-50 ring-2 ring-inset ring-blue-500" : selected ? "bg-blue-50/50" : ""
                      } ${currentMonth ? "text-slate-800" : "text-slate-300"}`}
                    >
                      <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${selected ? "bg-blue-600 text-white" : ""}`}>
                        {day.getDate()}
                      </span>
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
                <div className="flex items-center gap-2 text-blue-700">
                  <CalendarDays size={17} />
                  <span className="text-xs font-bold uppercase tracking-wider">Selected due date</span>
                </div>
                <h2 className="mt-1 text-xl font-black">{formatDate(activeDate)}</h2>
                {canManageCalendar && (
                  <p className="mt-1 text-xs font-medium text-slate-400">
                    {copyMode
                      ? `${copyDestinationDates.length} destination date${copyDestinationDates.length === 1 ? "" : "s"} selected`
                      : `${selectedDates.length} date${selectedDates.length === 1 ? "" : "s"} selected`}
                  </p>
                )}
              </div>
              {canManageCalendar && (
                <div className="flex shrink-0 flex-wrap justify-end gap-2">
                  {copyMode ? (
                    <>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={cancelCopySchedule}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving || projectsLoading || copyDestinationDates.length === 0}
                        onClick={copyScheduleToDates}
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {saving ? <Loader2 size={16} className="animate-spin" /> : <Copy size={16} />}
                        Copy to {copyDestinationDates.length} date{copyDestinationDates.length === 1 ? "" : "s"}
                      </button>
                    </>
                  ) : (
                    <>
                      {selectedProjectIds.length > 0 && (
                        <button
                          type="button"
                          disabled={saving || projectsLoading}
                          onClick={startCopySchedule}
                          className="inline-flex items-center gap-2 rounded-xl border border-blue-200 px-3 py-2.5 text-sm font-bold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Copy size={16} />
                          Copy schedule
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={saving || projectsLoading || selectedDates.length === 0 || !isSelectionDirty}
                        onClick={saveSchedule}
                        className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {saving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                        {selectedDates.length > 1 ? `Save ${selectedDates.length} dates` : "Save"}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {canManageCalendar && (
              <div className="mb-5">
                <p className="mb-3 rounded-xl bg-blue-50 px-3 py-2.5 text-xs text-blue-800">
                  {copyMode
                    ? `Copying ${copySourceProjectIds.length} project${copySourceProjectIds.length === 1 ? "" : "s"} from ${formatDate(copySourceDate)}. Existing projects on destination dates will be kept.`
                    : "The project list selected below will be assigned to every selected date."}
                </p>
                <div className="mb-3 flex flex-wrap gap-2">
                  {[
                    ["ALL", "All"],
                    ["Marketing", "Meta Ads"],
                    ["SEO", "SEO"],
                    ["Social Media", "Social Media"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setDepartmentFilter(value)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                        departmentFilter === value ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <label className="relative block">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      value={projectSearch}
                      onChange={(event) => setProjectSearch(event.target.value)}
                      placeholder="Search projects"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </label>
                  <label>
                    <span className="sr-only">Filter weekly voice projects by manager</span>
                    <select
                      aria-label="Filter weekly voice projects by manager"
                      value={managerFilter}
                      onChange={(event) => setManagerFilter(event.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:min-w-44"
                    >
                      <option value={ALL_MANAGERS_FILTER}>All Managers</option>
                      {managerOptions.map((manager) => (
                        <option key={manager.id} value={manager.id}>{manager.name}</option>
                      ))}
                      <option value={UNASSIGNED_MANAGER_FILTER}>Unassigned</option>
                    </select>
                  </label>
                </div>
                <p className="mt-2 text-xs text-slate-400">{selectedProjectIds.length} projects selected</p>
                <div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-xl border border-slate-100 p-2">
                  {projectsLoading ? (
                    <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-400">
                      <Loader2 size={16} className="animate-spin" /> Loading projects...
                    </div>
                  ) : visibleProjects.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-400">No projects found for this department.</p>
                  ) : visibleProjects.map((project) => (
                    <label key={project.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-blue-50">
                      <input
                        type="checkbox"
                        checked={selectedProjectIds.includes(project.id)}
                        onChange={() => toggleProject(project.id)}
                        disabled={copyMode}
                        className="h-4 w-4 accent-blue-600"
                      />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-700">{project.projectName}</span>
                      <span className="text-right text-[10px] text-slate-400">
                        {getProjectManagers(project).map((manager) => manager.name).join(", ") || "Unassigned"}
                        {" · "}
                        {project.department?.name}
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
                    {canManageCalendar ? "Select projects above and save this date." : "There are no weekly voice reports scheduled for this date."}
                  </p>
                </div>
              ) : (
                <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
                  {activeEntries.map((entry) => {
                    const completeReports = entry.reports.filter(reportIsComplete);
                    const assignedManagers = entry.project.assignments?.length || 0;
                    const allManagersSubmitted = entryIsComplete(entry);
                    const managerReport = entry.reports[0];
                  const entryPeriod = getWeeklyPeriod(entry.date);
                    return (
                      <article key={entry.id} className="rounded-2xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="font-bold text-slate-800">{entry.project.projectName}</h4>
                            <p className="mt-1 text-xs text-slate-400">
                              {entry.project.department?.name} · Week {entryPeriod?.weekNumber || entry.weekNumber}, {entryPeriod?.year || entry.year}
                            </p>
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                              <UserRound size={13} />
                              {entry.project.assignments?.map((assignment) => assignment.manager?.name).filter(Boolean).join(", ") || "No manager assigned"}
                            </p>
                          </div>
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            allManagersSubmitted ? "bg-emerald-50 text-emerald-700" : entry.reports.length ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"
                          }`}>
                            {allManagersSubmitted ? <CheckCircle2 size={12} /> : <Clock3 size={12} />}
                            {allManagersSubmitted
                              ? "Reports received"
                              : completeReports.length
                                ? `${completeReports.length}/${assignedManagers} received`
                                : entry.reports.length ? "Revision required" : "Awaiting report"}
                          </span>
                        </div>
                        {entry.reports.map((report) => {
                          const audioUrls = mediaUrls(report.audioUrls);
                          if (report.audioUrl && !audioUrls.includes(report.audioUrl)) audioUrls.unshift(report.audioUrl);
                          const screenshots = mediaUrls(report.screenshots);
                          return (
                            <div key={report.id} className="mt-3 border-t border-slate-100 pt-3">
                              <p className="text-xs font-semibold text-slate-600">
                                {report.manager?.name || "Manager"} · {report.reportType}
                                {report.qaStatus === "REJECTED" ? " · Needs revision" : ""}
                              </p>
                              {report.qaFeedback && <p className="mt-1 text-xs text-rose-600">{report.qaFeedback}</p>}
                              {report.reason && <p className="mt-1 text-xs text-slate-500">{report.reason}</p>}
                              <div className="mt-2 flex flex-wrap gap-2">
                                {audioUrls.map((url, index) => (
                                  <a key={`${report.id}-audio-${index}`} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
                                    <FileAudio size={13} /> Recording {index + 1}
                                  </a>
                                ))}
                                {screenshots.map((url, index) => (
                                  <a key={`${report.id}-image-${index}`} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                                    <ExternalLink size={13} /> Screenshot {index + 1}
                                  </a>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                        {!canManageCalendar && !reportIsComplete(managerReport) && (
                          <button
                            type="button"
                            onClick={() => submitReport(entry)}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700"
                          >
                            <FileText size={13} /> Submit weekly report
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

export default WeeklyVoiceCalendarPage;
