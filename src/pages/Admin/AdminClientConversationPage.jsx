import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Headphones,
  LoaderCircle,
  MessageSquareText,
  RefreshCw,
  Search,
  Users,
  UserRound,
  Volume2,
} from "lucide-react";
import API from "../../services/api";

const DEPARTMENTS = [
  { value: "marketing", label: "Meta Ads" },
  { value: "social", label: "Social Media" },
  { value: "seo", label: "SEO" },
];

const matchesDepartment = (project, category) => {
  const name = String(project.department?.name || "").toLowerCase();
  if (category === "marketing") return name.includes("marketing") || name.includes("meta") || name.includes("ads");
  if (category === "social") return name.includes("social") || name.includes("smm");
  return name.includes("seo");
};

const formatDate = (value) => value
  ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  : "Date unavailable";

const REPORT_DEPARTMENT = {
  marketing: "Marketing",
  social: "Social Media",
  seo: "SEO",
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const getWeekPeriod = (date) => {
  const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const monday = new Date(utcDate);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const thursday = new Date(monday);
  thursday.setUTCDate(thursday.getUTCDate() + 3);
  const year = thursday.getUTCFullYear();
  const firstMonday = new Date(Date.UTC(year, 0, 4));
  firstMonday.setUTCDate(firstMonday.getUTCDate() - ((firstMonday.getUTCDay() + 6) % 7));
  return {
    year,
    weekNumber: Math.floor((monday.getTime() - firstMonday.getTime()) / (7 * 24 * 60 * 60 * 1000)) + 1,
  };
};

const getMonthWeeks = (year, monthIndex) => {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const weeks = [];
  for (let startDay = 1; startDay <= daysInMonth; startDay += 7) {
    const endDay = Math.min(startDay + 6, daysInMonth);
    const startDate = new Date(year, monthIndex, startDay);
    const endDate = new Date(year, monthIndex, endDay, 23, 59, 59, 999);
    const period = getWeekPeriod(startDate);
    const dateLabel = (date) => `${date.getDate()} ${MONTH_NAMES[date.getMonth()].slice(0, 3)}`;
    weeks.push({
      index: weeks.length,
      startDate,
      endDate,
      startDay,
      endDay,
      ...period,
      label: `Week ${weeks.length + 1}`,
      dateRange: `${dateLabel(startDate)}–${dateLabel(endDate)}`,
    });
  }
  return weeks;
};

const getCurrentWeekIndex = (weeks, date) =>
  weeks.findIndex((week) => date >= week.startDate && date <= week.endDate);

const getReportClients = (clients) => {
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

const getReportScreenshots = (screenshots) => {
  if (Array.isArray(screenshots)) return screenshots.filter((url) => typeof url === "string");
  if (typeof screenshots !== "string") return [];
  try {
    const parsed = JSON.parse(screenshots);
    return Array.isArray(parsed) ? parsed.filter((url) => typeof url === "string") : [];
  } catch (parseError) {
    console.error("Unable to parse screenshots in weekly report:", parseError);
    return [];
  }
};

async function fetchAllProjects() {
  const first = await API.get("/api/projects", { params: { limit: 100, page: 1 } });
  const firstProjects = first.data?.data || [];
  const pages = Number(first.data?.pagination?.totalPages) || 1;
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, index) =>
      API.get("/api/projects", { params: { limit: 100, page: index + 2 } }),
    ),
  );
  return [
    ...firstProjects,
    ...rest.flatMap((response) => response.data?.data || []),
  ].filter((project) => DEPARTMENTS.some((department) => matchesDepartment(project, department.value)));
}

