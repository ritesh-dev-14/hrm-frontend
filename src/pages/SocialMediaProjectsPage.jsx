import { useEffect, useState, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Loader2,
  CalendarDays,
  User2,
  ChevronRight,
  ClipboardList,
  Zap,
  PlusCircle,
  PlayCircle,
  PauseCircle,
  Download,
} from "lucide-react";
import { toast } from "react-toastify";

import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { PRIORITY_CONFIG } from "../utils/clientTier";
import ReasonModal from "../components/projects/ReasonModal";
import ProfessionalLoader from "../components/ProfessionalLoader";
import CreateTaskButton from "../components/taskCreation/CreateTaskButton";
import CreateTaskModal from "../components/taskCreation/CreateTaskModal";

const statusStyles = {
  DRAFT: "bg-slate-100 text-slate-600 border-slate-200",
  ASSIGNED: "bg-blue-50 text-blue-600 border-blue-200",
  COMPLETED: "bg-emerald-50 text-emerald-600 border-emerald-200",
  PENDING: "bg-orange-50 text-orange-600 border-orange-200",
};

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  show: {
    y: 0,
    opacity: 1,
    transition: { type: "spring", stiffness: 300, damping: 24 },
  },
};

// Keywords that identify the Social Media Department
const SOCIAL_MEDIA_KEYWORDS = [
  "social media",
  "social media department",
  "smm",
];

const isSocialMediaProject = (project) => {
  const deptName = project?.department?.name?.toLowerCase()?.trim() ?? "";
  return SOCIAL_MEDIA_KEYWORDS.some((kw) => deptName.includes(kw));
};

const getProjectsFromResponse = (response) =>
  response?.data?.data?.data || response?.data?.data || [];

const getPaginationFromResponse = (response) =>
  response?.data?.pagination || response?.data?.data?.pagination || {};

async function fetchAllSocialMediaProjects(params = {}) {
  const firstResponse = await API.get("/api/projects", {
    params: { ...params, department: "Social Media", limit: 100, page: 1 },
  });
  const firstProjects = getProjectsFromResponse(firstResponse);
  const totalPages = Number(getPaginationFromResponse(firstResponse).totalPages) || 1;
  const remainingResponses = await Promise.all(
    Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
      API.get("/api/projects", {
        params: { ...params, department: "Social Media", limit: 100, page: index + 2 },
      }),
    ),
  );
  return [
    ...firstProjects,
    ...remainingResponses.flatMap(getProjectsFromResponse),
  ];
}

const SocialMediaProjectsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [allProjects, setAllProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activationFilter, setActivationFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [managerFilter, setManagerFilter] = useState("all");
  const [availableManagers, setAvailableManagers] = useState([]);
  const [isLoadingManagers, setIsLoadingManagers] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    const page = Number(searchParams.get("page"));
    return Number.isSafeInteger(page) && page > 0 ? page : 1;
  });
  const [totalPages, setTotalPages] = useState(1);
  const [totalProjects, setTotalProjects] = useState(0);
  const [openModal, setOpenModal] = useState(false);
  
  // Reason Modal state
  const [isReasonModalOpen, setIsReasonModalOpen] = useState(false);
  const [selectedProjectForReason, setSelectedProjectForReason] = useState(null);

  const navigate = useNavigate();
  const { role } = useAuth();
  
  const [togglingStatusId, setTogglingStatusId] = useState(null);
  const toggleProjectStatus = async (event, project) => {
    event.stopPropagation();
    const isPaused = project.status === "PAUSED";
    const newStatus = isPaused ? "ONGOING" : "PAUSED";
    if (!window.confirm(`Are you sure you want to ${isPaused ? 'activate' : 'deactivate'} this project?`)) return;
    
    const projectId = project.id || project._id;
    setTogglingStatusId(projectId);
    try {
      const res = await API.patch(`/api/projects/${projectId}`, { status: newStatus });
      if (res?.data?.success) {
        toast.success(`Project ${isPaused ? 'activated' : 'deactivated'} successfully!`);
        if (activationFilter === "all" || (activationFilter === "active" && newStatus !== "PAUSED") || (activationFilter === "deactivated" && newStatus === "PAUSED")) {
          setAllProjects(prev => prev.map(p => (p.id || p._id) === projectId ? { ...p, status: newStatus } : p));
        } else {
          await loadData();
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update project status.");
    } finally {
      setTogglingStatusId(null);
    }
  };

  // Debounce search query
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      if (searchQuery !== debouncedSearch) {
        setCurrentPage(1); // Reset page on new search
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [searchQuery, debouncedSearch]);

  useEffect(() => {
    const pageParam = currentPage > 1 ? String(currentPage) : null;
    if (searchParams.get("page") === pageParam) return;

    const nextSearchParams = new URLSearchParams(searchParams);
    if (pageParam) {
      nextSearchParams.set("page", pageParam);
    } else {
      nextSearchParams.delete("page");
    }
    setSearchParams(nextSearchParams, { replace: true });
  }, [currentPage, searchParams, setSearchParams]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        page: currentPage,
        limit: 15,
        department: "Social Media",
      });
      if (activationFilter !== "all") {
        params.append("activation", activationFilter);
      }
      if (priorityFilter !== "all") {
        params.append("clientPriority", priorityFilter);
      }
      if (managerFilter !== "all") {
        params.append("managerId", managerFilter);
      }
      if (debouncedSearch) {
        params.append("search", debouncedSearch);
      }

      const response = await API.get(`/api/projects?${params.toString()}`);
      const responseData = response?.data;
      
      // Handle different possible backend response structures
      const projects = responseData?.data?.data || responseData?.data || [];
      const pagination = responseData?.pagination || responseData?.data?.pagination || {};

      setAllProjects(projects);
      setTotalPages(pagination.totalPages || 1);
      setTotalProjects(pagination.total || projects.length);
    } catch (error) {
      console.error("Failed to load social media projects:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentPage, debouncedSearch, activationFilter, priorityFilter, managerFilter]);

  useEffect(() => {
    let active = true;
    fetchAllSocialMediaProjects()
      .then((projects) => {
        const managers = new Map();
        projects.forEach((project) => {
          (project.assignments || []).forEach((assignment) => {
            const manager = assignment.manager;
            if (manager?.id) managers.set(String(manager.id), manager);
          });
        });
        if (active) {
          setAvailableManagers(
            [...managers.values()].sort((left, right) =>
              String(left.name || "").localeCompare(String(right.name || "")),
            ),
          );
        }
      })
      .catch((error) => {
        console.error("Failed to load social media project managers:", error);
        if (active) toast.error("Unable to load Social Media project managers.");
      })
      .finally(() => {
        if (active) setIsLoadingManagers(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedManager = availableManagers.find(
    (manager) => String(manager.id) === managerFilter,
  );

  const exportManagerProjects = async () => {
    if (!selectedManager) return;

    setIsExporting(true);
    try {
      const params = { managerId: managerFilter };
      if (activationFilter !== "all") params.activation = activationFilter;
      if (priorityFilter !== "all") params.clientPriority = priorityFilter;
      if (debouncedSearch) params.search = debouncedSearch;

      const projects = await fetchAllSocialMediaProjects(params);
      const rows = projects
        .filter((project) =>
          (project.assignments || []).some(
            (assignment) => String(assignment.manager?.id) === managerFilter,
          ),
        )
        .map((project) => [
          selectedManager.name || "",
          selectedManager.employeeId || "",
          project.projectName || "",
          project.clientName || "",
          project.department?.name || "Social Media",
          project.status || "",
          project.status === "PAUSED" ? "Deactivated" : "Activated",
          project.clientPriority || "",
          project.startDate ? new Date(project.startDate).toISOString().slice(0, 10) : "",
          project.endDate ? new Date(project.endDate).toISOString().slice(0, 10) : "",
        ]);

      if (rows.length === 0) {
        toast.info("No Social Media projects found for this manager and filter.");
        return;
      }

      const escapeCsvCell = (value) => {
        const text = String(value ?? "");
        const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
        return `"${safeText.replace(/"/g, '""')}"`;
      };
      const headers = [
        "Manager",
        "Employee ID",
        "Project",
        "Client",
        "Department",
        "Status",
        "Activation",
        "Priority",
        "Start Date",
        "End Date",
      ];
      const csv = [
        headers.map(escapeCsvCell).join(","),
        ...rows.map((row) => row.map(escapeCsvCell).join(",")),
      ].join("\r\n");
      const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const managerFileName = String(selectedManager.name || "manager")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      link.href = url;
      link.download = `social-media-projects-${managerFileName}-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${rows.length} project${rows.length === 1 ? "" : "s"} for ${selectedManager.name}.`);
    } catch (error) {
      console.error("Failed to export manager's Social Media projects:", error);
      toast.error(error?.response?.data?.message || "Unable to export manager projects.");
    } finally {
      setIsExporting(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const handleProjectCreated = (project) => {
    setAllProjects((previous) => [project, ...previous]);
  };

  const handleOpenReasonModal = (e, project) => {
    e.stopPropagation(); // Prevent card click
    setSelectedProjectForReason(project);
    setIsReasonModalOpen(true);
  };

  const handleProjectUpdate = (updatedProject) => {
    setAllProjects((prevProjects) =>
      prevProjects.map((p) => (p.id === updatedProject.id ? updatedProject : p))
    );
  };

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-900 font-sans relative overflow-hidden pb-12">
      {/* Background glows */}
      <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 relative z-10">
        {/* HEADER */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5"
        >
          <div>
            <span className="text-xs font-bold tracking-widest uppercase text-cyan-600 mb-1 flex items-center gap-1.5">
              <Zap size={13} />
              Social Media Department
            </span>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
              Social Media
            </h1>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              All projects assigned to the Social Media Department
            </p>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-4 sm:ml-auto">
            {role !== "MANAGER" && <CreateTaskButton title="Add Project" onClick={() => setOpenModal(true)} />}

            {/* Stats pill */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-3 bg-white border border-cyan-100 rounded-2xl px-5 py-3 shadow-sm"
            >
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-indigo-500 rounded-xl flex items-center justify-center shadow-md shadow-cyan-500/30">
              <Zap size={20} className="text-white" />
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900 leading-none">
                {totalProjects}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">
                Total Projects
              </p>
            </div>
            </motion.div>
          </div>
        </motion.div>

        {/* SEARCH */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/90 backdrop-blur-xl border border-slate-100 rounded-3xl p-4 md:p-5 shadow-sm"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="group relative w-full sm:w-80">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-cyan-500"
              />
              <input
                type="text"
                aria-label="Search social media projects"
                placeholder="Search social media projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-500/10"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Project status
              </span>
              <div
                className="inline-flex h-10 w-fit items-center gap-1 rounded-xl border border-slate-200 bg-white p-1"
                role="group"
                aria-label="Filter projects by activation status"
              >
                {[
                  ["all", "All"],
                  ["active", "Activated"],
                  ["deactivated", "Deactivated"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={activationFilter === value}
                    onClick={() => {
                      setActivationFilter(value);
                      setCurrentPage(1);
                    }}
                    className={`h-full rounded-lg px-3 text-xs font-bold transition-colors ${
                      activationFilter === value
                        ? "bg-cyan-500 text-white shadow-sm"
                        : "text-slate-600 hover:bg-cyan-50 hover:text-cyan-600"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex flex-col gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
              Priority
              <select
                aria-label="Filter projects by priority"
                value={priorityFilter}
                onChange={(event) => {
                  setPriorityFilter(event.target.value);
                  setCurrentPage(1);
                }}
                className="h-10 min-w-36 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold normal-case tracking-normal text-slate-700 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-500/10"
              >
                <option value="all">All priorities</option>
                <option value="unset">Not set</option>
                {Object.entries(PRIORITY_CONFIG).map(([value, config]) => (
                  <option key={value} value={value}>{config.label}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
              Manager
              <select
                aria-label="Filter projects by manager"
                value={managerFilter}
                onChange={(event) => {
                  setManagerFilter(event.target.value);
                  setCurrentPage(1);
                }}
                disabled={isLoadingManagers}
                className="h-10 min-w-44 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold normal-case tracking-normal text-slate-700 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-500/10 disabled:cursor-wait disabled:opacity-60"
              >
                <option value="all">{isLoadingManagers ? "Loading managers..." : "All managers"}</option>
                {availableManagers.map((manager) => (
                  <option key={manager.id} value={manager.id}>
                    {manager.name || "Manager"}{manager.employeeId ? ` (${manager.employeeId})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={exportManagerProjects}
              disabled={!selectedManager || isExporting}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-4 text-xs font-bold text-cyan-700 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isExporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              {isExporting ? "Exporting..." : "Download manager CSV"}
            </button>
          </div>
        </motion.div>

        {/* PROJECTS GRID */}
        {isLoading ? (
          <ProfessionalLoader text="Loading. Please wait..." />
        ) : allProjects.length === 0 ? (
          <div className="py-32 flex flex-col items-center justify-center bg-white/50 backdrop-blur-sm rounded-[2rem] border border-dashed border-slate-200 shadow-sm text-center">
            <div className="w-20 h-20 bg-cyan-50 text-cyan-300 rounded-full flex items-center justify-center mb-6">
              <ClipboardList size={40} />
            </div>
            <h3 className="text-xl font-bold text-slate-700 mb-2">
              No Social Media Projects Found
            </h3>
            <p className="text-sm font-medium text-slate-500 max-w-sm">
              {searchQuery || activationFilter !== "all" || priorityFilter !== "all" || managerFilter !== "all"
                ? "No projects match your search. Try a different keyword."
                : "There are no projects assigned to the Social Media Department yet."}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
            >
              <AnimatePresence>
                {allProjects.map((project) => (
                <motion.div
                  layout
                  variants={itemVariants}
                  initial="hidden"
                  animate="show"
                  exit={{ opacity: 0, scale: 0.9 }}
                  key={project.id}
                  onClick={() => {
                    if (project.status !== "PAUSED") navigate(`/project/${project.id}`);
                  }}
                  className={`${project.status === "PAUSED" ? "bg-slate-100/90 border-slate-300 grayscale opacity-75 cursor-not-allowed" : "bg-white/90 border-cyan-100/60 cursor-pointer"} backdrop-blur-xl rounded-[2rem] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group flex flex-col h-full`}
                >
                  {/* Status + Arrow */}
                  <div className="flex justify-between items-start mb-4">
                    <span
                      className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                        project.status === "PAUSED" ? "bg-amber-100 text-amber-800 border-amber-200" : (statusStyles[project.status] || statusStyles.DRAFT)
                      }`}
                    >
                      {project.status || "ONGOING"}
                    </span>
                    <div className="flex items-center gap-2">
                      {["ADMIN", "HR", "EA"].includes(role) && (
                        <button type="button" onClick={(e) => toggleProjectStatus(e, project)} disabled={togglingStatusId === (project.id || project._id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-amber-600 transition-colors" title={project.status === "PAUSED" ? "Activate Project" : "Deactivate Project"}>
                          {togglingStatusId === (project.id || project._id) ? <Loader2 size={16} className="animate-spin" /> : project.status === "PAUSED" ? <PlayCircle size={16} /> : <PauseCircle size={16} />}
                        </button>
                      )}
                      <div className="w-8 h-8 rounded-full bg-cyan-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <ChevronRight size={16} className="text-cyan-500" />
                      </div>
                    </div>
                  </div>

                  {/* Dept badge */}
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-600 bg-cyan-50 border border-cyan-100 px-2.5 py-1 rounded-lg mb-3 self-start">
                    <Zap size={10} />
                    {project.department?.name || "Social Media"}
                  </span>

                  {/* Title */}
                  <h3 className="text-xl font-black text-slate-900 mb-2 group-hover:text-cyan-600 transition-colors line-clamp-2">
                    {project.projectName}
                  </h3>
                  <p className="text-sm font-medium text-slate-500 mb-6 line-clamp-3 flex-1">
                    {project.description ||
                      "No detailed description provided for this project."}
                  </p>

                  {/* Footer */}
                  <div className="space-y-4 mt-auto border-t border-slate-100 pt-5 flex flex-col">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <CalendarDays size={14} className="text-slate-400" />
                        <span>{formatDate(project.startDate)}</span>
                      </div>
                      <span className="text-slate-300">→</span>
                      <div className="flex items-center gap-1.5">
                        <CalendarDays size={14} className="text-slate-400" />
                        <span>{formatDate(project.endDate)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-2">
                      {project.createdBy ? (
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-cyan-50 border border-cyan-100 flex items-center justify-center shrink-0">
                            <User2 size={16} className="text-cyan-500" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-800 truncate">
                              {project.createdBy.name}
                            </p>
                            <p className="text-[10px] font-bold tracking-wider uppercase text-slate-400 truncate mt-0.5">
                              {project.createdBy.employeeId}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div />
                      )}
                      
                      <button
                        onClick={(e) => handleOpenReasonModal(e, project)}
                        className="px-3 py-1.5 bg-cyan-50 hover:bg-cyan-100 text-cyan-600 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors border border-cyan-200 shadow-sm"
                      >
                        <PlusCircle size={14} />
                        Add Reason
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            </motion.div>

            {/* PAGINATION CONTROLS */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <span className="text-sm font-medium text-slate-500">
                  Showing page <span className="font-bold text-slate-700">{currentPage}</span> of <span className="font-bold text-slate-700">{totalPages}</span> ({totalProjects} total projects)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-4 py-2 rounded-xl text-sm font-bold bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-4 py-2 rounded-xl text-sm font-bold bg-cyan-50 text-cyan-700 hover:bg-cyan-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ReasonModal
        isOpen={isReasonModalOpen}
        onClose={() => setIsReasonModalOpen(false)}
        project={selectedProjectForReason}
        onProjectUpdate={handleProjectUpdate}
      />
      {role !== "MANAGER" && <CreateTaskModal
          open={openModal}
          onClose={() => setOpenModal(false)}
          onTaskCreated={handleProjectCreated}
          defaultDepartmentName="social media"
        />}
    </div>
  );
};

export default SocialMediaProjectsPage;
