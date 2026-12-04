import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Megaphone,
  Loader2,
  CalendarDays,
  User2,
  ChevronRight,
  Search,
  Edit,
  ClipboardList,
  PlayCircle,
  PauseCircle,
} from "lucide-react";
import ProfessionalLoader from "../components/ProfessionalLoader";
import { toast } from "react-toastify";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { PRIORITY_CONFIG } from "../utils/clientTier";
import CreateTaskButton from "../components/taskCreation/CreateTaskButton";
import MetaAdsProjectModal from "../components/projects/MetaAdsProjectModal";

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

// Keywords that identify the Marketing Department
const MARKETING_KEYWORDS = [
  "marketing",
  "marketing department",
  "performance marketing",
];

const getCurrentMonthValue = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const formatMonthValue = (value) => {
  const [year, month] = value.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
};

const isMarketingProject = (project) => {
  const deptName = project?.department?.name?.toLowerCase()?.trim() ?? "";
  return MARKETING_KEYWORDS.some((kw) => deptName.includes(kw));
};

const getMetaAdsDetails = (project) =>
  project?.metaAds ||
  project?.metaAdsDetails ||
  project?.marketingDetails ||
  project?.projectDetails ||
  project?.metadata ||
  {};

const normalizeMetaAdsProject = (project) => {
  const details = getMetaAdsDetails(project);
  const assignments = project?.assignments || details?.assignments || [];
  return {
    ...project,
    clientName: project?.clientName || details?.clientName || project?.client?.name || "",
    monthlyBudget: project?.monthlyBudget ?? details?.monthlyBudget,
    objective: project?.objective || details?.objective || "",
    area: project?.area || details?.area || details?.areaName || "",
    fundsAddedBy: project?.fundsAddedBy || details?.fundsAddedBy || "",
    assignments,
  };
};

const MarketingProjectsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [allProjects, setAllProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [runningFilter, setRunningFilter] = useState("all");
  const [activationFilter, setActivationFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(() => {
    const page = Number(searchParams.get("page"));
    return Number.isSafeInteger(page) && page > 0 ? page : 1;
  });
  const [totalPages, setTotalPages] = useState(1);
  const [totalProjects, setTotalProjects] = useState(0);
  const [openModal, setOpenModal] = useState(false);
  const [projectToEdit, setProjectToEdit] = useState(null);
  const [updatingProjectId, setUpdatingProjectId] = useState(null);
  const [togglingStatusId, setTogglingStatusId] = useState(null);
  const [selectedBudgetMonth, setSelectedBudgetMonth] = useState(getCurrentMonthValue);
  const [budgetProject, setBudgetProject] = useState(null);
  const [budgetMonth, setBudgetMonth] = useState(getCurrentMonthValue);
  const [budgetAmount, setBudgetAmount] = useState("");
  const [savingBudget, setSavingBudget] = useState(false);

  const navigate = useNavigate();
  const { role } = useAuth();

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
        department: "Marketing", // Or Performance Marketing, etc. depending on backend support
      });
      if (role === "MANAGER") {
        params.append("summary", "true");
      }
      if (debouncedSearch) {
        params.append("search", debouncedSearch);
      }
      if (priorityFilter !== "all") {
        params.append("clientPriority", priorityFilter);
      }
      if (activationFilter !== "all") {
        params.append("activation", activationFilter);
      } else if (runningFilter !== "all") {
        params.append("activation", "active");
      }
      if (runningFilter === "running") {
        params.append("isRunning", "true");
      } else if (runningFilter === "not-running") {
        params.append("isRunning", "false");
      }

      const response = await API.get(`/api/projects?${params.toString()}`);
      const responseData = response?.data;
      
      const projects = responseData?.data?.data || responseData?.data || [];
      const pagination = responseData?.pagination || responseData?.data?.pagination || {};

      // Filter natively just in case the backend doesn't fully restrict to marketing, then normalize
      const marketingProjects = projects
        .filter(isMarketingProject)
        .map(normalizeMetaAdsProject)
        .filter((project) => {
          if (runningFilter === "all") return true;
          if (project.status === "PAUSED") return false;
          const isRunning = project.isRunning === true || project.isRunning === "true";
          return runningFilter === "running" ? isRunning : !isRunning;
        });
      
      setAllProjects(marketingProjects);
      setTotalPages(pagination.totalPages || 1);
      setTotalProjects(pagination.total || marketingProjects.length);
    } catch (error) {
      console.error("Failed to load marketing projects:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentPage, debouncedSearch, runningFilter, activationFilter, priorityFilter, role]);

  const formatDate = (date) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const handleProjectCreated = (project) => {
    if (projectToEdit) {
      const editedId = String(projectToEdit.id || projectToEdit._id);
      setAllProjects((previous) =>
        previous.map((p) =>
          String(p.id || p._id) === editedId
            ? normalizeMetaAdsProject({ ...p, ...project })
            : p
        )
      );
      setProjectToEdit(null);
    } else {
      setAllProjects((previous) => [normalizeMetaAdsProject(project), ...previous]);
    }
  };

  const openMonthlyBudgetEditor = (event, project) => {
    event.stopPropagation();
    const [year, month] = selectedBudgetMonth.split("-").map(Number);
    const existingBudget = project.monthlyBudgets?.find(
      (budget) => Number(budget.year) === year && Number(budget.month) === month,
    );
    setBudgetProject(project);
    setBudgetMonth(selectedBudgetMonth);
    setBudgetAmount(existingBudget ? String(existingBudget.amount) : "");
  };

  const saveMonthlyBudget = async (event) => {
    event.preventDefault();
    if (!budgetProject || !budgetMonth || budgetAmount === "") return;

    const amount = Number(budgetAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      toast.error("Enter a valid budget amount.");
      return;
    }

    const [year, month] = budgetMonth.split("-").map(Number);
    const projectId = budgetProject.id || budgetProject._id;
    try {
      setSavingBudget(true);
      const response = await API.patch(`/api/projects/${projectId}/monthly-budget`, {
        year,
        month,
        amount,
      });
      const savedBudget = response?.data?.data;
      if (!savedBudget?.id) {
        throw new Error("The monthly budget was not returned by the server.");
      }

      setAllProjects((previous) => previous.map((project) => {
        if (String(project.id || project._id) !== String(projectId)) return project;
        const monthlyBudgets = (project.monthlyBudgets || []).filter(
          (budget) => Number(budget.year) !== year || Number(budget.month) !== month,
        );
        return { ...project, monthlyBudgets: [...monthlyBudgets, savedBudget] };
      }));
      setSelectedBudgetMonth(budgetMonth);
      setBudgetProject(null);
      toast.success("Monthly budget updated.");
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message || "Failed to update monthly budget.");
    } finally {
      setSavingBudget(false);
    }
  };

  const toggleProjectRunning = async (event, project) => {
    event.stopPropagation();
    const projectId = project.id || project._id;
    const nextIsRunning = !(project.isRunning === true || project.isRunning === "true");
    try {
      setUpdatingProjectId(projectId);
      await API.patch(`/api/projects/${projectId}`, { isRunning: nextIsRunning });
      setAllProjects((previous) => previous.map((item) => (
        String(item.id || item._id) === String(projectId)
          ? { ...item, isRunning: nextIsRunning }
          : item
      )));
    } catch (error) {
      console.error("Failed to update Meta Ads running status:", error);
    } finally {
      setUpdatingProjectId(null);
    }
  };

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

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-900 font-sans relative overflow-hidden pb-12">
      {/* Background glows */}
      <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-pink-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-orange-500/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 relative z-10">
        {/* HEADER */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5"
        >
          <div>
            <span className="text-xs font-bold tracking-widest uppercase text-pink-500 mb-1 flex items-center gap-1.5">
              <Megaphone size={13} />
              Marketing Department
            </span>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
              Meta Ads
            </h1>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              All projects assigned to the Marketing Department
            </p>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-4 sm:ml-auto">
            {role !== "MANAGER" && <CreateTaskButton title="Add Project" onClick={() => setOpenModal(true)} />}

            {/* Stats pill */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-3 bg-white border border-pink-100 rounded-2xl px-5 py-3 shadow-sm"
            >
            <div className="w-10 h-10 bg-gradient-to-br from-pink-500 to-orange-400 rounded-xl flex items-center justify-center shadow-md shadow-pink-500/30">
              <Megaphone size={20} className="text-white" />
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
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex w-full flex-col gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400 sm:w-40">
                Budget month
                <input
                  type="month"
                  value={selectedBudgetMonth}
                  onChange={(event) => {
                    if (event.target.value) setSelectedBudgetMonth(event.target.value);
                  }}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold tracking-normal text-slate-700 outline-none transition focus:border-pink-400 focus:ring-4 focus:ring-pink-500/10"
                />
              </label>
              <div className="group relative w-full sm:max-w-sm">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-pink-500"
                />
                <input
                  type="text"
                  aria-label="Search Meta Ads projects"
                  placeholder="Search Meta Ads projects..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium outline-none transition focus:border-pink-400 focus:ring-4 focus:ring-pink-500/10"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:items-end">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  Ad delivery
                </span>
                <div
                  className="inline-flex h-10 w-fit items-center gap-1 rounded-xl border border-slate-200 bg-white p-1"
                  role="group"
                  aria-label="Filter projects by ad running status"
                >
                  {[
                    ["all", "All Ads"],
                    ["running", "Ads Running"],
                    ["not-running", "Ads Not Running"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={runningFilter === value}
                      onClick={() => {
                        setRunningFilter(value);
                        setCurrentPage(1);
                      }}
                      className={`h-full rounded-lg px-3 text-xs font-bold transition-colors ${
                        runningFilter === value
                          ? "bg-pink-500 text-white shadow-sm"
                          : "text-slate-600 hover:bg-pink-50 hover:text-pink-600"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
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
                          ? "bg-pink-500 text-white shadow-sm"
                          : "text-slate-600 hover:bg-pink-50 hover:text-pink-600"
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
                  className="h-10 min-w-36 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold normal-case tracking-normal text-slate-700 outline-none transition focus:border-pink-400 focus:ring-4 focus:ring-pink-500/10"
                >
                  <option value="all">All priorities</option>
                  <option value="unset">Not set</option>
                  {Object.entries(PRIORITY_CONFIG).map(([value, config]) => (
                    <option key={value} value={value}>{config.label}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </motion.div>

        {/* PROJECTS GRID */}
        {isLoading ? (
          <ProfessionalLoader text="Loading. Please wait..." />
        ) : allProjects.length === 0 ? (
          <div className="py-32 flex flex-col items-center justify-center bg-white/50 backdrop-blur-sm rounded-[2rem] border border-dashed border-slate-200 shadow-sm text-center">
            <div className="w-20 h-20 bg-pink-50 text-pink-300 rounded-full flex items-center justify-center mb-6">
              <ClipboardList size={40} />
            </div>
            <h3 className="text-xl font-bold text-slate-700 mb-2">
              No Meta Ads Found
            </h3>
            <p className="text-sm font-medium text-slate-500 max-w-sm">
              {searchQuery || runningFilter !== "all" || activationFilter !== "all" || priorityFilter !== "all"
                ? "No projects match your search. Try a different keyword."
                : "There are no projects assigned to the Marketing Department yet."}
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
                (() => {
                  const isRunning = project.isRunning === true || project.isRunning === "true";
                  const [budgetYear, budgetMonthNumber] = selectedBudgetMonth.split("-").map(Number);
                  const monthlyBudget = project.monthlyBudgets?.find(
                    (budget) => Number(budget.year) === budgetYear && Number(budget.month) === budgetMonthNumber,
                  );
                  return (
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
                  className={`${project.status === "PAUSED" ? "bg-slate-100/90 border-slate-300 grayscale opacity-75 cursor-not-allowed" : isRunning ? "bg-emerald-50/90 border-emerald-200 cursor-pointer" : "bg-red-50/90 border-red-200 cursor-pointer"} backdrop-blur-xl rounded-[2rem] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group flex flex-col h-full border-2`}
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
                    <div className="flex gap-2 items-center">
                      {["ADMIN", "HR", "EA"].includes(role) && (
                        <button type="button" onClick={(e) => toggleProjectStatus(e, project)} disabled={togglingStatusId === (project.id || project._id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-amber-600 transition-colors" title={project.status === "PAUSED" ? "Activate Project" : "Deactivate Project"}>
                          {togglingStatusId === (project.id || project._id) ? <Loader2 size={16} className="animate-spin" /> : project.status === "PAUSED" ? <PlayCircle size={16} /> : <PauseCircle size={16} />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(event) => {
                          if (role === "MANAGER") {
                            openMonthlyBudgetEditor(event, project);
                          } else {
                            event.stopPropagation();
                            setProjectToEdit(project);
                            setOpenModal(true);
                          }
                        }}
                        title={role === "MANAGER" ? `Edit ${formatMonthValue(selectedBudgetMonth)} budget` : "Edit project"}
                        aria-label={role === "MANAGER" ? `Edit ${formatMonthValue(selectedBudgetMonth)} budget for ${project.projectName}` : `Edit ${project.projectName}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-pink-600 transition-colors"
                      >
                        <Edit size={16} />
                      </button>
                      <div className="w-8 h-8 rounded-full bg-pink-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <ChevronRight size={16} className="text-pink-500" />
                      </div>
                    </div>
                  </div>

                  {/* Dept badge */}
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-pink-600 bg-pink-50 border border-pink-100 px-2.5 py-1 rounded-lg mb-3 self-start">
                    <Megaphone size={10} />
                    {project.department?.name || "Marketing"}
                  </span>

                  {/* Title */}
                  <h3 className="text-xl font-black text-slate-900 mb-2 group-hover:text-pink-600 transition-colors line-clamp-2">
                    {project.projectName}
                  </h3>
                  <div className="mb-6 min-w-0 flex-1 space-y-2 text-xs font-semibold text-slate-600">
                    <p className="min-w-0 break-words"><span className="font-bold text-slate-400">Client:</span> {project.clientName || project.projectName || "-"}</p>
                    <div className="grid min-w-0 grid-cols-2 gap-2">
                      <div className="col-span-2 flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2">
                        <p className="min-w-0 break-words">
                          <span className="font-bold text-slate-400">Monthly budget ({formatMonthValue(selectedBudgetMonth)}):</span>{" "}
                          <span className="font-black text-slate-700">
                            {monthlyBudget
                              ? `₹${Number(monthlyBudget.amount).toLocaleString("en-IN")}`
                              : "Not set"}
                          </span>
                        </p>
                        {role === "MANAGER" && (
                          <button
                            type="button"
                            onClick={(event) => openMonthlyBudgetEditor(event, project)}
                            className="shrink-0 rounded-lg bg-pink-50 px-2.5 py-1.5 text-[10px] font-black text-pink-700 transition hover:bg-pink-100"
                          >
                            {monthlyBudget ? "Update" : "Set budget"}
                          </button>
                        )}
                      </div>
                      <p className="min-w-0 break-words"><span className="font-bold text-slate-400">Area:</span> {project.area || "-"}</p>
                      <p className="min-w-0 break-words"><span className="font-bold text-slate-400">Objective:</span> {project.objective || "-"}</p>
                      <p className="min-w-0 break-words"><span className="font-bold text-slate-400">Funds:</span> {project.fundsAddedBy || "-"}</p>
                    </div>
                    <p className="min-w-0 break-words"><span className="font-bold text-slate-400">Manager:</span> {project.assignments?.map((assignment) => assignment.manager?.name || assignment.manager?.fullName || assignment.manager?.employeeId || assignment.managerId).filter(Boolean).join(", ") || project.assignedTo?.name || project.assignedTo?.fullName || "-"}</p>
                    <div className="flex items-center justify-between gap-2">
                      <p><span className="font-bold text-slate-400">Running:</span> <span className={`font-black ${isRunning ? "text-emerald-600" : "text-red-600"}`}>{isRunning ? "Yes" : "No"}</span></p>
                      {role === "MANAGER" && <button type="button" onClick={(event) => toggleProjectRunning(event, project)} disabled={updatingProjectId === (project.id || project._id)} className={`rounded-lg px-2.5 py-1 text-[10px] font-black transition disabled:opacity-50 ${isRunning ? "bg-red-100 text-red-700 hover:bg-red-200" : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"}`}>{updatingProjectId === (project.id || project._id) ? "Updating" : isRunning ? "Set No" : "Set Yes"}</button>}
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="space-y-4 mt-auto border-t border-slate-100 pt-5">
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

                    {project.createdBy && (
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-pink-50 border border-pink-100 flex items-center justify-center shrink-0">
                          <User2 size={16} className="text-pink-500" />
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
                    )}

                    <button
                      type="button"
                      disabled={project.status === "PAUSED"}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (project.status !== "PAUSED") navigate(`/project/${project.id || project._id}`);
                      }}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white transition-colors ${project.status === "PAUSED" ? "bg-slate-400 cursor-not-allowed" : "bg-slate-900 hover:bg-pink-600"}`}
                    >
                      Open Project
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </motion.div>
                  );
                })()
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
                    className="px-4 py-2 rounded-xl text-sm font-bold bg-pink-50 text-pink-700 hover:bg-pink-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <MetaAdsProjectModal
          open={openModal}
          onClose={() => { setOpenModal(false); setProjectToEdit(null); }}
          onProjectCreated={handleProjectCreated}
          defaultDepartmentName="marketing"
          projectToEdit={projectToEdit}
        />
      {budgetProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => !savingBudget && setBudgetProject(null)}
        >
          <form
            onSubmit={saveMonthlyBudget}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md space-y-5 rounded-3xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="monthly-budget-title"
          >
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-pink-600">Meta Ads Budget</p>
              <h2 id="monthly-budget-title" className="mt-1 text-xl font-black text-slate-900">
                {budgetProject.projectName}
              </h2>
              <p className="mt-1 text-sm text-slate-500">Set the budget for this project and month.</p>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-black uppercase tracking-widest text-slate-500">Month</span>
              <input
                required
                type="month"
                value={budgetMonth}
                onChange={(event) => {
                  if (!event.target.value) return;
                  setBudgetMonth(event.target.value);
                  const [year, month] = event.target.value.split("-").map(Number);
                  const existingBudget = budgetProject.monthlyBudgets?.find(
                    (budget) => Number(budget.year) === year && Number(budget.month) === month,
                  );
                  setBudgetAmount(existingBudget ? String(existingBudget.amount) : "");
                }}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-pink-500 focus:ring-4 focus:ring-pink-500/10"
                disabled={savingBudget}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-black uppercase tracking-widest text-slate-500">Monthly budget (₹)</span>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={budgetAmount}
                onChange={(event) => setBudgetAmount(event.target.value)}
                placeholder="Enter budget amount"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-pink-500 focus:ring-4 focus:ring-pink-500/10"
                disabled={savingBudget}
              />
            </label>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setBudgetProject(null)}
                disabled={savingBudget}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBudget || !budgetMonth || budgetAmount === ""}
                className="rounded-xl bg-pink-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-pink-700 disabled:opacity-50"
              >
                {savingBudget ? "Saving..." : "Save budget"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default MarketingProjectsPage;
