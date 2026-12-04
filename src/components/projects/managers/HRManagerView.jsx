import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../../../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import { PRIORITY_CONFIG } from '../../../utils/clientTier';
import {
  UploadCloud,
  Calendar,
  Link as LinkIcon,
  MapPin,
  Phone,
  User,
  Eye,
  EyeOff,
  Globe,
  Save,
  Settings,
  Trash2,
  Edit,
  FileText,
  Loader2
} from 'lucide-react';

const HRManagerView = ({ projectId }) => {
  const navigate = useNavigate();

  // State Management
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  // Password Visibility States
  const [showFbPassword, setShowFbPassword] = useState(false);
  const [showInstaPassword, setShowInstaPassword] = useState(false);
  const [showYoutubePassword, setShowYoutubePassword] = useState(false);
  const [showLinkedinPassword, setShowLinkedinPassword] = useState(false);
  const [showTwitterPassword, setShowTwitterPassword] = useState(false);
  const [showSeoPassword, setShowSeoPassword] = useState(false);

  const logoInputRef = useRef(null);
  const [managersList, setManagersList] = useState([]);

  // Edit Form State
  const [formData, setFormData] = useState({
    projectName: '',
    description: '',
    clientPriority: '',
    endDate: '',
    frequency: 'monthly',
    renewalDate: '',
    assignTo: [],
    clientName: '',
    location: '',
    phone: '',
    projectStartDate: '',
    reference: '',
    taste: '',
    instaUsername: '',
    facebookUsername: '',
    fbEmail: '',
    fbPassword: '',
    instaEmail: '',
    instaPassword: '',
    youtubeEmail: '',
    youtubePassword: '',
    linkedinEmail: '',
    linkedinPassword: '',
    twitterEmail: '',
    twitterPassword: '',
    // SEO fields
    seoName: '',
    seoContact: '',
    seoEmail: '',
    seoPassword: '',
  });

  const fetchProjectDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await API.get(`/api/projects/${projectId}`);
      const resData = response.data ? response.data : response;

      if (resData && resData.success) {
        const projectData = resData.data;
        setProject(projectData);

        setFormData({
          projectName: projectData?.projectName || '',
          description: projectData?.description || '',
          clientPriority: projectData?.clientPriority || '',
          endDate: projectData?.endDate ? projectData.endDate.split('T')[0] : '',
          frequency: projectData?.frequency || 'monthly',
          renewalDate: projectData?.renewalDate ? projectData.renewalDate.split('T')[0] : '',
          assignTo: projectData?.assignments?.map(a => a?.manager?.employeeId).filter(Boolean) || [],
          clientName: projectData?.clientName || '',
          location: projectData?.location || '',
          phone: projectData?.phone || '',
          projectStartDate: projectData?.projectStartDate ? projectData.projectStartDate.split('T')[0] : '',
          reference: projectData?.reference ? projectData.reference.join(', ') : '',
          taste: projectData?.taste ? projectData.taste.join(', ') : '',
          instaUsername: projectData?.instaUsername || '',
          facebookUsername: projectData?.facebookUsername || '',
          fbEmail: projectData?.fbEmail || '',
          fbPassword: projectData?.fbPassword || '',
          instaEmail: projectData?.instaEmail || '',
          instaPassword: projectData?.instaPassword || '',
          youtubeEmail: projectData?.youtubeEmail || '',
          youtubePassword: projectData?.youtubePassword || '',
          linkedinEmail: projectData?.linkedinEmail || '',
          linkedinPassword: projectData?.linkedinPassword || '',
          twitterEmail: projectData?.twitterEmail || '',
          twitterPassword: projectData?.twitterPassword || '',
          // SEO fields
          seoName: projectData?.seoName || '',
          seoContact: projectData?.seoContact || '',
          seoEmail: projectData?.seoEmail || '',
          seoPassword: projectData?.seoPassword || '',
        });
      } else {
        setError(resData?.message || 'Failed to fetch project details.');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const [dailyReports, setDailyReports] = useState([]);
  const [loadingDailyReports, setLoadingDailyReports] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  // SEO Reports
  const [seoReports, setSeoReports] = useState([]);
  const [seoReportsLoading, setSeoReportsLoading] = useState(false);
  const [seoReportsError, setSeoReportsError] = useState("");

  const isWebDev = project?.department?.name && ['web development', 'webdevelopment', 'it'].some(
    (n) => project.department.name.toLowerCase().includes(n)
  );
  const departmentName = project?.department?.name?.trim().toLowerCase() || "";
  const isSeoDept = departmentName.includes("seo");
  const isSocialMediaDept = ["social media", "social media department"].includes(
    departmentName,
  );
  const isClientPriorityDept = isSocialMediaDept || isSeoDept;
  const isMarketingDept = departmentName.includes("marketing");
  const isClientDetailsDept =
    isSocialMediaDept || isMarketingDept || isWebDev || isSeoDept;
  const isFrequencyDept = [
    "seo",
    "seo department",
    "social media",
    "social media department",
  ].includes(departmentName);

  const fetchSeoReports = async (pid) => {
    try {
      setSeoReportsLoading(true);
      setSeoReportsError("");
      const res = await API.get(`/api/seo-reports?projectId=${pid}`);
      if (!res.data?.success) {
        throw new Error(res.data?.message || "Failed to fetch SEO reports.");
      }
      setSeoReports(res.data.data || []);
    } catch (err) {
      console.error("Failed to fetch SEO reports:", err);
      setSeoReports([]);
      setSeoReportsError(
        err.response?.data?.message || err.message || "Failed to fetch SEO reports.",
      );
    } finally {
      setSeoReportsLoading(false);
    }
  };

  const fetchManagers = async () => {
    try {
      const res = await API.get("/api/hr/managers");
      setManagersList(res.data?.data || []);
    } catch (err) {
      console.error("Failed to fetch managers", err);
    }
  };

  const fetchDailyReports = async () => {
    try {
      setLoadingDailyReports(true);
      const res = await API.get(`/api/project-reports/${projectId}`);
      setDailyReports(res?.data?.data || []);
    } catch (err) {
      console.error("Failed to fetch daily reports", err);
    } finally {
      setLoadingDailyReports(false);
    }
  };

  const handleUpdateStatus = async (newStatus) => {
    try {
      setStatusUpdating(true);
      await API.patch(`/api/projects/${projectId}`, { status: newStatus });
      await fetchProjectDetails();
    } catch (err) {
      alert("Failed to update status");
    } finally {
      setStatusUpdating(false);
    }
  };

  useEffect(() => {
    fetchManagers();
    if (projectId) {
      fetchProjectDetails();
      fetchDailyReports();
    } else {
      setError("No project ID passed to this component view.");
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (isSeoDept && projectId) {
      fetchSeoReports(projectId);
    }
  }, [isSeoDept, projectId]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAssigneeChange = (e) => {
    const options = e.target.options;
    const selectedValues = [];
    for (let i = 0; i < options.length; i++) {
      if (options[i].selected) {
        selectedValues.push(options[i].value);
      }
    }
    setFormData(prev => ({ ...prev, assignTo: selectedValues }));
  };

  const handleLogoClick = () => {
    if (logoInputRef.current && !isUploadingLogo) {
      logoInputRef.current.click();
    }
  };

  const handleLogoFileSelected = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      setIsUploadingLogo(true);
      const data = new FormData();
      data.append("logo", file);

      await API.patch(`/api/projects/${projectId}/logo`, data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      fetchProjectDetails();
    } catch (err) {
      alert("Failed to upload logo.");
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        projectName: formData.projectName?.trim() || null,
        description: formData.description?.trim() || null,
        endDate: formData.endDate ? new Date(formData.endDate).toISOString() : null,
      };

      if (isClientPriorityDept) {
        payload.clientPriority = formData.clientPriority || null;
      }

      if (formData.assignTo.length > 0) {
        payload.assignTo = formData.assignTo;
      }

      if (isFrequencyDept) {
        payload.frequency = formData.frequency;
        payload.renewalDate = formData.renewalDate
          ? new Date(formData.renewalDate).toISOString()
          : null;
      }

      if (isClientDetailsDept) {
        payload.clientName = formData.clientName?.trim() || null;
        payload.phone = formData.phone?.trim() || null;
      }

      if (isSocialMediaDept) {
        payload.projectStartDate = formData.projectStartDate
          ? new Date(formData.projectStartDate).toISOString()
          : null;
        payload.location = formData.location?.trim() || null;
        payload.reference = formData.reference
          ? formData.reference.split(",").map((value) => value.trim()).filter(Boolean)
          : [];
        payload.taste = formData.taste
          ? formData.taste.split(",").map((value) => value.trim()).filter(Boolean)
          : [];
        payload.instaUsername = formData.instaUsername?.trim() || null;
        payload.facebookUsername = formData.facebookUsername?.trim() || null;
        payload.fbEmail = formData.fbEmail?.trim() || null;
        payload.fbPassword = formData.fbPassword || null;
        payload.instaEmail = formData.instaEmail?.trim() || null;
        payload.instaPassword = formData.instaPassword || null;
        payload.youtubeEmail = formData.youtubeEmail?.trim() || null;
        payload.youtubePassword = formData.youtubePassword || null;
        payload.linkedinEmail = formData.linkedinEmail?.trim() || null;
        payload.linkedinPassword = formData.linkedinPassword || null;
        payload.twitterEmail = formData.twitterEmail?.trim() || null;
        payload.twitterPassword = formData.twitterPassword || null;
      }

      if (isSeoDept) {
        payload.seoName = formData.seoName?.trim() || null;
        payload.seoContact = formData.seoContact?.trim() || null;
        payload.seoEmail = formData.seoEmail?.trim() || null;
        payload.seoPassword = formData.seoPassword || null;
      }

      const config = { headers: { 'Content-Type': 'application/json' } };

      await API.patch(`/api/projects/${projectId}`, payload, config);
      setIsEditing(false);
      fetchProjectDetails();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Failed to update project.');
    }
  };

  const handleDelete = async () => {
    if (window.confirm('Are you sure you want to delete this project? This action cannot be undone.')) {
      try {
        await API.delete(`/api/projects/${projectId}`);
        navigate('/projects');
      } catch (err) {
        alert(err.response?.data?.message || err.message || 'Failed to delete project.');
      }
    }
  };

  const renderPasswordField = (label, name, value, visible, setVisible, placeholder, Icon) => (
    <div className="flex flex-col space-y-1.5">
      <label className="text-xs font-semibold text-slate-600 flex items-center gap-2">
        {Icon && <Icon size={14} className="text-indigo-500" />}
        {label}
      </label>
      <div className="relative group">
        <input
          type={visible ? "text" : "password"}
          name={name}
          value={value}
          onChange={handleInputChange}
          className="w-full h-11 pl-4 pr-12 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all shadow-sm"
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-500 transition-colors"
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-slate-200 border-t-indigo-600 animate-spin"></div>
          <p className="text-slate-500 font-medium">Loading HR Project View...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 p-8 flex items-center justify-center">
        <div className="bg-red-50 text-red-600 p-6 rounded-2xl max-w-md w-full border border-red-100 flex flex-col items-center text-center">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </div>
          <h3 className="font-bold text-lg mb-2">Error Loading Project</h3>
          <p className="text-sm opacity-90">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-900 font-sans relative overflow-hidden pb-20">
      <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-violet-500/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 relative z-10">

        <motion.header initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="px-3 py-1 bg-indigo-100 text-indigo-700 text-xs font-bold tracking-widest uppercase rounded-full">
                HR Project View
              </span>
              <span className="px-3 py-1 bg-slate-200 text-slate-700 text-xs font-bold uppercase rounded-full">
                ID: {project?.id?.toUpperCase().slice(0, 8)}
              </span>
              <span className="px-3 py-1 bg-teal-100 text-teal-700 text-xs font-bold uppercase rounded-full">
                {project?.department?.name || 'General'}
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-1 flex items-center gap-4">
              {project?.projectName || "Unnamed Project"}
            </h1>
            <p className="text-sm text-slate-500 mt-2 font-medium max-w-xl">
              {project?.description || "No project overview available."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isWebDev && (
              <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm h-11 relative">
                <span className="text-xs font-bold text-slate-500 uppercase">Status:</span>
                <select
                  value={project?.status || "ONGOING"}
                  onChange={(e) => handleUpdateStatus(e.target.value)}
                  disabled={statusUpdating}
                  className={`text-xs font-black uppercase tracking-wider bg-transparent outline-none cursor-pointer ${
                    project?.status === "VERIFIED" ? "text-emerald-600" :
                    project?.status === "SUBMITTED" ? "text-amber-600" : "text-indigo-600"
                  }`}
                >
                  <option value="ONGOING">ONGOING</option>
                  <option value="SUBMITTED">SUBMITTED</option>
                  <option value="VERIFIED">VERIFIED</option>
                </select>
              </div>
            )}
            <button
              onClick={() => setIsEditing(!isEditing)}
              className={`inline-flex items-center gap-2 h-11 px-5 rounded-xl font-bold transition-all ${isEditing ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-lg hover:shadow-indigo-500/25'}`}
            >
              {isEditing ? 'Cancel Edit' : <><Edit size={16} /> Edit Project</>}
            </button>
            {!isEditing && (
              <button
                onClick={handleDelete}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-red-50 text-red-600 font-bold hover:bg-red-100 transition-all"
              >
                <Trash2 size={16} />
                Delete Project
              </button>
            )}
          </div>
        </motion.header>

        <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-6">

          {isEditing ? (
            <motion.div variants={itemVariants} className="bg-white/60 backdrop-blur-xl rounded-[2rem] shadow-sm border border-slate-100/60 overflow-hidden p-6 md:p-8">
              <h2 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2"><Settings size={20} className="text-indigo-500" /> Edit Project Configuration</h2>

              <form onSubmit={handleUpdate} className="space-y-8">

                <div className="flex flex-col lg:flex-row gap-8">
                  {/* Logo upload — hidden for SEO dept */}
                  {!isSeoDept && (
                  <div className="flex-shrink-0 flex flex-col items-center gap-4 w-full lg:w-64">
                    <label className="text-xs font-bold tracking-wider uppercase text-slate-400 self-start lg:self-center">Client Logo</label>
                    <input type="file" accept="image/*" style={{ display: "none" }} ref={logoInputRef} onChange={handleLogoFileSelected} />
                    <div
                      onClick={handleLogoClick}
                      className={`w-full aspect-square rounded-2xl border-2 border-dashed flex flex-col items-center justify-center p-4 cursor-pointer transition-all ${isUploadingLogo ? 'border-slate-300 bg-slate-50' : 'border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 hover:border-indigo-400'
                        }`}
                    >
                      {project?.logo ? (
                        <img src={project.logo} alt="Client Logo" className="w-full h-full object-contain rounded-xl" />
                      ) : (
                        <div className="flex flex-col items-center text-indigo-400 gap-2">
                          <UploadCloud size={32} />
                          <span className="text-sm font-semibold">Upload Image</span>
                        </div>
                      )}
                    </div>
                    <button type="button" onClick={handleLogoClick} disabled={isUploadingLogo} className="text-xs font-semibold px-4 py-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors w-full">
                      {isUploadingLogo ? "Uploading..." : project?.logo ? "Replace Logo" : "Select Logo"}
                    </button>
                  </div>
                  )}

                  <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex flex-col space-y-1.5 md:col-span-2">
                      <label className="text-xs font-semibold text-slate-600">Project Title / Name</label>
                      <input type="text" name="projectName" required value={formData.projectName} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all" placeholder="e.g. Q3 Social Media Campaign" />
                    </div>
                    <div className="flex flex-col space-y-1.5 md:col-span-2">
                      <label className="text-xs font-semibold text-slate-600">Project Description</label>
                      <textarea name="description" value={formData.description} onChange={handleInputChange} className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all" rows="3" placeholder="Provide clear scopes..." />
                    </div>
                    {isClientPriorityDept && (
                      <div className="flex flex-col space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600">Priority</label>
                        <select name="clientPriority" value={formData.clientPriority} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all">
                          <option value="">— Not Set —</option>
                          {Object.entries(PRIORITY_CONFIG).map(([value, config]) => (
                            <option key={value} value={value}>{config.label}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    {isFrequencyDept && (
                      <div className="flex flex-col space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600">Frequency</label>
                        <select name="frequency" value={formData.frequency} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all">
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                          <option value="monthly">Monthly</option>
                          <option value="quarterly">Quarterly</option>
                        </select>
                      </div>
                    )}
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600">Assign Managers <span className="text-slate-400 font-normal">(Ctrl/Cmd for multiple)</span></label>
                      <select multiple value={formData.assignTo} onChange={handleAssigneeChange} className="w-full h-24 p-2 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all">
                        {managersList.map((mgr) => (
                          <option key={mgr.id || mgr.employeeId} value={mgr.employeeId}>
                            {mgr.name} {mgr.department?.name ? `(${mgr.department.name})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 pt-4 border-t border-slate-100">
                  {isClientDetailsDept && (
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600"><User size={14} className="inline text-indigo-500 mr-1" /> Client Name</label>
                      <input type="text" name="clientName" value={formData.clientName} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none" />
                    </div>
                  )}
                  {isSocialMediaDept && (
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600"><MapPin size={14} className="inline text-indigo-500 mr-1" /> Location</label>
                      <input type="text" name="location" value={formData.location} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none" />
                    </div>
                  )}
                  {isClientDetailsDept && (
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600"><Phone size={14} className="inline text-indigo-500 mr-1" /> Phone Number</label>
                      <input type="text" name="phone" value={formData.phone} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none" />
                    </div>
                  )}
                  {isSocialMediaDept && (
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600"><Calendar size={14} className="inline text-indigo-500 mr-1" /> Project Start Date</label>
                      <input type="date" name="projectStartDate" value={formData.projectStartDate} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none" />
                    </div>
                  )}
                  <div className="flex flex-col space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600"><Calendar size={14} className="inline text-indigo-500 mr-1" /> Contract Start Date</label>
                    <input type="date" name="startDate" value={formData.startDate} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none" />
                  </div>
                  <div className="flex flex-col space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600"><Calendar size={14} className="inline text-indigo-500 mr-1" /> Target End Date</label>
                    <input type="date" name="endDate" value={formData.endDate} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none" />
                  </div>
                  {isFrequencyDept && (
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600"><Calendar size={14} className="inline text-indigo-500 mr-1" /> Renewal Date</label>
                      <input type="date" name="renewalDate" value={formData.renewalDate} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none" />
                    </div>
                  )}
                </div>

                {/* Social Media credentials are only editable for Social Media projects. */}
                {isSocialMediaDept && (
                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-xs font-bold tracking-widest uppercase text-slate-400 mb-4">Social Media Credentials &amp; Links</h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600"><LinkIcon size={14} className="inline text-indigo-500 mr-1" /> References</label>
                      <input type="text" name="reference" value={formData.reference} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none" placeholder="Link1, Link2" />
                    </div>
                    <div className="flex flex-col space-y-1.5">
  <label className="text-xs font-semibold text-slate-600">
    <LinkIcon size={14} className="inline text-indigo-500 mr-1" /> Taste
  </label>
  <textarea
    name="taste"
    value={formData.taste}
    onChange={handleInputChange}
    rows={4}
    className="w-full p-4 rounded-xl border border-slate-200 bg-white/50 text-sm font-medium outline-none resize-y custom-scrollbar"
    placeholder="Write your paragraphs, notes, or link pointers here..."
  />
</div>

                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    <div className="p-4 rounded-2xl bg-slate-50/50 border border-slate-100 space-y-4">
                      <div className="flex flex-col space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600">Facebook Username</label>
                        <input type="text" name="facebookUsername" value={formData.facebookUsername} onChange={handleInputChange} className="w-full h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm outline-none mb-2" />
                        <label className="text-xs font-semibold text-slate-600">Facebook Email</label>
                        <input type="text" name="fbEmail" value={formData.fbEmail} onChange={handleInputChange} className="w-full h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm outline-none" />
                      </div>
                      {renderPasswordField("Facebook Password", "fbPassword", formData.fbPassword, showFbPassword, setShowFbPassword, "Password", Globe)}
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50/50 border border-slate-100 space-y-4">
                      <div className="flex flex-col space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600">Instagram Username</label>
                        <input type="text" name="instaUsername" value={formData.instaUsername} onChange={handleInputChange} className="w-full h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm outline-none mb-2" />
                        <label className="text-xs font-semibold text-slate-600">Instagram Email</label>
                        <input type="text" name="instaEmail" value={formData.instaEmail} onChange={handleInputChange} className="w-full h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm outline-none" />
                      </div>
                      {renderPasswordField("Instagram Password", "instaPassword", formData.instaPassword, showInstaPassword, setShowInstaPassword, "Password", Globe)}
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50/50 border border-slate-100 space-y-4">
                      <div className="flex flex-col space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600">YouTube Email</label>
                        <input type="text" name="youtubeEmail" value={formData.youtubeEmail} onChange={handleInputChange} className="w-full h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm outline-none" />
                      </div>
                      {renderPasswordField("YouTube Password", "youtubePassword", formData.youtubePassword, showYoutubePassword, setShowYoutubePassword, "Password", Globe)}
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50/50 border border-slate-100 space-y-4">
                      <div className="flex flex-col space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600">LinkedIn Email</label>
                        <input type="text" name="linkedinEmail" value={formData.linkedinEmail} onChange={handleInputChange} className="w-full h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm outline-none" />
                      </div>
                      {renderPasswordField("LinkedIn Password", "linkedinPassword", formData.linkedinPassword, showLinkedinPassword, setShowLinkedinPassword, "Password", Globe)}
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50/50 border border-slate-100 space-y-4">
                      <div className="flex flex-col space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600">Twitter Email</label>
                        <input type="text" name="twitterEmail" value={formData.twitterEmail} onChange={handleInputChange} className="w-full h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm outline-none" />
                      </div>
                      {renderPasswordField("Twitter Password", "twitterPassword", formData.twitterPassword, showTwitterPassword, setShowTwitterPassword, "Password", Globe)}
                    </div>
                  </div>
                </div>
                )}

                {/* SEO Credentials — only for SEO dept */}
                {isSeoDept && (
                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-xs font-bold tracking-widest uppercase text-emerald-600 mb-4">SEO Account Credentials</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600">Contact Name</label>
                      <input type="text" name="seoName" value={formData.seoName || ''} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-emerald-200 bg-white/50 text-sm font-medium outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" placeholder="e.g. John Doe" />
                    </div>
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600">Contact Number</label>
                      <input type="text" name="seoContact" value={formData.seoContact || ''} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-emerald-200 bg-white/50 text-sm font-medium outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" placeholder="e.g. +91 9876543210" />
                    </div>
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600">SEO Account Email</label>
                      <input type="email" name="seoEmail" value={formData.seoEmail || ''} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-emerald-200 bg-white/50 text-sm font-medium outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" placeholder="seo@example.com" />
                    </div>
                    <div className="flex flex-col space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600">SEO Account Password</label>
                      <input type="text" name="seoPassword" value={formData.seoPassword || ''} onChange={handleInputChange} className="w-full h-11 px-4 rounded-xl border border-emerald-200 bg-white/50 text-sm font-medium outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" placeholder="Enter password" />
                    </div>
                  </div>
                </div>
                )}

                <div className="flex justify-end pt-6 border-t border-slate-100">
                  <button type="submit" className="inline-flex items-center gap-2 h-12 px-8 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold hover:shadow-lg hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all">
                    <Save size={18} /> Save Project Details
                  </button>
                </div>
              </form>
            </motion.div>
          ) : (
            <>
              {/* DISPLAY MODE */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Left Column: Core Info */}
                <div className="lg:col-span-2 space-y-6">

                  {!isSeoDept && (
                  <motion.div variants={itemVariants} className="bg-white/60 backdrop-blur-xl rounded-[2rem] shadow-sm border border-slate-100/60 p-6 md:p-8">
                    <div className="flex items-start gap-6">
                      <div className="flex-shrink-0 w-24 h-24 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden">
                        {project?.logo ? <img src={project.logo} alt="Logo" className="w-full h-full object-contain" /> : <User size={32} className="text-slate-400" />}
                      </div>
                      <div className="flex-1">
                        <h3 className="text-lg font-bold text-slate-800 mb-4">Client Details</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Client Name</p>
                            <p className="font-medium text-slate-900">{project?.clientName || 'N/A'}</p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Location</p>
                            <p className="font-medium text-slate-900 flex items-center gap-1"><MapPin size={14} className="text-indigo-500" /> {project?.location || 'N/A'}</p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Contact Phone</p>
                            <p className="font-medium text-slate-900 flex items-center gap-1"><Phone size={14} className="text-indigo-500" /> {project?.phone || 'N/A'}</p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Frequency</p>
                            <p className="font-medium text-slate-900 capitalize">{project?.frequency || 'N/A'}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                  )}

                  {!isSeoDept && (
                  <motion.div variants={itemVariants} className="bg-white/60 backdrop-blur-xl rounded-[2rem] shadow-sm border border-slate-100/60 p-6 md:p-8">
                    <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2"><Calendar size={20} className="text-indigo-500" /> Key Dates & Milestones</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                      <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 text-center">
                        <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Project Start</p>
                        <p className="font-bold text-slate-900">{project?.projectStartDate ? new Date(project.projectStartDate).toLocaleDateString() : 'N/A'}</p>
                      </div>
                      <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 text-center">
                        <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Contract Start</p>
                        <p className="font-bold text-slate-900">{project?.startDate ? new Date(project.startDate).toLocaleDateString() : 'N/A'}</p>
                      </div>
                      <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 text-center">
                        <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Contract End</p>
                        <p className="font-bold text-slate-900">{project?.endDate ? new Date(project.endDate).toLocaleDateString() : 'N/A'}</p>
                      </div>
                      <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 text-center">
                        <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Renewal</p>
                        <p className="font-bold text-slate-900 text-indigo-600">{project?.renewalDate ? new Date(project.renewalDate).toLocaleDateString() : 'N/A'}</p>
                      </div>
                    </div>
                  </motion.div>
                  )}
                </div>

                {/* Right Column: Stakeholders & Links */}
                <div className="space-y-6">
                  {!isSeoDept && (
                  <motion.div variants={itemVariants} className="bg-white/60 backdrop-blur-xl rounded-[2rem] shadow-sm border border-slate-100/60 p-6">
                    <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2"><LinkIcon size={16} className="text-indigo-500" />References and Taste Links</h3>
                    <div className="space-y-3">
                      {project?.reference && project.reference.length > 0 ? (
                        project.reference.map((ref, i) => (
                          <div key={`ref-${i}`} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors border border-slate-100">
                            <span className="text-sm font-semibold text-slate-700 max-w-[200px] truncate" title={ref}>{ref}</span>
                            <LinkIcon size={14} className="text-slate-400" />
                          </div>
                        ))
                      ) : (
                        <div className="text-sm text-slate-500 italic">No References</div>
                      )}

                      {project?.taste && project.taste.length > 0 ? (
                        project.taste.map((t, i) => (
                          <div key={`taste-${i}`} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors border border-slate-100">
                            <span className="text-sm font-semibold text-slate-700 max-w-[200px] truncate" title={t}>{t}</span>
                            <LinkIcon size={14} className="text-slate-400" />
                          </div>
                        ))
                      ) : (
                        <div className="text-sm text-slate-500 italic mt-2">No Taste Links</div>
                      )}
                    </div>
                  </motion.div>
                  )}

                  <motion.div variants={itemVariants} className="bg-white/60 backdrop-blur-xl rounded-[2rem] shadow-sm border border-slate-100/60 p-6">
                    <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2"><User size={16} className="text-indigo-500" /> Assigned Managers</h3>
                    {project?.assignments?.length > 0 ? (
                      <div className="space-y-3">
                        {project.assignments.map(assignment => (
                          <div key={assignment.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">
                              {assignment.manager?.name?.charAt(0) || 'M'}
                            </div>
                            <div>
                              <p className="text-sm font-bold text-slate-800 leading-tight">{assignment.manager?.name}</p>
                              <p className="text-[10px] text-slate-500 uppercase font-semibold">{assignment.manager?.position || 'Manager'}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500 italic text-center py-4">No managers assigned.</p>
                    )}
                  </motion.div>
                </div>
              </div>

              {/* Bottom Section: Social Credentials — hidden for SEO dept */}
              {!isSeoDept && (
              <motion.div variants={itemVariants} className="bg-white/60 backdrop-blur-xl rounded-[2rem] shadow-sm border border-slate-100/60 p-6 md:p-8">
                <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2"><Settings size={20} className="text-indigo-500" /> Social Media Credentials</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                  {[
                    { name: 'Facebook', email: project?.fbEmail, username: project?.facebookUsername, pass: project?.fbPassword, Icon: Globe, show: showFbPassword, setShow: setShowFbPassword, color: 'text-blue-600', bg: 'bg-blue-50' },
                    { name: 'Instagram', email: project?.instaEmail, username: project?.instaUsername, pass: project?.instaPassword, Icon: Globe, show: showInstaPassword, setShow: setShowInstaPassword, color: 'text-pink-600', bg: 'bg-pink-50' },
                    { name: 'YouTube', email: project?.youtubeEmail, pass: project?.youtubePassword, Icon: Globe, show: showYoutubePassword, setShow: setShowYoutubePassword, color: 'text-red-600', bg: 'bg-red-50' },
                    { name: 'LinkedIn', email: project?.linkedinEmail, pass: project?.linkedinPassword, Icon: Globe, show: showLinkedinPassword, setShow: setShowLinkedinPassword, color: 'text-blue-700', bg: 'bg-blue-50' },
                    { name: 'Twitter / X', email: project?.twitterEmail, pass: project?.twitterPassword, Icon: Globe, show: showTwitterPassword, setShow: setShowTwitterPassword, color: 'text-slate-800', bg: 'bg-slate-100' },
                  ].map((cred, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-white border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex items-center gap-2 mb-4">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${cred.bg} ${cred.color}`}>
                          <cred.Icon size={16} />
                        </div>
                        <span className="font-bold text-sm text-slate-800">{cred.name}</span>
                      </div>
                      <div className="space-y-3">
                        <div>
                          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Username / Email</p>
                          <p className="text-xs font-medium text-slate-800 truncate" title={cred.username}>{cred.username || '—'}</p>
                          <p className="text-xs font-medium text-slate-600 truncate mt-1" title={cred.email}>{cred.email || '—'}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Password</p>
                          <div className="flex items-center justify-between group">
                            <p className="text-xs font-medium text-slate-800 font-mono tracking-wider">
                              {cred.show ? (cred.pass || '—') : '••••••••'}
                            </p>
                            {cred.pass && (
                              <button onClick={() => cred.setShow(!cred.show)} className="text-slate-400 hover:text-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                {cred.show ? <EyeOff size={14} /> : <Eye size={14} />}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
              )}

              {/* SEO Credentials display — only for SEO dept */}
              {isSeoDept && (
              <motion.div variants={itemVariants} className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 rounded-[2rem] shadow-sm p-6 md:p-8">
                <h3 className="text-lg font-bold text-emerald-800 mb-6 flex items-center gap-2">
                  <Settings size={20} className="text-emerald-600" /> SEO Account Credentials
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[
                    { label: 'Contact Name', value: project?.seoName },
                    { label: 'Contact Number', value: project?.seoContact },
                    { label: 'SEO Email', value: project?.seoEmail },
                    { label: 'Password', value: project?.seoPassword, isPassword: true },
                  ].map((field, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-white border border-emerald-100 shadow-sm">
                      <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-1">{field.label}</p>
                      {field.isPassword ? (
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-800 font-mono break-all">
                            {field.value
                              ? (showSeoPassword ? field.value : '••••••••')
                              : <span className="text-slate-400 text-xs font-normal italic font-sans">Not set</span>}
                          </p>
                          {field.value && (
                            <button
                              type="button"
                              onClick={() => setShowSeoPassword((visible) => !visible)}
                              aria-label={showSeoPassword ? "Hide SEO password" : "Show SEO password"}
                              className="shrink-0 text-slate-400 hover:text-emerald-700"
                            >
                              {showSeoPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm font-semibold text-slate-800 break-all">
                          {field.value || <span className="text-slate-400 text-xs font-normal italic">Not set</span>}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </motion.div>
              )}

              {/* SEO Keyword Reports display */}
              {isSeoDept && (
                <motion.div variants={itemVariants} className="bg-white/60 backdrop-blur-xl rounded-[2rem] shadow-sm border border-slate-100/60 p-6 md:p-8 mt-6">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                      <FileText size={20} className="text-emerald-500" /> SEO Keyword Reports
                    </h3>
                    {seoReportsLoading && <Loader2 size={20} className="animate-spin text-slate-400" />}
                  </div>

                  {!seoReportsLoading && seoReportsError ? (
                    <p role="alert" className="text-center py-6 text-sm text-rose-700">
                      {seoReportsError}
                    </p>
                  ) : !seoReportsLoading && seoReports.length === 0 ? (
                    <div className="text-center py-6 text-slate-400">
                      <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm font-medium">No SEO reports submitted yet.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {seoReports.map((report) => (
                        <div key={report.id} className="p-5 rounded-2xl border border-slate-100 bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                          <div>
                            <div className="flex items-center justify-between mb-3">
                              <span className="text-xs font-bold px-2.5 py-1 bg-slate-100 text-slate-600 rounded-md flex items-center gap-1">
                                <Calendar size={12} /> {new Date(report.checkDate).toLocaleDateString()}
                              </span>
                              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                                Rank: #{report.rankingNo}
                              </span>
                            </div>
                            <div className="mb-3 flex flex-wrap gap-1.5">
                              {report.keywords.map((kw, i) => (
                                <span key={i} className="text-[10px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full">
                                  {kw}
                                </span>
                              ))}
                            </div>
                            {report.remarks && (
                              <p className="text-xs text-slate-500 italic mt-2">"{report.remarks}"</p>
                            )}
                            {report.sheetUrl && (
                              <a href={report.sheetUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800">
                                <LinkIcon size={14} /> Open Excel Sheet
                              </a>
                            )}
                          </div>
                          {report.screenshotUrl && (
                            <a href={report.screenshotUrl} target="_blank" rel="noopener noreferrer" className="mt-4 flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700 transition-colors w-fit bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100">
                              <LinkIcon size={14} /> View Screenshot
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
              
              {isWebDev && (
                <motion.div variants={itemVariants} className="bg-white/60 backdrop-blur-xl rounded-[2rem] shadow-sm border border-slate-100/60 p-6 md:p-8 mt-6">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                      <FileText size={20} className="text-indigo-500" /> Employee Daily Reports
                    </h3>
                    {loadingDailyReports && <Loader2 size={20} className="animate-spin text-slate-400" />}
                  </div>

                  {!loadingDailyReports && dailyReports.length === 0 ? (
                    <div className="text-center py-6 text-slate-400">
                      <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm font-medium">No daily reports submitted yet.</p>
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2" style={{ scrollbarWidth: 'thin' }}>
                      {dailyReports.map((report) => (
                        <div key={report.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm">
                          <div className="flex items-center justify-between mb-2">
                            <div className="font-bold text-sm text-slate-800">
                              {report.employee?.name || "Unknown"} <span className="text-xs font-medium text-slate-500 ml-1">({report.employee?.role})</span>
                            </div>
                            <div className="text-xs font-semibold text-slate-500 bg-slate-50 px-2 py-1 rounded-md border border-slate-200">
                              {new Date(report.date).toLocaleDateString("en-US", { weekday: 'short', month: 'short', day: 'numeric' })}
                            </div>
                          </div>
                          <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">
                            {report.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default HRManagerView;
