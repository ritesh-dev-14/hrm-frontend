import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  Building2,
  User2,
  RefreshCw,
  Clock,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Edit2,
  Check,
  X,
  Lock,
  Globe,
  MapPin,
  Phone,
  TrendingUp,
  Eye,
  EyeOff,
  Search,
  Image,
  ExternalLink,
  Plus,
  Hash,
} from "lucide-react";
import API from "../../services/api";
import SeoReportModal from "./SeoReportModal";
import ProfessionalLoader from "../ProfessionalLoader";
import { notifyError, notifySuccess } from "../../utils/toast";
import { getLocalDateString, refreshManagerLogoutStatus } from "../../utils/managerLogoutStatus";

const ProjectDetailsView = ({ projectId, onBack, userRole = "", initialSeoReportDate = "" }) => {
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Edit Feature States
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    description: "",
    endDate: "",
    frequency: "",
    renewalDate: "",
    clientName: "",
    location: "",
    phone: "",
    fbEmail: "",
    fbPassword: "",
    instaEmail: "",
    instaPassword: "",
    projectStartDate: "",
    // SEO credentials
    seoEmail: "",
    seoPassword: "",
    seoName: "",
    seoContact: "",
  });

  // SEO Report states
  const [showSeoModal, setShowSeoModal] = useState(
    () => userRole?.toUpperCase() === "MANAGER" && /^\d{4}-\d{2}-\d{2}$/.test(initialSeoReportDate),
  );
  const [editingSeoReport, setEditingSeoReport] = useState(null);
  const [seoReports, setSeoReports] = useState([]);
  const [seoUnableSubmissions, setSeoUnableSubmissions] = useState([]);
  const [seoReportsLoading, setSeoReportsLoading] = useState(false);
  const [showSeoUnableModal, setShowSeoUnableModal] = useState(false);
  const [seoUnableReason, setSeoUnableReason] = useState("");
  const [seoUnableDate, setSeoUnableDate] = useState(getLocalDateString());
  const [seoUnableScreenshot, setSeoUnableScreenshot] = useState(null);
  const [seoUnableSubmitting, setSeoUnableSubmitting] = useState(false);
  const [seoUnableError, setSeoUnableError] = useState("");
  const [showSeoPassword, setShowSeoPassword] = useState(false);

  // SEO Task states
  const [seoTasks, setSeoTasks] = useState([]);
  const [seoTasksLoading, setSeoTasksLoading] = useState(false);
  const [seoTaskSubmitting, setSeoTaskSubmitting] = useState(false);
  const [seoTaskError, setSeoTaskError] = useState("");
  const [seoTaskForm, setSeoTaskForm] = useState({
    taskName: "",
    workingOnTask: "",
    keyword: "",
    screenshot: null,
  });
  const [seoTaskPreview, setSeoTaskPreview] = useState("");
  const seoTaskFileRef = useRef(null);

  // Strict structural role verification
  const isManager = userRole?.toUpperCase() === "MANAGER";
  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  const currentUserId = currentUser?.id;

  useEffect(() => {
    fetchProjectDetails();
  }, [projectId]);

  // Fetch SEO reports after project loads if it's a SEO dept project
  useEffect(() => {
    if (project?.department?.name?.toLowerCase().includes("seo") && projectId) {
      fetchSeoReports(projectId);
      fetchSeoTasks(projectId);
    }
  }, [project?.department?.name, projectId]);

  const fetchProjectDetails = async () => {
    if (!projectId) {
      setError("No Project ID provided.");
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError("");
      const response = await API.get(`/api/projects/${projectId}`);

      if (response?.data?.success && response?.data?.data) {
        const data = response.data.data;
        setProject(data);

        setEditForm({
          description: data.description || "",
          endDate: data.endDate ? data.endDate.split("T")[0] : "",
          frequency: data.frequency || "monthly",
          renewalDate: data.renewalDate ? data.renewalDate.split("T")[0] : "",
          clientName: data.clientName || "",
          location: data.location || "",
          phone: data.phone || "",
          fbEmail: data.fbEmail || "",
          fbPassword: data.fbPassword || "",
          instaEmail: data.instaEmail || "",
          instaPassword: data.instaPassword || "",
          projectStartDate: data.startDate ? data.startDate.split("T")[0] : "",
          // SEO credentials
          seoEmail: data.seoEmail || "",
          seoPassword: data.seoPassword || "",
          seoName: data.seoName || "",
          seoContact: data.seoContact || "",
        });
      } else {
        setError("Could not parse project data from server response.");
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "An error occurred while fetching details.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveChanges = async () => {
    if (!isManager) {
      setError(
        "Unauthorized Action: Only Managers can update project details.",
      );
      return;
    }

    try {
      setSaving(true);
      setError("");

      // Build payload conditionally based on what the manager is actually allowed to update
      const payload = {};


      // SEO credentials
      if (isSeoDept) {
        if (editForm.seoName !== undefined)
          payload.seoName = editForm.seoName || null;
        if (editForm.seoContact !== undefined)
          payload.seoContact = editForm.seoContact || null;
        if (editForm.seoEmail !== undefined)
          payload.seoEmail = editForm.seoEmail || null;
        if (editForm.seoPassword !== undefined)
          payload.seoPassword = editForm.seoPassword || null;
      } else {
        // Social Media / Other credentials & details
        if (editForm.clientName !== undefined)
          payload.clientName = editForm.clientName || null;
        if (editForm.location !== undefined)
          payload.location = editForm.location || null;
        if (editForm.phone !== undefined)
          payload.phone = editForm.phone || null;
        if (editForm.fbEmail !== undefined)
          payload.fbEmail = editForm.fbEmail || null;
        if (editForm.fbPassword !== undefined)
          payload.fbPassword = editForm.fbPassword || null;
        if (editForm.instaEmail !== undefined)
          payload.instaEmail = editForm.instaEmail || null;
        if (editForm.instaPassword !== undefined)
          payload.instaPassword = editForm.instaPassword || null;
        if (editForm.projectStartDate)
          payload.projectStartDate = new Date(
            editForm.projectStartDate,
          ).toISOString();
      }

      console.log("Submitting updated project payload structure:", payload);

      const response = await API.patch(`/api/projects/${projectId}`, payload);

      if (response?.data?.success || response?.status === 200) {
        setIsEditing(false);
        await fetchProjectDetails();
      } else {
        setError("Failed to update project fields.");
      }
    } catch (err) {
      // Print out exact detailed backend authorization/validation complaints
      console.error("Backend Rejected with 403 details:", err?.response?.data);
      setError(
        err?.response?.data?.message ||
          "Server verification failed (403 Forbidden). Ensure you are assigned to this project.",
      );
    } finally {
      setSaving(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const fetchSeoReports = async (pid) => {
    try {
      setSeoReportsLoading(true);
      const [reportsResponse, unableResponse] = await Promise.all([
        API.get(`/api/seo-reports?projectId=${pid}`),
        API.get(`/api/seo-reports/unable-to-submit?projectId=${pid}`),
      ]);
      if (reportsResponse.data?.success) setSeoReports(reportsResponse.data.data || []);
      if (unableResponse.data?.success) setSeoUnableSubmissions(unableResponse.data.data || []);
    } catch (err) {
      console.error("Failed to fetch SEO reports:", err);
    } finally {
      setSeoReportsLoading(false);
    }
  };

  const handleSeoUnableSubmit = async (event) => {
    event.preventDefault();
    const reason = seoUnableReason.trim();
    if (!reason || !seoUnableDate || !seoUnableScreenshot) {
      setSeoUnableError("Report date, reason, and screenshot are required.");
      return;
    }

    const formData = new FormData();
    formData.append("projectId", projectId);
    formData.append("reportDate", seoUnableDate);
    formData.append("reason", reason);
    formData.append("screenshot", seoUnableScreenshot);
    setSeoUnableSubmitting(true);
    setSeoUnableError("");
    try {
      await API.post("/api/seo-reports/unable-to-submit", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setShowSeoUnableModal(false);
      setSeoUnableReason("");
      setSeoUnableScreenshot(null);
      await fetchSeoReports(projectId);
      notifySuccess("SEO unable-to-submit reason recorded.");
    } catch (requestError) {
      setSeoUnableError(
        requestError?.response?.data?.message || "Failed to submit the reason.",
      );
    } finally {
      setSeoUnableSubmitting(false);
    }
  };

  const fetchSeoTasks = async (pid) => {
    try {
      setSeoTasksLoading(true);
      const res = await API.get(`/api/seo-tasks?projectId=${pid}`);
      if (res.data?.success) {
        const tasks = res.data.data || [];
        setSeoTasks(
          [...tasks].sort(
            (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
          ),
        );
      }
    } catch (err) {
      setSeoTaskError(
        err?.response?.data?.message || "Failed to load SEO tasks.",
      );
    } finally {
      setSeoTasksLoading(false);
    }
  };

  const handleSeoTaskInputChange = (e) => {
    const { name, value } = e.target;
    setSeoTaskForm((current) => ({ ...current, [name]: value }));
  };

  const handleSeoTaskScreenshotChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSeoTaskError("Please select an image file for the screenshot.");
      return;
    }
    setSeoTaskForm((current) => ({ ...current, screenshot: file }));
    setSeoTaskPreview(URL.createObjectURL(file));
    setSeoTaskError("");
  };

  const resetSeoTaskForm = () => {
    setSeoTaskForm({
      taskName: "",
      workingOnTask: "",
      keyword: "",
      screenshot: null,
    });
    setSeoTaskPreview("");
    if (seoTaskFileRef.current) seoTaskFileRef.current.value = "";
  };

  const handleSeoTaskSubmit = async (e) => {
    e.preventDefault();
    const { taskName, workingOnTask, keyword, screenshot } = seoTaskForm;
    if (!taskName.trim() || !workingOnTask.trim() || !keyword.trim() || !screenshot) {
      setSeoTaskError("Please complete all SEO task fields and upload a screenshot.");
      return;
    }

    try {
      setSeoTaskSubmitting(true);
      setSeoTaskError("");
      const formData = new FormData();
      formData.append("projectId", projectId);
      formData.append("taskName", taskName.trim());
      formData.append("workingOnTask", workingOnTask.trim());
      formData.append("keyword", keyword.trim());
      formData.append("screenshot", screenshot);

      await API.post("/api/seo-tasks", formData);
      notifySuccess("SEO task created successfully.");
      resetSeoTaskForm();
      await fetchSeoTasks(projectId);
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "Failed to create SEO task. Please try again.";
      setSeoTaskError(message);
      notifyError(message);
    } finally {
      setSeoTaskSubmitting(false);
    }
  };

  if (loading) {
    return <ProfessionalLoader text="Loading. Please wait..." />;
  }

  const isSocialMediaDept = project?.department?.name
    ?.toLowerCase()
    .includes("social media");
  const isSeoDept = project?.department?.name?.toLowerCase().includes("seo");

  return (
    <>
      <div className="w-full max-w-5xl mx-auto px-4 py-8 animate-fadeIn">
        {/* ACTION BAR */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition group"
          >
            <ArrowLeft
              size={16}
              className="group-hover:-translate-x-0.5 transition-transform"
            />
            Back to Projects
          </button>

          {/* CONTROLS RENDER ONLY IF REQUEST IS VERIFIED MANAGER ROLE */}
          {isManager && (
            <div>
              {!isEditing ? (
                <button
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition shadow-sm"
                >
                  <Edit2 size={15} /> Edit Project
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsEditing(false)}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-700 transition"
                  >
                    <X size={16} /> Cancel
                  </button>
                  <button
                    onClick={handleSaveChanges}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Check size={16} />
                    )}
                    Save Changes
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {error && (
          <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-100 text-sm text-red-600 flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </div>
        )}

        {/* CORE INFO CARD */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          {/* TOP OVERVIEW */}
          <div className="p-8 border-b border-slate-100 bg-slate-50/50">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-900 text-white shadow-sm">
                  <Building2 size={12} />
                  {project.department?.name || "General Department"}
                </span>
                <h1 className="text-2xl md:text-3xl font-bold text-slate-900 mt-3 tracking-tight">
                  {project.projectName}
                </h1>
              </div>

              <div className="text-xs text-slate-400 flex flex-col gap-1 md:text-right md:self-end">
                <span className="flex items-center md:justify-end gap-1.5">
                  <Clock size={12} /> Created: {formatDate(project.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {/* DETAILS LAYOUT */}
          <div
            className={`grid grid-cols-1 ${isSeoDept ? "" : "lg:grid-cols-3"} divide-y ${isSeoDept ? "" : "lg:divide-y-0 lg:divide-x"} divide-slate-100`}
          >
            {/* MAIN COLUMN */}
            <div
              className={`${isSeoDept ? "" : "lg:col-span-2"} p-8 space-y-8`}
            >
              {/* DESCRIPTION — hidden for SEO dept */}
              {!isSeoDept && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                    Project Details & Scope
                  </h3>
                  {isEditing ? (
                    <textarea
                      name="description"
                      value={editForm.description}
                      onChange={handleInputChange}
                      rows={4}
                      className="w-full p-4 rounded-xl border border-slate-200 focus:outline-none focus:border-slate-400 text-sm text-slate-700 bg-slate-50/50 resize-none"
                      placeholder="Enter updated project description..."
                    />
                  ) : (
                    <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-wrap">
                      {project.description ||
                        "No project description provided."}
                    </p>
                  )}
                </div>
              )}

              {/* CLIENT INFORMATION VIEW — hidden for SEO dept */}
              {!isSeoDept && (
                <div className="p-6 rounded-2xl bg-slate-50/50 border border-slate-100 space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Globe size={14} /> Client Details
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">
                        Client Name
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          name="clientName"
                          value={editForm.clientName}
                          onChange={handleInputChange}
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-slate-400"
                        />
                      ) : (
                        <p className="text-sm font-semibold text-slate-800">
                          {project.clientName || "-"}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">
                        Location / Zone
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          name="location"
                          value={editForm.location}
                          onChange={handleInputChange}
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-slate-400"
                        />
                      ) : (
                        <p className="text-sm font-semibold text-slate-800 flex items-center gap-1">
                          <MapPin size={13} className="text-slate-400" />{" "}
                          {project.location || "-"}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">
                        Phone Number
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          name="phone"
                          value={editForm.phone}
                          onChange={handleInputChange}
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-slate-400"
                        />
                      ) : (
                        <p className="text-sm font-semibold text-slate-800 flex items-center gap-1">
                          <Phone size={13} className="text-slate-400" />{" "}
                          {project.phone || "-"}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* CONNECTED PLATFORM CREDENTIALS */}
              {isSocialMediaDept && (
                <div className="p-6 rounded-2xl bg-slate-50/70 border border-slate-100 space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Lock size={14} /> Connected Platform Credentials
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">
                        Facebook Email/Username
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          name="fbEmail"
                          value={editForm.fbEmail}
                          onChange={handleInputChange}
                          className="w-full p-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-slate-400"
                        />
                      ) : (
                        <p className="text-sm font-medium text-slate-700 break-all">
                          {project.fbEmail || "Not Provided"}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">
                        Facebook Password
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          name="fbPassword"
                          value={editForm.fbPassword}
                          onChange={handleInputChange}
                          className="w-full p-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-slate-400"
                        />
                      ) : (
                        <p className="text-sm font-medium text-slate-700 font-mono">
                          {project.fbPassword ? "••••••••" : "Not Provided"}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 sm:pt-0">
                      <label className="block text-xs font-medium text-slate-500 mb-1">
                        Instagram Email/Username
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          name="instaEmail"
                          value={editForm.instaEmail}
                          onChange={handleInputChange}
                          className="w-full p-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-slate-400"
                        />
                      ) : (
                        <p className="text-sm font-medium text-slate-700 break-all">
                          {project.instaEmail || "Not Provided"}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 sm:pt-0">
                      <label className="block text-xs font-medium text-slate-500 mb-1">
                        Instagram Password
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          name="instaPassword"
                          value={editForm.instaPassword}
                          onChange={handleInputChange}
                          className="w-full p-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-slate-400"
                        />
                      ) : (
                        <p className="text-sm font-medium text-slate-700 font-mono">
                          {project.instaPassword ? "••••••••" : "Not Provided"}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SEO CREDENTIALS */}
              {isSeoDept && (
                <div className="p-6 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                    <Lock size={14} /> SEO Account Credentials
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">
                        Contact Name
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          name="seoName"
                          value={editForm.seoName}
                          onChange={handleInputChange}
                          placeholder="Enter contact name"
                          className="w-full p-2.5 text-sm rounded-xl border border-emerald-200 bg-white focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                        />
                      ) : (
                        <p className="text-sm font-medium text-slate-800">
                          {project.seoName || (
                            <span className="text-slate-400 italic text-xs">
                              Not filled yet
                            </span>
                          )}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">
                        Contact Number
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          name="seoContact"
                          value={editForm.seoContact}
                          onChange={handleInputChange}
                          placeholder="Enter contact number"
                          className="w-full p-2.5 text-sm rounded-xl border border-emerald-200 bg-white focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                        />
                      ) : (
                        <p className="text-sm font-medium text-slate-800 flex items-center gap-1">
                          {project.seoContact ? (
                            <>
                              <Phone size={13} className="text-emerald-500" />{" "}
                              {project.seoContact}
                            </>
                          ) : (
                            <span className="text-slate-400 italic text-xs">
                              Not filled yet
                            </span>
                          )}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">
                        SEO Account Email
                      </label>
                      {isEditing ? (
                        <input
                          type="email"
                          name="seoEmail"
                          value={editForm.seoEmail}
                          onChange={handleInputChange}
                          placeholder="Enter SEO account email"
                          className="w-full p-2.5 text-sm rounded-xl border border-emerald-200 bg-white focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                        />
                      ) : (
                        <p className="text-sm font-medium text-slate-800 break-all">
                          {project.seoEmail || (
                            <span className="text-slate-400 italic text-xs">
                              Not filled yet
                            </span>
                          )}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">
                        SEO Account Password
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          name="seoPassword"
                          value={editForm.seoPassword}
                          onChange={handleInputChange}
                          placeholder="Enter password"
                          className="w-full p-2.5 text-sm rounded-xl border border-emerald-200 bg-white focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-slate-800 font-mono">
                            {project.seoPassword ? (
                              showSeoPassword ? (
                                project.seoPassword
                              ) : (
                                "••••••••"
                              )
                            ) : (
                              <span className="text-slate-400 italic text-xs not-italic font-sans">
                                Not filled yet
                              </span>
                            )}
                          </p>
                          {project.seoPassword && (
                            <button
                              type="button"
                              onClick={() =>
                                setShowSeoPassword(!showSeoPassword)
                              }
                              className="text-slate-400 hover:text-slate-700 transition"
                            >
                              {showSeoPassword ? (
                                <EyeOff size={14} />
                              ) : (
                                <Eye size={14} />
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {!isEditing && !project.seoEmail && isManager && (
                    <p className="text-xs text-emerald-700 bg-emerald-100 rounded-xl px-4 py-2.5 font-medium">
                      💡 Click <strong>Edit Project</strong> above to fill in
                      your SEO account credentials.
                    </p>
                  )}
                </div>
              )}

              {/* TEAM MANAGERS OVERVIEW — hidden for SEO dept */}
              {!isSeoDept && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4">
                    Assigned Team Managers ({project.assignments?.length || 0})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {project.assignments?.map((assignment) => (
                      <div
                        key={assignment.id}
                        className="flex items-start gap-3 p-4 rounded-2xl border border-slate-100 bg-white shadow-sm"
                      >
                        <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100 text-slate-600 shrink-0">
                          <User2 size={18} />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 truncate">
                            {assignment.manager?.name || "Unknown Manager"}
                          </h4>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {assignment.manager?.position || "Manager Role"}
                          </p>
                          <span className="inline-block mt-2 px-2 py-0.5 rounded bg-slate-100 text-[10px] font-mono text-slate-600 font-medium">
                            {assignment.manager?.employeeId || "No ID"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SEO REPORTS SECTION */}
              {isSeoDept && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <TrendingUp size={14} /> SEO Keyword Reports
                      {seoReports.length > 0 && (
                        <span className="ml-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                          {seoReports.length}
                        </span>
                      )}
                    </h3>
                    {isManager && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          onClick={() => setShowSeoModal(true)}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition shadow-sm shadow-emerald-200"
                        >
                          <Plus size={13} /> Submit Report
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSeoUnableDate(getLocalDateString());
                            setSeoUnableReason("");
                            setSeoUnableScreenshot(null);
                            setSeoUnableError("");
                            setShowSeoUnableModal(true);
                          }}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-orange-200 bg-orange-50 text-orange-700 text-xs font-semibold transition hover:bg-orange-100"
                        >
                          Unable to submit?
                        </button>
                      </div>
                    )}
                  </div>

                  {seoReportsLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2
                        size={20}
                        className="animate-spin text-emerald-500"
                      />
                    </div>
                  ) : seoReports.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50">
                      <div className="h-12 w-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-300">
                        <Search size={20} />
                      </div>
                      <p className="text-sm font-medium text-slate-500">
                        No reports yet
                      </p>
                      <p className="text-xs text-slate-400">
                        {isManager
                          ? "Submit your first keyword ranking report."
                          : "No SEO reports have been submitted."}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {seoReports.map((report) => (
                        <div
                          key={report.id}
                          className="p-4 rounded-2xl border border-slate-100 bg-white shadow-sm hover:shadow-md transition-shadow"
                        >
                          <div className="flex items-start gap-4">
                            {/* Screenshot thumbnail */}
                            <a
                              href={report.screenshotUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 h-16 w-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 hover:opacity-90 transition group relative"
                            >
                              <img
                                src={report.screenshotUrl}
                                alt="SEO screenshot"
                                className="h-full w-full object-cover"
                                onError={(e) => {
                                  e.target.style.display = "none";
                                }}
                              />
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 flex items-center justify-center transition">
                                <ExternalLink
                                  size={14}
                                  className="text-white opacity-0 group-hover:opacity-100"
                                />
                              </div>
                            </a>

                            <div className="flex-1 min-w-0">
                              {/* Keywords */}
                              <div className="flex flex-wrap gap-1.5 mb-2">
                                {report.keywords.map((kw, i) => (
                                  <span
                                    key={i}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-100 text-xs font-medium text-emerald-700"
                                  >
                                    <Hash size={10} />
                                    {kw}
                                  </span>
                                ))}
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                <span className="flex items-center gap-1 font-semibold text-slate-700">
                                  <TrendingUp
                                    size={12}
                                    className="text-emerald-500"
                                  />
                                  Rank #{report.rankingNo}
                                </span>
                                {report.clientContactNumber && (
                                  <span className="flex items-center gap-1">
                                    <Phone
                                      size={11}
                                      className="text-emerald-500"
                                    />
                                    {report.clientContactNumber}
                                  </span>
                                )}
                                <span className="flex items-center gap-1">
                                  <Calendar size={11} />
                                  {formatDate(report.checkDate)}
                                </span>
                                {report.manager && (
                                  <span className="flex items-center gap-1">
                                    <User2 size={11} />
                                    {report.manager.name}
                                  </span>
                                )}
                              </div>

                              {report.remarks && (
                                <p className="mt-2 text-xs text-slate-500 italic">
                                  📝 {report.remarks}
                                </p>
                              )}
                              {report.sheetUrl && (
                                <a href={report.sheetUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800">
                                  <ExternalLink size={13} /> Open Excel Sheet
                                </a>
                              )}
                              {isManager && report.managerId === currentUserId && (
                                <button
                                  type="button"
                                  onClick={() => setEditingSeoReport(report)}
                                  className="mt-2 ml-4 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-800"
                                >
                                  <Edit2 size={13} /> Edit Report
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {seoUnableSubmissions.map((submission) => (
                    <div
                      key={submission.id}
                      className="flex items-start gap-4 rounded-2xl border border-orange-200 bg-orange-50/60 p-4"
                    >
                      <a
                        href={submission.screenshotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-orange-200 bg-white"
                      >
                        <img
                          src={submission.screenshotUrl}
                          alt="Unable-to-submit evidence"
                          className="h-full w-full object-cover"
                        />
                      </a>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-orange-800">
                          <span>Unable to submit</span>
                          <span>{formatDate(submission.reportDate)}</span>
                          {submission.manager?.name && <span>· {submission.manager.name}</span>}
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{submission.reason}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* SEO TASKS SECTION */}
              {isSeoDept && (
                <div className="space-y-5 pt-6 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Hash size={14} /> SEO Tasks
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold">
                        {seoTasks.length}
                      </span>
                    </h3>
                  </div>

                  {isManager && (
                    <form
                      onSubmit={handleSeoTaskSubmit}
                      className="p-5 rounded-2xl border border-indigo-100 bg-indigo-50/40 space-y-4"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="text-xs font-semibold text-slate-500">
                          Task Name
                          <input
                            name="taskName"
                            value={seoTaskForm.taskName}
                            onChange={handleSeoTaskInputChange}
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                            placeholder="Technical SEO Audit"
                          />
                        </label>
                        <label className="text-xs font-semibold text-slate-500">
                          Keyword
                          <input
                            name="keyword"
                            value={seoTaskForm.keyword}
                            onChange={handleSeoTaskInputChange}
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                            placeholder="digital marketing agency"
                          />
                        </label>
                      </div>
                      <label className="block text-xs font-semibold text-slate-500">
                        Working On Which Task
                        <textarea
                          name="workingOnTask"
                          value={seoTaskForm.workingOnTask}
                          onChange={handleSeoTaskInputChange}
                          rows={3}
                          className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                          placeholder="Fixing broken meta descriptions"
                        />
                      </label>
                      <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                        <label className="flex-1 text-xs font-semibold text-slate-500">
                          Screenshot
                          <input
                            ref={seoTaskFileRef}
                            type="file"
                            accept="image/*"
                            onChange={handleSeoTaskScreenshotChange}
                            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={seoTaskSubmitting}
                          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {seoTaskSubmitting && <Loader2 size={16} className="animate-spin" />}
                          {seoTaskSubmitting ? "Uploading..." : "Create Task"}
                        </button>
                      </div>
                      {seoTaskPreview && (
                        <a href={seoTaskPreview} target="_blank" rel="noreferrer" className="block w-fit">
                          <img src={seoTaskPreview} alt="SEO task screenshot preview" className="h-24 w-36 rounded-xl border border-slate-200 object-cover" />
                        </a>
                      )}
                      {seoTaskError && (
                        <div className="flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                          <AlertCircle size={14} /> {seoTaskError}
                        </div>
                      )}
                    </form>
                  )}

                  {seoTasksLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 size={20} className="animate-spin text-indigo-500" />
                    </div>
                  ) : seoTasks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 py-10">
                      <Hash size={22} className="text-slate-300" />
                      <p className="text-sm font-medium text-slate-500">No SEO tasks yet</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {seoTasks.map((task) => (
                        <div key={task.id} className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                          {task.screenshotUrl ? (
                            <a href={task.screenshotUrl} target="_blank" rel="noreferrer" className="group relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                              <img src={task.screenshotUrl} alt={`${task.taskName} screenshot`} className="h-full w-full object-cover transition group-hover:scale-105" />
                              <ExternalLink size={13} className="absolute bottom-1 right-1 text-white drop-shadow" />
                            </a>
                          ) : (
                            <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-300"><Image size={20} /></div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <h4 className="font-semibold text-slate-900">{task.taskName}</h4>
                              <span className="text-xs text-slate-400">{formatDate(task.createdAt)}</span>
                            </div>
                            <p className="mt-1 text-sm text-slate-600">{task.workingOnTask}</p>
                            <p className="mt-2 inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700"><Hash size={11} />{task.keyword}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* META SIDEBAR — hidden for SEO dept */}
            {!isSeoDept && (
              <div className="p-8 bg-slate-50/30 space-y-6">
                {/* TIMELINE */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                    Project Schedule
                  </h3>
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 text-sm text-slate-600">
                      <Calendar size={16} className="text-slate-400 shrink-0" />
                      <div className="w-full">
                        <span className="block text-xs text-slate-400 font-medium">
                          Start Date
                        </span>
                        {isEditing ? (
                          <input
                            type="date"
                            name="projectStartDate"
                            value={editForm.projectStartDate}
                            onChange={handleInputChange}
                            className="mt-1 w-full p-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-slate-400"
                          />
                        ) : (
                          <span className="font-medium text-slate-800">
                            {formatDate(project.startDate)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-sm text-slate-600">
                      <Calendar size={16} className="text-slate-400 shrink-0" />
                      <div className="w-full">
                        <span className="block text-xs text-slate-400 font-medium">
                          End Date
                        </span>
                        {isEditing ? (
                          <input
                            type="date"
                            name="endDate"
                            value={editForm.endDate}
                            onChange={handleInputChange}
                            className="mt-1 w-full p-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-slate-400"
                          />
                        ) : (
                          <span className="font-medium text-slate-800">
                            {formatDate(project.endDate)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* BILLING ARCHITECTURE */}
                <div className="pt-5 border-t border-slate-100">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                    Renewal Architecture
                  </h3>
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 text-sm text-slate-600">
                      <RefreshCw
                        size={16}
                        className="text-slate-400 shrink-0"
                      />
                      <div className="w-full">
                        <span className="block text-xs text-slate-400 font-medium">
                          Next Renewal
                        </span>
                        {isEditing ? (
                          <input
                            type="date"
                            name="renewalDate"
                            value={editForm.renewalDate}
                            onChange={handleInputChange}
                            className="mt-1 w-full p-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-slate-400"
                          />
                        ) : (
                          <span className="font-medium text-slate-800">
                            {formatDate(project.renewalDate)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-sm text-slate-600">
                      <Clock size={16} className="text-slate-400 shrink-0" />
                      <div className="w-full">
                        <span className="block text-xs text-slate-400 font-medium">
                          Billing Frequency
                        </span>
                        {isEditing ? (
                          <select
                            name="frequency"
                            value={editForm.frequency}
                            onChange={handleInputChange}
                            className="mt-1 w-full p-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-slate-400 capitalize"
                          >
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="quarterly">Quarterly</option>
                            <option value="yearly">Yearly</option>
                          </select>
                        ) : (
                          <span className="font-medium text-slate-800 capitalize">
                            {project.frequency || "N/A"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* CREATOR SIGNATURE */}
                {project.createdBy && (
                  <div className="pt-5 border-t border-slate-100">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                      Created By
                    </h3>
                    <div className="text-sm">
                      <p className="font-medium text-slate-800">
                        {project.createdBy.name}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {project.createdBy.role} Officer
                      </p>
                      <span className="inline-block mt-1 text-[11px] font-mono font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        ID: {project.createdBy.employeeId}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showSeoUnableModal && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSeoUnableSubmit}
            className="w-full max-w-lg space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Unable to submit SEO report?</h2>
                <p className="mt-1 text-sm text-slate-500">Submit a reason and screenshot as evidence.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSeoUnableModal(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close unable-to-submit form"
              >
                <X size={20} />
              </button>
            </div>
            {seoUnableError && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{seoUnableError}</p>
            )}
            <label className="block text-sm font-semibold text-slate-700">
              Report date
              <input
                type="date"
                value={seoUnableDate}
                onChange={(event) => setSeoUnableDate(event.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </label>
            <label className="block text-sm font-semibold text-slate-700">
              Reason
              <textarea
                value={seoUnableReason}
                onChange={(event) => setSeoUnableReason(event.target.value)}
                required
                rows={4}
                maxLength={2000}
                placeholder="Explain why you could not submit the SEO report."
                className="mt-1 w-full resize-y rounded-xl border border-slate-200 p-3 text-sm"
              />
            </label>
            <label className="block text-sm font-semibold text-slate-700">
              Screenshot evidence
              <input
                type="file"
                accept="image/*"
                required
                onChange={(event) => setSeoUnableScreenshot(event.target.files?.[0] || null)}
                className="mt-1 block w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </label>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSeoUnableModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={seoUnableSubmitting}
                className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {seoUnableSubmitting ? "Submitting..." : "Submit reason"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SEO REPORT MODAL */}
      {showSeoModal && (
        <SeoReportModal
          key="new-seo-report"
          projectId={projectId}
          clientPhone={project?.seoContact || project?.phone || ""}
          initialCheckDate={initialSeoReportDate}
          onClose={() => setShowSeoModal(false)}
          onSuccess={() => {
            fetchSeoReports(projectId);
            if (isManager) refreshManagerLogoutStatus(true);
          }}
        />
      )}
      {editingSeoReport && (
        <SeoReportModal
          key={editingSeoReport.id}
          projectId={projectId}
          clientPhone={project?.seoContact || project?.phone || ""}
          report={editingSeoReport}
          onClose={() => setEditingSeoReport(null)}
          onSuccess={() => fetchSeoReports(projectId)}
        />
      )}
    </>
  );
};

export default ProjectDetailsView;