export default function AdminClientConversationPage() {
  const now = new Date();
  const [projects, setProjects] = useState([]);
  const [department, setDepartment] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [conversations, setConversations] = useState({});
  const [conversationErrors, setConversationErrors] = useState({});
  const [weeklyReportSummary, setWeeklyReportSummary] = useState([]);
  const [weeklyReportFilter, setWeeklyReportFilter] = useState("all");
  const [weeklyReportLoadedKey, setWeeklyReportLoadedKey] = useState("");
  const [weeklyReportError, setWeeklyReportError] = useState("");
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedWeekIndex, setSelectedWeekIndex] = useState(() => {
    const monthWeeks = getMonthWeeks(now.getFullYear(), now.getMonth());
    const weekIndex = getCurrentWeekIndex(monthWeeks, now);
    return weekIndex === -1 ? 0 : weekIndex;
  });

  const departmentProjects = useMemo(
    () => projects.filter((project) => department === "all"
      ? DEPARTMENTS.some((item) => matchesDepartment(project, item.value))
      : matchesDepartment(project, department)),
    [projects, department],
  );
  const filteredProjects = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return departmentProjects;
    return departmentProjects.filter((project) => {
      const searchableValues = [
        project.projectName,
        project.clientName,
        project.department?.name,
        ...(project.assignments || []).map((assignment) => assignment.manager?.name),
      ];
      return searchableValues.some((value) => String(value || "").toLowerCase().includes(term));
    });
  }, [departmentProjects, searchTerm]);
  const loadingConversation = departmentProjects.some((project) =>
    !Object.hasOwn(conversations, project.id) && !conversationErrors[project.id],
  );
  const visibleWeeklyReportSummary = useMemo(
    () => weeklyReportSummary.filter((manager) => {
      const submittedCount = manager.expectedCount - manager.missingProjects.length;
      if (weeklyReportFilter === "filled") return submittedCount > 0;
      if (weeklyReportFilter === "missing") return manager.missingProjects.length > 0;
      return true;
    }),
    [weeklyReportFilter, weeklyReportSummary],
  );
  const totalExpectedReports = weeklyReportSummary.reduce(
    (count, manager) => count + manager.expectedCount,
    0,
  );
  const totalMissingReports = weeklyReportSummary.reduce(
    (count, manager) => count + manager.missingProjects.length,
    0,
  );
  const totalSubmittedReports = totalExpectedReports - totalMissingReports;
  const monthWeeks = useMemo(
    () => getMonthWeeks(selectedYear, selectedMonth),
    [selectedYear, selectedMonth],
  );
  const selectedWeek = monthWeeks[selectedWeekIndex] || monthWeeks[0];
  const selectedWeekNumber = selectedWeek?.weekNumber;
  const selectedWeekYear = selectedWeek?.year || selectedYear;
  const weeklyReportKey = `${department}-${selectedWeekYear}-${selectedMonth}-${selectedWeekNumber}-${refreshKey}`;
  const weeklyReportLoading = Boolean(
    department && !loadingProjects && weeklyReportLoadedKey !== weeklyReportKey,
  );
  const availableYears = Array.from({ length: 10 }, (_, index) => now.getFullYear() - index);

  useEffect(() => {
    let active = true;
    fetchAllProjects()
      .then((data) => {
        if (active) setProjects(data);
      })
      .catch((requestError) => {
        console.error("Unable to load projects for client conversations:", requestError);
        if (active) setError(requestError.response?.data?.message || "Could not load projects.");
      })
      .finally(() => {
        if (active) setLoadingProjects(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (!department || loadingProjects) return undefined;

    let active = true;

    const reportDepartments = department === "all"
      ? DEPARTMENTS
      : DEPARTMENTS.filter((item) => item.value === department);

    Promise.all(reportDepartments.map((item) => API.get("/api/weekly-voice-reports", {
      params: {
        department: REPORT_DEPARTMENT[item.value],
        weekNumber: selectedWeekNumber,
        year: selectedWeekYear,
      },
    })))
      .then((responses) => {
        if (!active) return;
        const reports = responses.flatMap((response) => response.data?.data || []);
        const submittedByManager = new Map();
        reports
          .filter((report) => report.qaStatus !== "REJECTED")
          .forEach((report) => {
            const managerId = String(report.managerId || report.manager?.id || "");
            if (!managerId) return;
            const submittedProjectIds = submittedByManager.get(managerId) || new Set();
            getReportClients(report.clients).forEach((client) => {
              if (client?.id) submittedProjectIds.add(String(client.id));
            });
            submittedByManager.set(managerId, submittedProjectIds);
          });

        const managers = new Map();
        departmentProjects
          .filter((project) => project.isRunning === true || project.status === "ONGOING")
          .forEach((project) => {
            (project.assignments || []).forEach((assignment) => {
              const manager = assignment.manager;
              if (!manager?.id) return;
              const key = String(manager.id);
              const entry = managers.get(key) || {
                id: key,
                name: manager.name || "Manager",
                missingProjects: [],
                expectedCount: 0,
              };
              entry.expectedCount += 1;
              if (!submittedByManager.get(key)?.has(String(project.id))) {
                entry.missingProjects.push(project.projectName || project.clientName || "Untitled project");
              }
              managers.set(key, entry);
            });
          });

        setWeeklyReportSummary(
          [...managers.values()].sort((left, right) =>
            right.missingProjects.length - left.missingProjects.length
            || left.name.localeCompare(right.name),
          ),
        );
        setWeeklyReportLoadedKey(weeklyReportKey);
      })
      .catch((requestError) => {
        console.error("Unable to load weekly voice report status:", requestError);
        if (active) {
          setWeeklyReportError(
            requestError.response?.data?.message || "Could not load weekly report status.",
          );
          setWeeklyReportSummary([]);
          setWeeklyReportLoadedKey(weeklyReportKey);
        }
      });

    return () => {
      active = false;
    };
  }, [department, departmentProjects, loadingProjects, refreshKey, selectedWeekNumber, selectedWeekYear, weeklyReportKey]);

  useEffect(() => {
    if (!department || loadingProjects || !departmentProjects.length) return undefined;

    let active = true;
    const loadConversations = async () => {
      for (let index = 0; index < departmentProjects.length; index += 5) {
        const batch = departmentProjects.slice(index, index + 5);
        const results = await Promise.all(batch.map(async (project) => {
          try {
            const response = await API.get(`/api/projects/${project.id}/client-conversation`);
            return {
              projectId: project.id,
              conversation: response.data?.data || { voiceReports: [], pendingItems: [] },
            };
          } catch (requestError) {
            console.error(`Unable to load conversation for project ${project.id}:`, requestError);
            return {
              projectId: project.id,
              error: requestError.response?.data?.message || "Could not load this project’s conversation.",
            };
          }
        }));

        if (!active) return;
        setConversations((current) => ({
          ...current,
          ...Object.fromEntries(results
            .filter((result) => "conversation" in result)
            .map((result) => [result.projectId, result.conversation])),
        }));
        setConversationErrors((current) => ({
          ...current,
          ...Object.fromEntries(results
            .filter((result) => "error" in result)
            .map((result) => [result.projectId, result.error])),
        }));
      }

    };

    loadConversations();
    return () => {
      active = false;
    };
  }, [department, departmentProjects, loadingProjects]);

  const selectDepartment = (value) => {
    setDepartment(value);
    setConversations({});
    setConversationErrors({});
    setWeeklyReportSummary([]);
    setWeeklyReportLoadedKey("");
    setWeeklyReportError("");
    setError("");
  };

  const selectYear = (value) => {
    setSelectedYear(Number(value));
    setSelectedWeekIndex(0);
    setWeeklyReportSummary([]);
    setWeeklyReportLoadedKey("");
    setWeeklyReportError("");
  };

  const selectMonth = (value) => {
    setSelectedMonth(Number(value));
    setSelectedWeekIndex(0);
    setWeeklyReportSummary([]);
    setWeeklyReportLoadedKey("");
    setWeeklyReportError("");
  };

  const selectWeek = (value) => {
    setSelectedWeekIndex(Number(value));
    setWeeklyReportSummary([]);
    setWeeklyReportLoadedKey("");
    setWeeklyReportError("");
  };

  const refresh = () => {
    setError("");
    setLoadingProjects(true);
    setConversations({});
    setConversationErrors({});
    setWeeklyReportSummary([]);
    setWeeklyReportLoadedKey("");
    setWeeklyReportError("");
    setRefreshKey((current) => current + 1);
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-sky-600 p-3 text-white shadow-lg shadow-sky-200">
              <Headphones size={25} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-sky-700">Admin workspace</p>
              <h1 className="mt-1 text-2xl font-black text-slate-900 md:text-3xl">Client Conversation</h1>
              <p className="mt-1 text-sm text-slate-500">Review weekly voice recordings and pending follow-ups by project.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loadingProjects || loadingConversation}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={16} className={loadingProjects || loadingConversation ? "animate-spin" : ""} />
            Refresh
          </button>
        </header>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <label className="block">
            <span className="mb-2 block text-sm font-bold text-slate-700">1. Select department</span>
            <select
              value={department}
              onChange={(event) => selectDepartment(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
            >
              <option value="">Choose Meta Ads, Social Media, or SEO</option>
              <option value="all">All departments</option>
              {DEPARTMENTS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          {department && (
            <label className="relative mt-4 block">
              <span className="mb-2 block text-sm font-bold text-slate-700">Search projects or clients</span>
              <Search size={18} className="absolute left-3 top-[2.65rem] text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search by project, client, or manager name..."
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
              />
            </label>
          )}
          {department && (
            <div className="mt-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    {department === "all"
                      ? "Projects across all departments"
                      : `All ${DEPARTMENTS.find((item) => item.value === department)?.label} projects`}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">Recordings and follow-ups are shown under each project.</p>
                </div>
                {!loadingProjects && filteredProjects.length > 0 && (
                  <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700">
                    {filteredProjects.length} {filteredProjects.length === 1 ? "project" : "projects"}
                  </span>
                )}
              </div>
              {!loadingProjects && (
                <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/50 p-4 md:p-5">
                <div className="mb-5 grid gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">1. Select year</span>
                    <select
                      value={selectedYear}
                      onChange={(event) => selectYear(event.target.value)}
                      className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
                    >
                      {availableYears.map((year) => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">2. Select month</span>
                    <select
                      value={selectedMonth}
                      onChange={(event) => selectMonth(event.target.value)}
                      className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
                    >
                      {MONTH_NAMES.map((month, index) => (
                        <option key={month} value={index}>{month}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">3. Select week</span>
                    <select
                      value={selectedWeekIndex}
                      onChange={(event) => selectWeek(event.target.value)}
                      className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
                    >
                      {monthWeeks.map((week) => (
                        <option key={week.index} value={week.index}>
                          {week.label} · {week.dateRange}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users size={18} className="text-amber-700" />
                      <div>
                        <h3 className="font-black text-slate-900">Weekly voice report status</h3>
                        <p className="text-xs text-slate-500">
                          {selectedWeek?.label} ({selectedWeek?.dateRange}), {selectedWeekYear} · Active assigned projects
                        </p>
                      </div>
                    </div>
                    {!weeklyReportLoading && !weeklyReportError && weeklyReportSummary.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Filter managers by report status"
                          value={weeklyReportFilter}
                          onChange={(event) => setWeeklyReportFilter(event.target.value)}
                          className="rounded-full border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
                        >
                          <option value="all">All managers</option>
                          <option value="filled">With filled reports</option>
                          <option value="missing">With not-filled reports</option>
                        </select>
                        <span className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-600">
                          {totalSubmittedReports} filled · {totalMissingReports} not filled
                        </span>
                      </div>
                    )}
                  </div>

                  {weeklyReportLoading ? (
                    <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
                      <LoaderCircle size={17} className="animate-spin" /> Checking manager submissions...
                    </div>
                  ) : weeklyReportError ? (
                    <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                      <AlertCircle size={17} className="mt-0.5 shrink-0" />
                      {weeklyReportError}
                    </div>
                  ) : weeklyReportSummary.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-amber-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
                      No active managers are assigned to projects in {department === "all" ? "these departments" : "this department"}.
                    </p>
                  ) : visibleWeeklyReportSummary.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-amber-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
                      No managers match this report status filter.
                    </p>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                      {visibleWeeklyReportSummary.map((manager) => {
                        const missingCount = manager.missingProjects.length;
                        const submittedCount = manager.expectedCount - missingCount;
                        return (
                          <article
                            key={manager.id}
                            className={`rounded-xl border p-4 ${
                              missingCount
                                ? "border-amber-200 bg-white"
                                : "border-emerald-200 bg-emerald-50/70"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-2">
                                <UserRound size={17} className={missingCount ? "text-amber-700" : "text-emerald-700"} />
                                <p className="truncate text-sm font-bold text-slate-900">{manager.name}</p>
                              </div>
                              <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-black text-emerald-800">
                                  {submittedCount} filled
                                </span>
                                <span className={`rounded-full px-2.5 py-1 text-xs font-black ${
                                  missingCount
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-slate-100 text-slate-600"
                                }`}>
                                  {missingCount} not filled
                                </span>
                              </div>
                            </div>
                            {missingCount ? (
                              <p className="mt-2 text-xs leading-5 text-slate-600">
                                Missing for: {manager.missingProjects.join(", ")}
                              </p>
                            ) : (
                              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 size={14} /> All weekly reports submitted
                              </p>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
              {loadingProjects ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                  <LoaderCircle size={18} className="animate-spin" /> Loading projects...
                </div>
              ) : filteredProjects.length ? (
                <div className="space-y-5">
                  {filteredProjects.map((project) => {
                    const conversation = conversations[project.id];
                    const projectError = conversationErrors[project.id];
                    const hasConversation = Object.hasOwn(conversations, project.id);
                    const voiceReports = (conversation?.voiceReports || []).filter((report) => {
                      const reportPeriod = report.scheduledDate
                        ? getWeekPeriod(new Date(`${String(report.scheduledDate).slice(0, 10)}T00:00:00`))
                        : { year: report.year, weekNumber: report.weekNumber };
                      return Number(reportPeriod.year) === selectedWeekYear
                        && Number(reportPeriod.weekNumber) === selectedWeekNumber;
                    });
                    const pendingItems = conversation?.pendingItems || [];
                    return (
                      <article
                        key={project.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
                      >
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="rounded-lg bg-sky-50 p-2 text-sky-700">
                            <BriefcaseBusiness size={18} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold uppercase tracking-wider text-sky-700">{project.department?.name}</p>
                              <h3 className="truncate text-lg font-black text-slate-900">{project.projectName}</h3>
                              <p className="truncate text-sm text-slate-500">{project.clientName || "Client"}</p>
                            </div>
                          </div>
                          {!projectError && (
                            <div className="flex gap-2">
                              <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700">
                                {voiceReports.length} reports
                              </span>
                              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                                {pendingItems.length} follow-ups
                              </span>
                            </div>
                          )}
                        </div>

                        {projectError ? (
                          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                            <AlertCircle size={18} className="mt-0.5 shrink-0" />
                            {projectError}
                          </div>
                        ) : !hasConversation ? (
                          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                            <LoaderCircle size={18} className="animate-spin" /> Loading project details...
                          </div>
                        ) : (
                          <div className="grid gap-5 xl:grid-cols-2">
                            <section>
                              <h4 className="mb-3 flex items-center gap-2 font-bold text-slate-800">
                                <Volume2 size={18} className="text-sky-600" />
                                Weekly reports
                              </h4>
                              {voiceReports.length ? (
                                <div className="space-y-3">
                                  {voiceReports.map((report) => (
                                    <div key={report.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700">
                                          <CalendarDays size={14} className="text-sky-600" />
                                          Week {report.weekNumber}, {report.year} · {report.reportType?.replaceAll("_", " ") || "VOICE"}
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                                          <UserRound size={14} />
                                          {report.manager?.name || "Manager"}
                                        </span>
                                      </div>
                                      {(Array.isArray(report.audioUrls) && report.audioUrls.length
                                        ? report.audioUrls
                                        : report.audioUrl ? [report.audioUrl] : []
                                      ).map((audioUrl, index) => (
                                        <audio
                                          key={`${report.id}-audio-${index}`}
                                          controls
                                          preload="none"
                                          src={audioUrl}
                                          className="mb-2 w-full"
                                        >
                                          Your browser does not support audio playback.
                                        </audio>
                                      ))}
                                      {getReportScreenshots(report.screenshots).map((url, index) => (
                                        <a
                                          key={`${report.id}-screenshot-${index}`}
                                          href={url}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="mr-2 inline-flex items-center gap-1.5 rounded-lg border border-sky-100 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                                        >
                                          <ExternalLink size={12} />
                                          Screenshot {index + 1}
                                        </a>
                                      ))}
                                      {report.reason && (
                                        <p className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                                          <span className="font-bold">Manager’s reason: </span>
                                          {report.reason}
                                        </p>
                                      )}
                                      {report.qaStatus === "REJECTED" && (
                                        <p className="mt-2 text-xs font-semibold text-rose-700">
                                          Needs revision{report.qaFeedback ? `: ${report.qaFeedback}` : ""}
                                        </p>
                                      )}
                                      <p className="mt-2 text-xs text-slate-400">Submitted {formatDate(report.submittedAt)}</p>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
                                  No weekly reports found for this project.
                                </p>
                              )}
                            </section>

                            <section>
                              <h4 className="mb-3 flex items-center gap-2 font-bold text-slate-800">
                                <MessageSquareText size={18} className="text-indigo-600" />
                                Pending from your side
                              </h4>
                              {pendingItems.length ? (
                                <div className="space-y-3">
                                  {pendingItems.map((item) => (
                                    <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-700">
                                          <CalendarDays size={14} />
                                          {formatDate(item.dueDate)}
                                        </span>
                                        <span className="text-xs text-slate-400">
                                          Added by {item.createdBy?.name || "Project team"} · {formatDate(item.createdAt)}
                                        </span>
                                      </div>
                                      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{item.note}</p>
                                      {Array.isArray(item.screenshots) && item.screenshots.length > 0 && (
                                        <div className="mt-3 flex flex-wrap gap-2">
                                          {item.screenshots.map((url, index) => (
                                            <a
                                              key={`${item.id}-pending-${index}-${url}`}
                                              href={url}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                                            >
                                              <ExternalLink size={12} />
                                              Pending screenshot {index + 1}
                                            </a>
                                          ))}
                                        </div>
                                      )}
                                      {Array.isArray(item.followUps) && item.followUps.length > 0 && (
                                        <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
                                          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Submitted follow-ups</p>
                                          {item.followUps.map((followUp) => (
                                            <div key={followUp.id} className="rounded-lg border border-slate-200 bg-white p-3">
                                              <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                                                  followUp.status === "FOLLOWED_UP"
                                                    ? "bg-emerald-50 text-emerald-700"
                                                    : "bg-rose-50 text-rose-700"
                                                }`}>
                                                  {followUp.status === "FOLLOWED_UP" ? "Follow Up" : "Unable to Follow Up"}
                                                </span>
                                                <span className="text-[11px] text-slate-400">
                                                  {followUp.submittedBy?.name || "Manager"} · {formatDate(followUp.createdAt)}
                                                </span>
                                              </div>
                                              {followUp.mediaType === "VOICE" && followUp.audioUrl ? (
                                                <audio controls preload="none" src={followUp.audioUrl} className="mt-2 h-9 w-full" />
                                              ) : Array.isArray(followUp.screenshots) && followUp.screenshots.length > 0 ? (
                                                <div className="mt-2 flex flex-wrap gap-2">
                                                  {followUp.screenshots.map((url, index) => (
                                                    <a
                                                      key={`${followUp.id}-follow-up-${index}-${url}`}
                                                      href={url}
                                                      target="_blank"
                                                      rel="noreferrer"
                                                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                                                    >
                                                      <ExternalLink size={12} />
                                                      Screenshot {index + 1}
                                                    </a>
                                                  ))}
                                                </div>
                                              ) : null}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
                                  No pending follow-ups for this project.
                                </p>
                              )}
                            </section>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 px-5 py-10 text-center text-sm text-slate-500">
                  {searchTerm.trim()
                    ? "No projects match your search."
                    : "No projects found for this department."}
                </p>
              )}
            </div>
          )}
        </section>

      </div>
    </main>
  );
}
