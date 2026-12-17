import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutGrid,
  CalendarDays,
  FileText,
  LogOut,
  Menu,
  X,
  Users,
  ShieldCheck,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  BellRing,
  Zap,
  Camera,
  Keyboard,
  CreditCard,
  FolderOpen,
  TrendingUp,
  Megaphone,
  BarChart2,
  Code2,
  Database, ClipboardList, ClipboardCheck, AlertTriangle, Mic,
  MessageSquareText,
  ListTodo,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { getUserRoles } from "../utils/userRoles";
import API, { API_URL } from "../services/api";
import MainLogo from "../assets/logo.jpeg";
import { io } from "socket.io-client";
import { toast } from "react-toastify";
import TodayUploadPopup from "./TodayUploadPopup";
import EAOverdueTasksPopup from "./EAOverdueTasksPopup";
import { refreshEmployeeLogoutStatus } from "../utils/employeeLogoutStatus";
import { getLocalDateString, getManagerPendingCategories, refreshManagerLogoutStatus } from "../utils/managerLogoutStatus";

const NAV_CONFIG = [
  { id: "dashboard", label: "Dashboard", icon: LayoutGrid, path: "/dashboard", roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "COORDINATOR", "EA", "QA"] },
  { id: "assigned-actions", label: "Assigned Actions", icon: BellRing, path: "/assigned-actions", roles: ["EMPLOYEE", "MANAGER", "HR", "ADMIN", "EA", "COORDINATOR"] },
  { id: "ea-overdue-tasks", label: "Coordinator Tasks", icon: AlertTriangle, path: "/ea-overdue-tasks", roles: ["ADMIN", "HR", "EA", "COORDINATOR"] },
  { id: "pending-manager", label: "Pending", icon: AlertTriangle, path: "/manager-pending", roles: ["MANAGER"] },
  { id: "client-pending", label: "Pending from Client Side", icon: ListTodo, path: "/manager/client-pending", roles: ["MANAGER", "ADMIN", "HR", "EA", "COORDINATOR"] },
  { id: "pending-employee", label: "Pending", icon: AlertTriangle, path: "/employee-pending", roles: ["EMPLOYEE", "HR"] },
  { id: "reports-hr", label: "Employee Reports", icon: FileText, path: "/reports/hr", roles: ["ADMIN", "HR", "EA", "COORDINATOR"] },
  { id: "reports-emp", label: "Reports", icon: FileText, path: "/reports/employee", roles: ["EMPLOYEE"] },
  {
    id: "project",
    label: "Projects",
    icon: BriefcaseBusiness,
    path: "/projects",
    roles: ["ADMIN", "HR", "MANAGER", "COORDINATOR", "EA"],
    children: [
      { id: "marketing-projects", label: "Meta Ads", icon: Megaphone, path: "/marketing-projects" },
      { id: "social-media-projects", label: "Social Media", icon: Megaphone, path: "/social-media-projects" },
      { id: "seo-projects", label: "SEO", icon: Megaphone, path: "/seo-projects" },
      { id: "web-development-projects", label: "Web Development", icon: Code2, path: "/web-development-projects" },
    ],
  },
  {
    id: "calendar",
    label: "Calendar",
    icon: CalendarDays,
    roles: ["ADMIN", "HR", "MANAGER"],
    children: [
      { id: "seo-calendar", label: "SEO Calendar", icon: CalendarDays, path: "/seo-calendar", roles: ["ADMIN", "HR", "MANAGER"] },
      { id: "meta-ads-calendar", label: "Meta Ads Calendar", icon: CalendarDays, path: "/meta-ads-calendar", roles: ["ADMIN", "HR", "MANAGER"] },
      { id: "weekly-voice-calendar", label: "Weekly Voice Calendar", icon: CalendarDays, path: "/weekly-voice-calendar", roles: ["ADMIN", "HR", "MANAGER"] },
    ],
  },
  { id: "project-onboard", label: "Project Onboard", icon: ClipboardCheck, path: "/project-onboard", roles: ["ADMIN", "HR", "COORDINATOR"] },
  { id: "shoots", label: "Plan Shoot", icon: Camera, path: "/shoot", roles: ["MANAGER", "EMPLOYEE"], departments: ["Social Media Department", "social media department"] },
  { id: "my-shoot-tasks", label: "My Shoot Tasks", icon: Camera, path: "/shoot-tasks", roles: ["MANAGER"] },
  { id: "shoot-management", label: "Shoot Management", icon: Camera, path: "/shoot-management", roles: ["MANAGER", "ADMIN", "HR", "EA", "COORDINATOR"], managerDepartments: ["social media"] },
  { id: "shoot-status", label: "Shoot Status", icon: CalendarDays, path: "/shoot-status", roles: ["ADMIN", "HR", "EA", "COORDINATOR"] },
  { id: "editor", label: "Creative and Editors", icon: Keyboard, path: "/editor", roles: ["MANAGER"], managerDepartments: ["social media"] },
  { id: "editor-workload", label: "Editor Workload", icon: Keyboard, path: "/editor-workload", roles: ["ADMIN", "HR", "MANAGER", "COORDINATOR", "EA"] },
  { id: "weekly-voice-report", label: "Weekly Voice Report", icon: Mic, path: "/manager/weekly-voice-report", roles: ["MANAGER"] },
  { id: "pending-approvals", label: "Pending Approvals", icon: ClipboardList, path: "/pending-approvals", roles: ["ADMIN", "HR", "MANAGER", "COORDINATOR", "EA"] },
  { id: "tasks-emp", label: "Tasks", icon: BriefcaseBusiness, path: "/projects", roles: ["EMPLOYEE"] },
  { id: "daily-reports", label: "Daily Reports", icon: FileText, path: "/employee-daily-reports", roles: ["EMPLOYEE"] },
  { id: "tasks-cor", label: "My Tasks", icon: BriefcaseBusiness, path: "/tasks", roles: ["COORDINATOR", "EA"] },
  { id: "priority-actions", label: "Priority Actions", icon: Zap, path: "/priority-actions", roles: ["COORDINATOR", "EA", "HR"], notificationCount: 4 },
  { id: "coordinator-task-progress", label: "Task Progress", icon: BarChart2, path: "/coordinator/task-progress", roles: ["COORDINATOR", "EA"] },
  { id: "sidebar-appeals", label: "Attendance Appeals", icon: ShieldCheck, path: "/sidebar-appeals", roles: ["ADMIN", "EA", "HR", "COORDINATOR"] },
  { id: "attendance", label: "Attendance", icon: CalendarDays, path: "/attendance", roles: ["EMPLOYEE", "MANAGER", "HR", "COORDINATOR", "EA", "QA"] },
  {
    id: "employee",
    label: "Employee",
    icon: Users,
    roles: ["HR", "ADMIN", "EA", "COORDINATOR", "MANAGER", "EMPLOYEE", "QA"],
    children: [
      { id: "employee-attendance", label: "Employee Attendance", icon: CalendarDays, path: "/hr/employees-attendance", roles: ["HR"] },
      { id: "employee-leaves", label: "Employee Leaves", icon: FileText, path: "/hr/employees-leaves", roles: ["HR"] },
      { id: "team", label: "Team", icon: Users, path: "/hr/team", roles: ["HR", "ADMIN", "EA", "COORDINATOR"] },
      { id: "leave", label: "Leave", icon: FileText, path: "/leave", roles: ["HR", "MANAGER", "EMPLOYEE", "COORDINATOR", "EA", "QA"] },
      { id: "payslips", label: "Payslips", icon: CreditCard, path: "/payslips", roles: ["HR", "MANAGER", "EMPLOYEE", "COORDINATOR", "EA", "QA"] },
    ],
  },
  { id: "uploads", label: "Uploads", icon: FolderOpen, path: "/uploads", roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "EA", "COORDINATOR"] },
  { id: "manager-incentives", label: "Manager Incentives", icon: TrendingUp, path: "/manager-incentives", roles: ["ADMIN", "HR", "COORDINATOR"] },
  {
    id: "reports-group",
    label: "Reports",
    icon: BarChart2,
    roles: ["ADMIN", "HR", "EA", "COORDINATOR", "QA"],
    children: [
      { id: "qa-meta-ads-reports", label: "QA Reports", icon: ShieldCheck, path: "/qa/weekly-reports", roles: ["QA", "ADMIN", "EA", "HR", "COORDINATOR"] },
      { id: "marketing", label: "Marketing Reports", icon: TrendingUp, path: "/marketing", roles: ["ADMIN", "HR", "EA", "COORDINATOR"] },
      { id: "admin-weekly-voice-reports", label: "Voice Reports", icon: Mic, path: "/admin/weekly-voice-reports", roles: ["ADMIN", "HR", "EA", "COORDINATOR"] },
      { id: "daily-reports-admin", label: "Daily Reports", icon: Megaphone, path: "/daily-reports", roles: ["ADMIN", "HR", "EA", "COORDINATOR"] },
      { id: "department-reports", label: "Department Reports", icon: BarChart2, path: "/department-reports", roles: ["HR", "EA"] },
      { id: "data", label: "Data", icon: Database, path: "/data", roles: ["HR", "EA"] },
      { id: "reports-overview", label: "Reports", icon: BarChart2, path: "/reports/overview", roles: ["HR"] },
    ],
  },
  { id: "messages", label: "Messages", icon: MessageSquareText, path: "/messages", roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "COORDINATOR", "EA", "QA"] },
];

const WIDE = 260;
const COLLAPSED = 80;

const getTodayDateKey = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const getDepartmentBadgeKey = (data) => {
  const department = String(
    data?.departmentName || data?.department?.name || data?.department || data?.projectDepartment || "",
  ).toLowerCase();
  if (department.includes("social")) return "socialMedia";
  if (department.includes("seo")) return "seo";
  if (department.includes("web") || department.includes("development") || department === "it") return "webDevelopment";
  if (department.includes("marketing") || department.includes("meta")) return "marketing";
  return null;
};

export default function ProfessionalSidebar({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("sidebar") === "collapsed");
  const [isAttendanceRestricted, setIsAttendanceRestricted] = useState(false);

  const { role, user, logout } = useAuth();
  const userRoles = useMemo(() => getUserRoles(user, role), [user, role]);
  const hasUserRole = useCallback(
    (...allowedRoles) => allowedRoles.flat().some((allowedRole) => userRoles.includes(allowedRole)),
    [userRoles],
  );
  const navigate = useNavigate();
  const location = useLocation();
  const [assignedActionsCount, setAssignedActionsCount] = useState(0);
  const [unreadCounts, setUnreadCounts] = useState({ projects: 0, shoots: 0, creative: 0, editor: 0 });
  const [departmentUnreadCounts, setDepartmentUnreadCounts] = useState({
    marketing: 0,
    socialMedia: 0,
    seo: 0,
    webDevelopment: 0,
  });
  const [departmentName, setDepartmentName] = useState("");
  const [uploadPopupData, setUploadPopupData] = useState(null);
  const knownProjectIds = useRef(null);
  const knownMetaAdsTaskIds = useRef(null);
  const [projectsOpen, setProjectsOpen] = useState(() =>
    ["/marketing-projects", "/social-media-projects", "/seo-projects", "/web-development-projects", "/projects"].some(
      (path) => window.location.pathname.startsWith(path),
    ),
  );
  const [employeeOpen, setEmployeeOpen] = useState(() =>
    ["/hr/employees-attendance", "/hr/employees-leaves", "/hr/team", "/leave", "/payslips"].some(
      (path) => window.location.pathname.startsWith(path),
    ),
  );
  const [calendarOpen, setCalendarOpen] = useState(() =>
    ["/seo-calendar", "/meta-ads-calendar", "/weekly-voice-calendar"].some(
      (path) => window.location.pathname.startsWith(path),
    ),
  );
  const [reportsOpen, setReportsOpen] = useState(() =>
    [
      "/qa/weekly-reports",
      "/marketing",
      "/admin/weekly-voice-reports",
      "/daily-reports",
      "/department-reports",
      "/data",
      "/reports/overview",
    ].some(
      (path) => window.location.pathname.startsWith(path),
    ),
  );

  const [employeeLogoutStatus, setEmployeeLogoutStatus] = useState({ canLogout: false, loading: true, pendingTasks: [] });
  const [marketingReportsCount, setMarketingReportsCount] = useState(0);
  const [managerPendingCount, setManagerPendingCount] = useState(0);
  const [eaOverdueTaskCount, setEaOverdueTaskCount] = useState(0);
  const [eaOverduePopup, setEaOverduePopup] = useState(null);

  const updateManagerPendingCount = (status) => {
    const categories = getManagerPendingCategories(status);
    setManagerPendingCount(Object.values(categories).reduce((total, items) => total + items.length, 0));
  };

  useEffect(() => {
    if (!role || hasUserRole("ADMIN", "EA", "COORDINATOR")) {
      setIsAttendanceRestricted(false);
      return;
    }

    const checkAttendance = () => {
      const attendanceKey = `attendanceData_${user?._id || user?.id}`;
      const savedData = JSON.parse(localStorage.getItem(attendanceKey));
      const today = getTodayDateKey();
      
      if (savedData && savedData.date === today) {
        if (savedData.status === "working" || savedData.status === "break" || savedData.sidebarAccessStatus === "APPROVED") {
          setIsAttendanceRestricted(false);
          return;
        }
      }
      setIsAttendanceRestricted(true);
    };

    checkAttendance();
    const interval = setInterval(checkAttendance, 1000);
    return () => clearInterval(interval);
  }, [role, user, userRoles, hasUserRole]);

  useEffect(() => {
    if (isAttendanceRestricted) {
      const canReviewAttendanceAppeals = hasUserRole("HR") && location.pathname === "/sidebar-appeals";
      setCollapsed(!canReviewAttendanceAppeals);
      if (
        location.pathname !== "/dashboard" &&
        location.pathname !== "/attendance" &&
        !canReviewAttendanceAppeals
      ) {
        navigate("/dashboard");
      }
    }
  }, [isAttendanceRestricted, location.pathname, navigate, hasUserRole]);

  useEffect(() => {
    if (!hasUserRole("EMPLOYEE", "HR")) return undefined;
    let active = true;
    const refresh = async () => {
      const status = await refreshEmployeeLogoutStatus();
      if (active) setEmployeeLogoutStatus({ ...status, loading: false });
    };
    const handleStatus = (event) => setEmployeeLogoutStatus({ ...event.detail, loading: false });
    const handleActive = () => { if (document.visibilityState === "visible") refresh(); };
    refresh();
    window.addEventListener("employee-logout-status", handleStatus);
    window.addEventListener("focus", handleActive);
    document.addEventListener("visibilitychange", handleActive);
    return () => {
      active = false;
      window.removeEventListener("employee-logout-status", handleStatus);
      window.removeEventListener("focus", handleActive);
      document.removeEventListener("visibilitychange", handleActive);
    };
  }, [role, userRoles, hasUserRole]);

  useEffect(() => {
    if (!hasUserRole("ADMIN", "HR", "MANAGER", "EA", "COORDINATOR")) return undefined;

    let active = true;
    let selectedReportDate = getLocalDateString();
    let latestCountRequest = 0;
    const loadMarketingReportCount = async () => {
      const requestId = ++latestCountRequest;
      try {
        if (hasUserRole("MANAGER")) {
          const status = await refreshManagerLogoutStatus();
          if (active && requestId === latestCountRequest) {
            setMarketingReportsCount(status?.pendingMarketingReports?.length || 0);
            updateManagerPendingCount(status);
          }
          return;
        }

        const response = await API.get("/api/marketing-reports/pending-count", {
          params: { date: selectedReportDate },
        });
        if (active && requestId === latestCountRequest) {
          setMarketingReportsCount(Number(response?.data?.data?.count) || 0);
        }
      } catch {
        if (active && requestId === latestCountRequest && !hasUserRole("MANAGER")) {
          setMarketingReportsCount(0);
        }
      }
    };

    loadMarketingReportCount();
    const handleMarketingReportDateChange = (event) => {
      const date = event.detail?.date;
      if (typeof date !== "string") return;
      selectedReportDate = date;
      if (hasUserRole("MANAGER")) return;
      if (!date) {
        latestCountRequest += 1;
        setMarketingReportsCount(0);
        return;
      }
      loadMarketingReportCount();
    };
    const handleManagerStatus = (event) => {
      if (active && hasUserRole("MANAGER")) updateManagerPendingCount(event.detail);
    };
    window.addEventListener("marketing-report-date-filter-change", handleMarketingReportDateChange);
    window.addEventListener("manager-logout-status", handleManagerStatus);
    const interval = setInterval(loadMarketingReportCount, 30000);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("marketing-report-date-filter-change", handleMarketingReportDateChange);
      window.removeEventListener("manager-logout-status", handleManagerStatus);
    };
  }, [role, userRoles, hasUserRole]);

  const handleLogoutClick = async () => {
    await logout();
    navigate("/login");
  };

  const dismissEaOverduePopup = async () => {
    const notificationId = eaOverduePopup?.notification?.id;
    setEaOverduePopup(null);
    if (!notificationId) return;

    try {
      await API.patch(`/api/ea-overdue-tasks/notifications/${notificationId}/read`);
    } catch (error) {
      console.error("Failed to dismiss overdue task notification:", error);
      toast.error("Could not dismiss this overdue task notification.");
    }
  };

  const viewEaOverdueTasks = async () => {
    await dismissEaOverduePopup();
    navigate("/ea-overdue-tasks");
  };

  useEffect(() => {
    if (!user?.id || !hasUserRole("ADMIN", "HR", "EA", "COORDINATOR")) {
      setEaOverdueTaskCount(0);
      return undefined;
    }

    let active = true;
    const fetchOverdueTaskCount = async () => {
      try {
        const response = await API.get("/api/ea-overdue-tasks");
        if (active) setEaOverdueTaskCount(Number(response.data?.data?.count) || 0);
      } catch (error) {
        if (active) console.error("Failed to refresh Coordinator task count:", error);
      }
    };

    fetchOverdueTaskCount();
    const interval = setInterval(fetchOverdueTaskCount, 60000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [user?.id, userRoles, hasUserRole]);

  useEffect(() => {
    if (!user?.id || !hasUserRole("ADMIN", "HR", "EA", "COORDINATOR")) return undefined;

    let active = true;
    API.get("/api/ea-overdue-tasks/notifications/unread")
      .then((response) => {
        if (active && response.data?.data) setEaOverduePopup(response.data.data);
      })
      .catch((error) => console.error("Failed to load overdue Coordinator task notification:", error));

    return () => {
      active = false;
    };
  }, [user?.id, userRoles, hasUserRole]);

  useEffect(() => {
    if (!user?.id) return;
    const socketInstance = io(API_URL);

    socketInstance.on("connect", () => {
      socketInstance.emit("join-user", { userId: user.id });
    });

    const recordDepartmentNotification = (data) => {
      const department = String(
        data?.departmentName || data?.department?.name || data?.department || data?.projectDepartment || "",
      ).toLowerCase();
      const badgeKey = getDepartmentBadgeKey(data);

      if (badgeKey) {
        setDepartmentUnreadCounts((prev) => ({ ...prev, [badgeKey]: prev[badgeKey] + 1 }));
      }
    };

    const handleMetaAdsAssigned = (data = {}) => {
      const task = data.task || data.metaAdsTask || data;
      const assignedToId = String(
        task.assignedToId || task.assignedTo?.id || task.assignedTo?._id || data.assignedToId || "",
      );
      const currentUserId = String(user.id || user._id || "");
      if (assignedToId && currentUserId && assignedToId !== currentUserId) return;

      const taskId = task.id || task._id;
      if (taskId && knownMetaAdsTaskIds.current?.has(String(taskId))) return;
      if (taskId) {
        const assignments = new Map(knownMetaAdsTaskIds.current || []);
        assignments.set(String(taskId), assignedToId);
        knownMetaAdsTaskIds.current = assignments;
      }
      setUnreadCounts((previous) => ({ ...previous, metaAds: (previous.metaAds || 0) + 1 }));
      setUploadPopupData({
        projectName: task.projectName || task.clientName || "Meta Ads Campaign",
        clientName: task.clientName || task.projectName,
        alertTitle: "New Meta Ads Task",
        alertMessage: "A new Meta Ads task has been assigned to you.",
        targetPath: "/marketing-projects",
      });
    };
    const metaAdsEvents = [
      "meta-ads-task-assigned",
      "meta-ads-task-assigned-popup",
      "meta-ads-assigned",
    ];
    metaAdsEvents.forEach((eventName) => socketInstance.on(eventName, handleMetaAdsAssigned));

    const handleEaOverdueTasks = async () => {
      if (!hasUserRole("ADMIN", "HR", "EA", "COORDINATOR")) return;
      try {
        const response = await API.get("/api/ea-overdue-tasks/notifications/unread");
        if (response.data?.data) setEaOverduePopup(response.data.data);
      } catch (error) {
        console.error("Failed to load overdue Coordinator task popup:", error);
      }
    };
    socketInstance.on("ea-overdue-tasks-popup", handleEaOverdueTasks);

    socketInstance.on("task-submitted-popup", (data) => {
      recordDepartmentNotification(data);
      setUnreadCounts((prev) => ({ ...prev, projects: (prev.projects || 0) + 1 }));
      toast.info(`New Task Submission on Project: ${data.projectName} by ${data.employeeName}`);
      setUploadPopupData({
        ...data,
        alertTitle: "Task Submission",
        alertMessage: `${data.employeeName || "An employee"} submitted a task`,
        targetPath: data.projectId ? `/project/${data.projectId}` : "/projects",
      });
    });

    socketInstance.on("task-rejected-popup", (data) => {
      recordDepartmentNotification(data);
      setUnreadCounts((prev) => ({ ...prev, projects: (prev.projects || 0) + 1 }));
      toast.error(
        <div>
          <strong>Task Rejected!</strong><br />
          Project: {data.projectName}<br />
          Task: {data.taskTitle}<br />
          Reason: {data.reason}
        </div>,
        { autoClose: false }
      );
      setUploadPopupData({
        ...data,
        alertTitle: "Task Rejected",
        alertMessage: data.reason || "A task was rejected",
        targetPath: data.projectId ? `/project/${data.projectId}` : "/projects",
      });
    });

    socketInstance.on("task-resubmitted-popup", (data) => {
      recordDepartmentNotification(data);
      setUnreadCounts((prev) => ({ ...prev, projects: (prev.projects || 0) + 1 }));
      toast.info(
        <div>
          <strong>Task Resubmitted!</strong><br />
          Project: {data.projectName}<br />
          Task: {data.taskTitle}<br />
          By: {data.employeeName}
        </div>,
        { autoClose: false }
      );
      setUploadPopupData({
        ...data,
        alertTitle: "Task Resubmitted",
        alertMessage: `${data.employeeName || "An employee"} resubmitted a task`,
        targetPath: data.projectId ? `/project/${data.projectId}` : "/projects",
      });
    });

    const handleTaskApproved = async (data) => {
      recordDepartmentNotification(data);
      setUnreadCounts((prev) => ({ ...prev, projects: (prev.projects || 0) + 1 }));
      setUploadPopupData({
        ...data,
        alertTitle: "Task Approved",
        alertMessage: data.message || "A task was approved",
        targetPath: data.projectId ? `/project/${data.projectId}` : "/projects",
      });

      if (hasUserRole("EMPLOYEE")) {
        await refreshEmployeeLogoutStatus();
      }
    };
    ["task-approved-popup", "task-verified-popup", "task-submission-approved-popup"].forEach((eventName) => {
      socketInstance.on(eventName, handleTaskApproved);
    });

    socketInstance.on("today-upload-popup", (data) => {
      recordDepartmentNotification(data);
      setUploadPopupData(data);
      setUnreadCounts((prev) => ({ ...prev, projects: (prev.projects || 0) + 1 }));
      toast.info(
        <div>
          <strong>ðŸ“Œ Today's Upload Alert</strong><br />
          <span style={{ fontSize: 13 }}>{data.projectName} â€” {data.totalUploads} uploads</span>
        </div>,
        { autoClose: 6000 }
      );
    });

    return () => {
      socketInstance.off("ea-overdue-tasks-popup", handleEaOverdueTasks);
      metaAdsEvents.forEach((eventName) => socketInstance.off(eventName, handleMetaAdsAssigned));
      ["task-approved-popup", "task-verified-popup", "task-submission-approved-popup"].forEach((eventName) => {
        socketInstance.off(eventName, handleTaskApproved);
      });
      socketInstance.emit("leave-user", { userId: user.id });
      socketInstance.disconnect();
    };
  }, [user?.id, userRoles, hasUserRole]);

  useEffect(() => {
    const checkUserDepartment = async () => {
      if (!user) return;
      try {
        const normalizedRole = role?.toUpperCase();
        if (user?.name === "shoot2" || user?.email === "shoot2@gmail.com") return setDepartmentName("video production");
        if (normalizedRole === "HR" || normalizedRole === "ADMIN") return setDepartmentName(normalizedRole);

        const assignedDepartmentId = user?.departmentId || user?.department || user?.deptId || user?.department_id;
        if (!assignedDepartmentId) return setDepartmentName("NONE");

        const res = await API.get("/api/departments");
        const departmentsList = Array.isArray(res.data) ? res.data : (res.data?.data || []);

        const department = departmentsList.find((d) => String(d.id || d._id) === String(typeof assignedDepartmentId === "object" ? (assignedDepartmentId?.id || assignedDepartmentId?._id) : assignedDepartmentId));
        setDepartmentName(department?.name ? department.name.trim().toLowerCase() : "UNKNOWN");
      } catch (err) {
        setDepartmentName("ERROR");
      }
    };
    checkUserDepartment();
  }, [role, user]);

  useEffect(() => {
    if (!hasUserRole("EMPLOYEE", "MANAGER", "HR", "ADMIN", "EA", "COORDINATOR")) return;
    if (!user?.id) return;

    const fetchAssignedActionsCount = async () => {
      try {
        const res = await API.get(`/api/coordinator-assignments/assigned-to/${user.id}`);
        const assignments = res?.data?.data?.data || [];
        setAssignedActionsCount(assignments.filter((item) => item.status === "ASSIGNED").length);
      } catch (error) { console.log(error); }
    };

    fetchAssignedActionsCount();
    const interval = setInterval(fetchAssignedActionsCount, 30000);
    return () => clearInterval(interval);
  }, [role, user?.id, userRoles]);

  useEffect(() => {
    if (!user?.id) return;
    const fetchUnreads = async () => {
      try {
        const [res, projectsRes] = await Promise.all([
          API.get("/api/sidebar-unread"),
          API.get("/api/projects"),
        ]);
        if (res.data?.success) {
          setUnreadCounts((previous) => ({
            ...res.data.data,
            metaAds: previous.metaAds || 0,
          }));
        }

        const projects = projectsRes.data?.data || [];
        const projectIds = new Set(projects.map((project) => project.id));
        if (knownProjectIds.current) {
          const newProjects = projects.filter((project) => !knownProjectIds.current.has(project.id));
          newProjects.forEach((project) => {
            const badgeKey = getDepartmentBadgeKey(project);
            if (badgeKey) {
              setDepartmentUnreadCounts((prev) => ({ ...prev, [badgeKey]: prev[badgeKey] + 1 }));
              setUploadPopupData({
                projectName: project.projectName,
                projectId: project.id,
                departmentName: project.department?.name,
                clientName: project.clientName,
                alertTitle: "New Project",
                alertMessage: `${project.department?.name || "Department"} project added`,
                targetPath: `/project/${project.id}`,
              });
            }
          });
        }
        knownProjectIds.current = projectIds;
      } catch (err) { console.error("Failed to fetch sidebar unread counts:", err); }
    };

    fetchUnreads();
    const interval = setInterval(fetchUnreads, 30000);
    return () => clearInterval(interval);
  }, [user?.id]);

  useEffect(() => {
    localStorage.setItem("sidebar", collapsed ? "collapsed" : "open");
  }, [collapsed]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const allowedNav = useMemo(() => {
    const isManager = hasUserRole("MANAGER");

    // All department names this user belongs to (lowercased)
    const userDepartments = Array.isArray(user?.departments) ? user.departments : [];
    const allDepts = [
      ...userDepartments.map((department) => department?.name || department),
      user?.department?.name || user?.department,
      user?.departmentName,
      departmentName,
    ]
      .map((department) => String(department || "").trim().toLowerCase())
      .filter(Boolean);

    // Build a list of all project child IDs this manager should see
    const managerProjectChildIds = (() => {
      if (!isManager) return null;
      if (allDepts.length === 0 || allDepts.every((d) => !d || d === "none" || d === "unknown")) return null;

      const ids = [];
      allDepts.forEach((dept) => {
        if (dept.includes("social")) ids.push("social-media-projects");
        if (dept.includes("seo")) ids.push("seo-projects");
        if (dept.includes("meta") || dept.includes("marketing")) ids.push("marketing-projects");
        if (dept.includes("web") || dept.includes("development")) ids.push("web-development-projects");
      });
      return ids.length > 0 ? [...new Set(ids)] : null;
    })();

    const isInSocialMedia = allDepts.some((d) => d.includes("social"));

    return NAV_CONFIG.filter((item) => {
      if (!item.roles.some((itemRole) => userRoles.includes(itemRole))) return false;

      // Handle items with a departments restriction (used for Employee role too)
      if (item.departments) {
        if (item.id === "shoots" && hasUserRole("EMPLOYEE")) {
          if (user?.name === "shoot1") return true;
          return allDepts.some((department) =>
            department.includes("social media") ||
            department.includes("video production") ||
            department.includes("shoot"),
          );
        }
        return item.departments.some((allowedDepartment) =>
          allDepts.includes(allowedDepartment.toLowerCase()),
        );
      }

      // Handle items with managerDepartments restriction (only applies to MANAGER role)
      if (item.managerDepartments && isManager) {
        return item.managerDepartments.some((d) => isInSocialMedia ? d.includes("social") : allDepts.some((dept) => dept.includes(d)));
      }

      return true;
    }).map((item) => {
      if (item.id === "assigned-actions" && hasUserRole("ADMIN")) {
        return {
          ...item,
          label: "Task",
        };
      }

      // Filter project children to only show the manager's own departments
      if (isManager && managerProjectChildIds && item.id === "project" && item.children?.length > 0) {
        return {
          ...item,
          children: item.children.filter((child) => managerProjectChildIds.includes(child.id)),
        };
      }
      if (item.children?.some((child) => child.roles)) {
        return {
          ...item,
          children: item.children.filter((child) =>
            !child.roles || child.roles.some((childRole) => userRoles.includes(childRole)),
          ),
        };
      }
      return item;
    });
  }, [role, departmentName, user, userRoles, hasUserRole]);

  const activeId = useMemo(() => {
    const sortedRoutes = allowedNav.filter((item) => item.path).sort((a, b) => b.path.length - a.path.length);
    const matched = sortedRoutes.find((item) => {
      if (item.path === "/dashboard") return location.pathname === "/dashboard";
      return location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
    });
    if (matched) return matched.id;

    const activeChild = allowedNav.flatMap((item) => item.children || []).find(
      (child) => location.pathname === child.path || location.pathname.startsWith(`${child.path}/`),
    );
    if (activeChild) return activeChild.id;

    return null;
  }, [location.pathname, allowedNav]);

  const handleNavClick = (item) => {
    if (["marketing-projects", "social-media-projects", "seo-projects", "web-development-projects"].includes(item.id)) {
      setProjectsOpen(true);
    }
    if (["employee-attendance", "employee-leaves", "team", "leave", "payslips"].includes(item.id)) {
      setEmployeeOpen(true);
    }
    if (["seo-calendar", "meta-ads-calendar", "weekly-voice-calendar"].includes(item.id)) {
      setCalendarOpen(true);
    }
    if ([
      "qa-meta-ads-reports",
      "marketing",
      "admin-weekly-voice-reports",
      "daily-reports-admin",
      "department-reports",
      "data",
      "reports-overview",
    ].includes(item.id)) {
      setReportsOpen(true);
    }
    navigate(item.path);
    setMobileOpen(false);

    const departmentBadgeKey = {
      "marketing-projects": "marketing",
      "social-media-projects": "socialMedia",
      "seo-projects": "seo",
      "web-development-projects": "webDevelopment",
    }[item.id];
    if (departmentBadgeKey) {
      setDepartmentUnreadCounts((prev) => ({ ...prev, [departmentBadgeKey]: 0 }));
    }
    if (item.id === "meta-ads-tasks") {
      setUnreadCounts((prev) => ({ ...prev, metaAds: 0 }));
    }

    let menuIdToReset = null;
    if ((item.id === "project" || item.id === "tasks-emp") && unreadCounts.projects > 0) {
      setUnreadCounts(prev => ({ ...prev, projects: 0 }));
      menuIdToReset = "projects";
    } else if (["shoots", "my-shoot-tasks"].includes(item.id) && unreadCounts.shoots > 0) {
      setUnreadCounts(prev => ({ ...prev, shoots: 0 }));
      menuIdToReset = "shoots";
    } else if (item.id === "editor" && (unreadCounts.creative > 0 || unreadCounts.editor > 0)) {
      setUnreadCounts(prev => ({ ...prev, creative: 0, editor: 0 }));
      API.post("/api/sidebar-unread/reset", { menuId: "creative" }).catch(() => { });
      API.post("/api/sidebar-unread/reset", { menuId: "editor" }).catch(() => { });
    } else if (item.id === "uploads" && unreadCounts.uploads > 0) {
      setUnreadCounts(prev => ({ ...prev, uploads: 0 }));
      menuIdToReset = "projects";
    }

    if (menuIdToReset) {
      API.post("/api/sidebar-unread/reset", { menuId: menuIdToReset }).catch(console.error);
    }
  };

  const renderSidebarContent = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;
    const layoutPrefix = isMobile ? "mobile" : "desktop";

    return (
      <div className="h-full bg-[#090C15] text-slate-300 flex flex-col border-r border-slate-800/60 relative overflow-hidden">
        {/* Subtle glowing background orb */}
        <div className="absolute top-0 left-0 w-full h-[250px] bg-indigo-600/5 rounded-b-[100%] blur-[60px] pointer-events-none" />

        {/* TOP / LOGO AREA */}
        <div className="flex items-center gap-3.5 p-5 border-b border-slate-800/40 relative z-10 mb-2">
          <div className="relative shrink-0">
            <img src={MainLogo} alt="Logo" className="w-10 h-10 rounded-[10px] shadow-sm object-cover border border-white/10" />
            <div className="absolute inset-0 rounded-[10px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)] pointer-events-none" />
          </div>

          {(!isCollapsed) && (
            <div className="flex flex-col overflow-hidden whitespace-nowrap animate-in fade-in duration-300">
              <p className="text-[15px] font-bold tracking-tight text-slate-100">We-Promote</p>
              <p className="text-[10px] uppercase tracking-[0.1em] text-indigo-400 font-semibold mt-0.5">{userRoles.join(" + ")}</p>
            </div>
          )}
        </div>

        {/* NAV LINKS - Hidden native scrollbar but scrollable */}
        <div className="flex-1 overflow-y-auto px-3 space-y-1 relative z-10 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {allowedNav.map((item) => {
            const canReviewAttendanceAppeals =
              item.id === "sidebar-appeals" && hasUserRole("HR");
            if (
              isAttendanceRestricted &&
              item.id !== "dashboard" &&
              item.id !== "attendance" &&
              !canReviewAttendanceAppeals
            ) return null;

            const hasChildren = item.children?.length > 0;
            const submenuOpen = item.id === "employee"
              ? employeeOpen
              : item.id === "calendar"
                ? calendarOpen
                : item.id === "reports-group"
                  ? reportsOpen
                  : projectsOpen;
            const activeChild = hasChildren && item.children.some((child) => activeId === child.id);
            const active = activeId === item.id || activeChild;

            let badgeCount = 0;
            if (item.id === "assigned-actions") badgeCount = assignedActionsCount;
            if (item.id === "project" || item.id === "tasks-emp") {
              badgeCount = (unreadCounts.projects || 0) +
                (departmentUnreadCounts.marketing || 0) +
                (departmentUnreadCounts.socialMedia || 0) +
                (departmentUnreadCounts.seo || 0) +
                (departmentUnreadCounts.webDevelopment || 0) +
                (unreadCounts.metaAds || 0);
            }
            if (["shoots", "my-shoot-tasks"].includes(item.id)) badgeCount = unreadCounts.shoots;
            if (item.id === "editor") badgeCount = unreadCounts.creative + unreadCounts.editor;
            if (item.id === "pending-manager") badgeCount = managerPendingCount;
            if (item.id === "ea-overdue-tasks") badgeCount = eaOverdueTaskCount;
            if (item.id === "pending-employee") badgeCount = employeeLogoutStatus.pendingTasks?.length || 0;
            const isUploadBadge = item.id === "uploads" && unreadCounts.projects > 0;

            return (
              <div key={item.id} className="flex flex-col">
                <button
                  onClick={() => {
                    if (hasChildren && !isCollapsed) {
                      if (item.id === "employee") {
                        setEmployeeOpen((open) => !open);
                      } else if (item.id === "calendar") {
                        setCalendarOpen((open) => !open);
                      } else if (item.id === "reports-group") {
                        setReportsOpen((open) => !open);
                      } else {
                        setProjectsOpen((open) => !open);
                      }
                    } else if (hasChildren && item.id !== "project") {
                      setCollapsed(false);
                    } else {
                      handleNavClick(item);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all duration-200 relative group outline-none ${active ? "text-indigo-50" : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                    }`}
                >
                  {active && (
                    <motion.div
                      layoutId={`${layoutPrefix}-active-bg`}
                      className="absolute inset-0 bg-indigo-500/10 border border-indigo-500/20 rounded-xl"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    />
                  )}

                  <div className="flex items-center gap-3.5 relative z-10">
                    <div className="relative shrink-0 flex items-center justify-center">
                      <item.icon size={18} strokeWidth={active ? 2.5 : 2} className={`transition-colors ${active ? "text-indigo-400" : "text-slate-500 group-hover:text-slate-300"}`} />
                      {isCollapsed && (badgeCount > 0 || isUploadBadge) && (
                        <span className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border-2 border-[#090C15] block ${isUploadBadge ? 'bg-purple-500' : 'bg-red-500'}`} />
                      )}
                    </div>

                    {(!isCollapsed) && (
                      <span className={`text-[13px] whitespace-nowrap transition-all ${active ? "font-semibold text-white" : "font-medium"}`}>
                        {item.label}
                      </span>
                    )}
                  </div>

                  {(!isCollapsed) && (
                    <div className="relative z-10 flex items-center gap-2">
                      {badgeCount > 0 && (
                        <span className="min-w-[20px] h-[20px] px-1.5 rounded-md bg-red-500/90 text-white text-[10px] flex items-center justify-center font-bold shadow-sm">
                          {badgeCount}
                        </span>
                      )}
                      {isUploadBadge && (
                        <span className="min-w-[22px] h-[20px] px-1.5 rounded-md bg-purple-500/90 text-white text-[10px] flex items-center justify-center font-bold shadow-sm">
                          NEW
                        </span>
                      )}
                      {hasChildren && (
                        <ChevronDown size={14} className={`text-slate-400 transition-transform duration-300 ${submenuOpen ? "rotate-180" : ""}`} />
                      )}
                    </div>
                  )}
                </button>

                {/* ANIMATED NESTED MENU */}
                <AnimatePresence>
                  {hasChildren && !isCollapsed && submenuOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div className="ml-[22px] mt-1 mb-1 space-y-0.5 border-l border-slate-700/50 pl-2">
                        {item.children.map((child) => {
                          const childActive = activeId === child.id;
                          const childBadgeKey = {
                            "marketing-projects": "marketing",
                            "social-media-projects": "socialMedia",
                            "seo-projects": "seo",
                            "web-development-projects": "webDevelopment",
                          }[child.id];
                          let childBadgeCount = childBadgeKey ? (departmentUnreadCounts[childBadgeKey] || 0) : 0;
                          if (child.id === "marketing-projects") {
                            childBadgeCount += (unreadCounts.metaAds || 0);
                          }
                          if (child.id === "marketing") childBadgeCount = marketingReportsCount;
                          return (
                            <button
                              key={child.id}
                              onClick={() => handleNavClick(child)}
                              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[12px] transition-colors outline-none ${childActive
                                ? "bg-indigo-500/10 text-indigo-300 font-semibold"
                                : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                                }`}
                            >
                              <child.icon size={14} strokeWidth={childActive ? 2.5 : 2} className={childActive ? "text-indigo-400" : "text-slate-500"} />
                              {child.label}
                              {childBadgeCount > 0 && (
                                <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center font-bold">
                                  {childBadgeCount > 99 ? "99+" : childBadgeCount}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* FOOTER */}
        <div className="p-4 border-t border-slate-800/40 relative z-10 bg-[#090C15]">
          <button
            onClick={handleLogoutClick}
            className="w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors group outline-none"
          >
            <LogOut size={18} strokeWidth={2} className="group-hover:scale-110 transition-transform" />
            {(!isCollapsed) && (
              <span className="text-[13px] font-medium whitespace-nowrap">Logout</span>
            )}
          </button>
        </div>

      </div>
    );
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 font-sans">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:block h-screen sticky top-0 shrink-0 z-40">
        <motion.div
          initial={false}
          animate={{ width: collapsed ? COLLAPSED : WIDE }}
          transition={{ type: "spring", stiffness: 350, damping: 35 }}
          className="h-full relative shadow-[4px_0_24px_rgba(0,0,0,0.02)]"
        >
          {renderSidebarContent(false)}

          {/* TOGGLE BUTTON */}
          {!isAttendanceRestricted && (
            <button
              onClick={() => setCollapsed((p) => !p)}
              className="absolute top-7 -right-3.5 w-7 h-7 bg-white hover:bg-slate-50 text-slate-700 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.15)] flex items-center justify-center border border-slate-200 z-[100] transition-all hover:scale-110 active:scale-95 outline-none"
            >
              {collapsed ? <ChevronRight size={14} strokeWidth={3} /> : <ChevronLeft size={14} strokeWidth={3} />}
            </button>
          )}
        </motion.div>
      </aside>

      {/* MOBILE TOP BAR */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white/80 backdrop-blur-xl border-b border-slate-200 flex items-center justify-between px-5 z-40 shadow-sm">
        <div className="flex items-center gap-3">
          <img src={MainLogo} className="w-8 h-8 rounded-md shadow-sm border border-slate-100 object-cover" alt="Logo" />
          <span className="text-[15px] font-bold tracking-tight text-slate-900">We-Promote</span>
        </div>
        <button
          onClick={() => { if (!isAttendanceRestricted) setMobileOpen(true); }}
          className={`p-2 -mr-2 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors outline-none ${isAttendanceRestricted ? 'opacity-50 cursor-not-allowed' : ''}`}
          disabled={isAttendanceRestricted}
        >
          <Menu size={22} />
        </button>
      </div>

      {/* MOBILE SIDEBAR DRAWER */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 350, damping: 35 }}
              className="absolute left-0 top-0 h-full w-[280px] shadow-2xl"
            >
              {renderSidebarContent(true)}
            </motion.div>
            <motion.button
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-2 bg-white/10 text-white rounded-full hover:bg-white/20 transition-colors backdrop-blur-md outline-none"
            >
              <X size={20} />
            </motion.button>
          </div>
        )}
      </AnimatePresence>

      {/* MAIN CONTENT */}
      <main className="relative min-w-0 flex-1 overflow-hidden pt-16 lg:pt-0">
        {children}
      </main>

      {/* GLOBAL POPUP */}
      <TodayUploadPopup data={uploadPopupData} onClose={() => setUploadPopupData(null)} />
      <EAOverdueTasksPopup
        data={eaOverduePopup}
        onClose={dismissEaOverduePopup}
        onViewTasks={viewEaOverdueTasks}
      />

    </div>
  );

}
