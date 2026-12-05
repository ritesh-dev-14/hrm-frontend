
import { useCallback, useEffect, useRef, useState } from "react";
import { LogIn, LogOut, Coffee, Play, Timer } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import {
  startAttendance,
  startBreak,
  endBreak,
  stopAttendance,
  getTodayAttendance,
  appealSidebarAccess,
  submitEndWorkAppeal as submitEndWorkAppealRequest,
} from "../../services/attendanceApi";
import { refreshEmployeeLogoutStatus } from "../../utils/employeeLogoutStatus";
import { refreshManagerLogoutStatus } from "../../utils/managerLogoutStatus";
import PendingWorkGuardModal from "../PendingWorkGuardModal";

const getTodayDateKey = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

export default function AttendanceCard({ compact = false }) {
  const [status, setStatus] = useState("idle");
  const [seconds, setSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pendingWorkStatus, setPendingWorkStatus] = useState(null);
  const [sidebarAccessStatus, setSidebarAccessStatus] = useState("NONE");
  const [today, setToday] = useState(getTodayDateKey);
  const handleClockOutRef = useRef(null);

  // USER
  const user = JSON.parse(localStorage.getItem("user"));

  // UNIQUE STORAGE KEY FOR EVERY USER
  const attendanceKey = `attendanceData_${user?._id || user?.id}`;

  // GET STORAGE DATA
  const getAttendanceData = useCallback(() => {
    return JSON.parse(localStorage.getItem(attendanceKey));
  }, [attendanceKey]);

  // SET STORAGE DATA
  const setAttendanceData = useCallback((data) => {
    localStorage.setItem(attendanceKey, JSON.stringify(data));
  }, [attendanceKey]);

  // REMOVE STORAGE DATA
  const removeAttendanceData = useCallback(() => {
    localStorage.removeItem(attendanceKey);
  }, [attendanceKey]);

  const updateTimer = useCallback((savedData) => {
    const now = Date.now();

    let totalWorked =
      Math.floor((now - savedData.startTime) / 1000) -
      (savedData.breakDuration || 0);

    if (savedData.status === "break" && savedData.breakStartedAt) {
      const currentBreak = Math.floor(
        (now - savedData.breakStartedAt) / 1000,
      );
      totalWorked -= currentBreak;
    }

    setSeconds(Math.max(totalWorked, 0));
  }, []);

  // RESTORE SESSION FROM BACKEND
  useEffect(() => {
    const fetchBackendAttendance = async () => {
      try {
        const response = await getTodayAttendance();
        const data = response.data?.data;
        
        if (!data) {
          removeAttendanceData();
          setStatus("idle");
          setSeconds(0);
          return;
        }

        let breakDuration = 0;
        let activeBreak = null;

        if (data.breaks && data.breaks.length > 0) {
          data.breaks.forEach((b) => {
            if (b.endTime) {
              breakDuration += (new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / 1000;
            } else {
              activeBreak = b;
            }
          });
        }

        if (data.endTime) {
          // COMPLETED DAY
          const finalSeconds = (new Date(data.endTime).getTime() - new Date(data.startTime).getTime()) / 1000 - breakDuration;
          const state = {
            status: "completed",
            clockedOut: true,
            endTime: new Date(data.endTime).getTime(),
            finalSeconds,
            date: today,
            sidebarAccessStatus: data.sidebarAccessStatus,
          };
          setAttendanceData(state);
          setStatus("completed");
          setSidebarAccessStatus(data.sidebarAccessStatus || "NONE");
          setSeconds(Math.max(finalSeconds, 0));
          return;
        }

        if (data.startTime) {
          // ACTIVE SESSION
          const state = {
            status: activeBreak ? "break" : "working",
            startTime: new Date(data.startTime).getTime(),
            breakDuration,
            breakStartedAt: activeBreak ? new Date(activeBreak.startTime).getTime() : null,
            date: today,
            clockedOut: false,
          };
          setAttendanceData(state);
          setStatus(state.status);
          updateTimer(state);
        }
      } catch (error) {
        console.error("Failed to fetch backend attendance", error);
        // Fallback to local storage if API fails
        const savedData = getAttendanceData();
        if (savedData && savedData.date === today) {
          setStatus(savedData.status || "idle");
          if (savedData.status === "completed") {
            setSeconds(savedData.finalSeconds || 0);
            setSidebarAccessStatus(savedData.sidebarAccessStatus || "NONE");
          } else if (savedData.startTime) {
            updateTimer(savedData);
          }
        } else {
          removeAttendanceData();
        }
      }
    };

    fetchBackendAttendance();
  }, [attendanceKey, getAttendanceData, removeAttendanceData, setAttendanceData, today, updateTimer]);

  useEffect(() => {
    const refreshForNewDay = () => {
      const currentDate = getTodayDateKey();
      if (currentDate === today) return;

      removeAttendanceData();
      setStatus("idle");
      setSeconds(0);
      setSidebarAccessStatus("NONE");
      setToday(currentDate);
    };

    const interval = window.setInterval(refreshForNewDay, 30_000);
    window.addEventListener("focus", refreshForNewDay);
    document.addEventListener("visibilitychange", refreshForNewDay);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshForNewDay);
      document.removeEventListener("visibilitychange", refreshForNewDay);
    };
  }, [removeAttendanceData, today]);

  // LIVE TIMER
  useEffect(() => {
    let interval;

    if (status === "working") {
      interval = setInterval(() => {
        const savedData = getAttendanceData();

        if (!savedData?.startTime) return;

        // Auto clock-out after 12 hours (12 * 60 * 60 * 1000 ms)
        const now = Date.now();
        const twelveHours = 12 * 60 * 60 * 1000;
        if (now - savedData.startTime >= twelveHours) {
          handleClockOutRef.current?.();
          return;
        }

        updateTimer(savedData);
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [getAttendanceData, status, updateTimer]);

  // FORMAT TIME
  const formatTime = (t) => {
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = t % 60;

    return `${h.toString().padStart(2, "0")}:${m
      .toString()
      .padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // CLOCK IN
  const handleClockIn = async () => {
    try {
      setLoading(true);

      const existing = getAttendanceData();

      // PREVENT MULTIPLE CLOCK OUTS
      if (existing?.clockedOut && existing?.date === today) {
        alert("You already completed today's session.");
        return;
      }

      await startAttendance();

      const startTime = Date.now();

      const newData = {
        status: "working",
        startTime,
        breakDuration: 0,
        breakStartedAt: null,
        date: today,
        clockedOut: false,
      };

      setAttendanceData(newData);

      setStatus("working");
      setSeconds(0);
    } catch (error) {
      console.log(error);
      alert("Failed to start attendance");
    } finally {
      setLoading(false);
    }
  };

  // CLOCK OUT
  const handleClockOut = async () => {
    const isConfirmed = window.confirm("Are you sure you want to end your attendance?");
    if (!isConfirmed) return;

    if (loading) return;

    try {
      setLoading(true);

      const role = String(user?.role || "").toUpperCase();
      const refreshStatus = role === "MANAGER"
        ? () => refreshManagerLogoutStatus(true)
        : () => refreshEmployeeLogoutStatus(true);
      const [workStatus, attendanceResponse] = await Promise.all([
        refreshStatus(),
        getTodayAttendance(),
      ]);
      const attendance = attendanceResponse?.data?.data;
      const appealStatus = attendance?.endWorkAppeal?.status || "NONE";

      if (workStatus.error || (workStatus.canLogout === false && appealStatus !== "APPROVED")) {
        setPendingWorkStatus({
          ...workStatus,
          role,
          canAppeal: !workStatus.error && workStatus.canLogout === false && appealStatus !== "PENDING",
          workdayAppealStatus: appealStatus,
          message: workStatus.errorMessage || workStatus.message,
        });
        return;
      }

      const stopResponse = await stopAttendance();

      // Re-read the server record so the UI reflects the persisted end time.
      const finalAttendanceResponse = await getTodayAttendance();
      const finalAttendance = finalAttendanceResponse.data?.data;

      const existing = getAttendanceData() || {};

      const updatedData = {
        ...existing,
        status: "completed",
        clockedOut: true,
        endTime: finalAttendance?.endTime
          ? new Date(finalAttendance.endTime).getTime()
          : stopResponse.data?.endTime
            ? new Date(stopResponse.data.endTime).getTime()
            : existing.endTime,
        finalSeconds: seconds,
      };

      setAttendanceData(updatedData);

      setStatus("completed");
    } catch (error) {
      const responseData = error?.response?.data;
      if (error?.response?.status === 400 && responseData?.code === "ATT_008") {
        const role = String(user?.role || "").toUpperCase();
        const refreshStatus = role === "MANAGER"
          ? () => refreshManagerLogoutStatus(true)
          : () => refreshEmployeeLogoutStatus(true);
        const [latestStatus, attendanceResponse] = await Promise.all([
          refreshStatus(),
          getTodayAttendance(),
        ]);
        const appealStatus = attendanceResponse?.data?.data?.endWorkAppeal?.status ||
          responseData.details?.workdayAppealStatus ||
          "NONE";
        setPendingWorkStatus({
          ...latestStatus,
          ...responseData.details,
          role,
          canAppeal: appealStatus !== "PENDING" && appealStatus !== "APPROVED",
          workdayAppealStatus: appealStatus,
          message: responseData.message,
        });
      } else if (error?.response?.status === 401) {
        alert("Your session has expired. Please sign in again.");
      } else if (!error?.response) {
        alert("Unable to end work because the network is unavailable. Please try again.");
      } else {
        alert(responseData?.message || "Failed to stop attendance");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitEndWorkAppeal = async (reason) => {
    try {
      setLoading(true);
      await submitEndWorkAppealRequest(reason);
      setPendingWorkStatus((current) => ({
        ...current,
        canAppeal: false,
        workdayAppealStatus: "PENDING",
      }));
      window.alert("Your appeal has been sent to HR and the Coordinator for approval.");
    } catch (error) {
      window.alert(error?.response?.data?.message || "Failed to submit your appeal.");
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshPendingStatus = async () => {
    try {
      setLoading(true);
      const role = String(user?.role || "").toUpperCase();
      const refreshStatus = role === "MANAGER"
        ? () => refreshManagerLogoutStatus(true)
        : () => refreshEmployeeLogoutStatus(true);
      const [latestStatus, attendanceResponse] = await Promise.all([
        refreshStatus(),
        getTodayAttendance(),
      ]);
      const appealStatus = attendanceResponse?.data?.data?.endWorkAppeal?.status || "NONE";
      setPendingWorkStatus({
        ...latestStatus,
        role,
        canAppeal: !latestStatus.error && latestStatus.canLogout === false &&
          appealStatus !== "PENDING" && appealStatus !== "APPROVED",
        workdayAppealStatus: appealStatus,
        message: latestStatus.errorMessage || latestStatus.message,
      });
    } catch (error) {
      console.error("Failed to refresh pending work status", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleClockOutRef.current = handleClockOut;
  });

  // BREAK / RESUME
  const handleBreakToggle = async () => {
    try {
      setLoading(true);

      const existing = getAttendanceData() || {};

      // START BREAK
      if (status === "working") {
        await startBreak();

        const breakStartedAt = Date.now();

        const updatedData = {
          ...existing,
          status: "break",
          breakStartedAt,
        };

        setAttendanceData(updatedData);

        setStatus("break");
      }

      // END BREAK
      else if (status === "break") {
        await endBreak();

        const now = Date.now();

        const breakSeconds = Math.floor(
          (now - existing.breakStartedAt) / 1000,
        );

        const updatedData = {
          ...existing,
          status: "working",
          breakStartedAt: null,
          breakDuration:
            (existing.breakDuration || 0) + breakSeconds,
        };

        setAttendanceData(updatedData);

        setStatus("working");
      }
    } catch (error) {
      console.log(error);
      alert("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleAppealAccess = async () => {
    const reason = window.prompt("Reason for requesting sidebar access:");
    if (!reason) return;
    try {
      setLoading(true);
      await appealSidebarAccess(reason);
      setSidebarAccessStatus("PENDING");
      const existing = getAttendanceData() || {};
      setAttendanceData({ ...existing, sidebarAccessStatus: "PENDING" });
      alert("Appeal submitted to EA successfully.");
    } catch (error) {
      alert(error?.response?.data?.message || "Failed to submit appeal");
    } finally {
      setLoading(false);
    }
  };

  if (compact) {
    return (
      <>
        <div className="flex flex-col justify-between gap-3.5">
          {/* Top Row: Shift Info & Live Timer */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center text-white shadow-md shrink-0">
                <Timer size={19} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-extrabold text-slate-800">Shift Tracker</h4>
                  {status === "working" && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Working
                    </span>
                  )}
                  {status === "break" && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-50 text-amber-700 border border-amber-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                      On Break
                    </span>
                  )}
                  {status === "completed" && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-slate-100 text-slate-600">
                      Shift Completed
                    </span>
                  )}
                  {status === "idle" && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-slate-100 text-slate-500">
                      Not Started
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 font-medium">Daily work hours & punches</p>
              </div>
            </div>

            {/* Active Timer */}
            <div className="text-right shrink-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                Active Time
              </span>
              <span className="text-2xl font-black font-mono tracking-tight text-slate-900 leading-none">
                {formatTime(seconds)}
              </span>
            </div>
          </div>

          {/* Bottom Row: Actions */}
          <div className="flex items-center gap-2.5 pt-2 border-t border-slate-100">
            {status === "idle" && (
              <button
                type="button"
                disabled={loading}
                onClick={handleClockIn}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-linear-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <LogIn size={15} />
                {loading ? "Starting..." : "Start Workday"}
              </button>
            )}

            {(status === "working" || status === "break") && (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleBreakToggle}
                  className={`py-2 px-3.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                    status === "working"
                      ? "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs"
                      : "bg-amber-500 border-amber-500 text-white hover:bg-amber-600 shadow-sm"
                  }`}
                >
                  {status === "working" ? <Coffee size={14} /> : <Play size={14} />}
                  {loading ? "..." : status === "working" ? "Take Break" : "Resume Work"}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleClockOut}
                  className="flex-1 py-2 px-3.5 rounded-xl text-xs font-bold text-white bg-linear-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <LogOut size={14} />
                  {loading ? "Ending..." : "End Workday"}
                </button>
              </>
            )}

            {status === "completed" && (
              <div className="flex-1 py-2 px-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 text-xs font-bold flex items-center justify-between">
                <span>Workday completed</span>
                {sidebarAccessStatus === "APPROVED" ? (
                  <span className="text-[10px] text-emerald-600">Access Approved</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleAppealAccess}
                    disabled={loading || sidebarAccessStatus === "PENDING"}
                    className="text-[11px] text-indigo-600 hover:underline cursor-pointer"
                  >
                    {sidebarAccessStatus === "PENDING" ? "Access Pending" : "Request Access"}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* PENDING WORK ALERT MODAL */}
        <PendingWorkGuardModal
          status={pendingWorkStatus}
          action="end-work"
          onSubmitAppeal={handleSubmitEndWorkAppeal}
          appealSubmitting={loading}
          onRefreshStatus={handleRefreshPendingStatus}
          onClose={() => setPendingWorkStatus(null)}
        />
      </>
    );
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="h-full flex flex-col justify-between"
      >
      {/* HEADER */}
      <div className="flex items-start justify-between mb-10">
        <div>
          <div className="flex items-center gap-4 mb-4">
            <motion.div
              whileHover={{ scale: 1.04 }}
              className="relative w-14 h-14 rounded-2xl bg-linear-to-br from-slate-900 to-slate-700 flex items-center justify-center shadow-[0_12px_30px_rgba(15,23,42,0.18)]"
            >
              <Timer size={24} className="text-white" />
            </motion.div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-indigo-500 mb-1">
                Work Session
              </p>

              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Attendance Tracker
              </h2>
            </div>
          </div>

          <p className="text-slate-500 text-[15px] leading-relaxed max-w-md">
            Monitor your work duration, break activity, and attendance status in
            real time.
          </p>
        </div>

        <AnimatePresence>
          {(status === "working" || status === "break") && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className={`flex items-center gap-2 px-4 py-2 rounded-full border shadow-sm
              ${
                status === "working"
                  ? "bg-emerald-50 border-emerald-100"
                  : "bg-amber-50 border-amber-100"
              }`}
            >
              <div
                className={`w-2.5 h-2.5 rounded-full animate-pulse
                ${
                  status === "working"
                    ? "bg-emerald-500"
                    : "bg-amber-500"
                }`}
              />

              <span
                className={`text-[11px] font-bold uppercase tracking-wider
                ${
                  status === "working"
                    ? "text-emerald-700"
                    : "text-amber-700"
                }`}
              >
                {status === "working" ? "Working" : "On Break"}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* TIMER */}
      <div className="relative flex-1 flex flex-col justify-center py-12 border-y border-slate-100 overflow-hidden">
        <div className="absolute inset-0 bg-linear-to-r from-indigo-50/40 via-transparent to-violet-50/30 pointer-events-none" />

        <span className="relative text-[11px] font-bold uppercase tracking-[0.25em] text-slate-400 mb-5">
          Active Time
        </span>

        <motion.h1
          key={seconds}
          initial={{ opacity: 0.85 }}
          animate={{ opacity: 1 }}
          className="relative text-6xl lg:text-7xl font-bold tracking-[-0.06em] text-slate-900 font-mono leading-none"
        >
          {formatTime(seconds)}
        </motion.h1>

        <div className="relative mt-6 flex items-center gap-3">
          <div
            className={`w-2.5 h-2.5 rounded-full
            ${
              status === "working"
                ? "bg-emerald-500"
                : status === "break"
                  ? "bg-amber-500"
                  : "bg-slate-300"
            }`}
          />

          <p className="text-sm font-medium text-slate-500">
            {status === "idle"
              ? "Shift not started"
              : status === "working"
                ? "Currently working"
                : status === "break"
                  ? "Break in progress"
                  : "Workday completed"}
          </p>
        </div>
      </div>

      {/* ACTIONS */}
      <div className="flex items-center gap-4 mt-8">
        <AnimatePresence mode="wait">
          {/* START */}
          {status === "idle" && (
            <motion.button
              key="clockin"
              disabled={loading}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleClockIn}
              className="relative overflow-hidden flex-1 px-6 py-3 rounded-2xl text-sm font-semibold bg-linear-to-r from-indigo-600 to-violet-600 text-white shadow-xl hover:shadow-indigo-200 disabled:opacity-50"
            >
              <div className="flex items-center justify-center gap-2">
                <LogIn size={16} />
                {loading ? "Starting..." : "Start Workday"}
              </div>
            </motion.button>
          )}

          {/* WORKING / BREAK */}
          {(status === "working" || status === "break") && (
            <>
              <motion.button
                key="break"
                disabled={loading}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                whileTap={{ scale: 0.97 }}
                whileHover={{ y: -1 }}
                onClick={handleBreakToggle}
                className={`px-6 py-3 rounded-2xl text-sm font-semibold border transition-all disabled:opacity-50
                ${
                  status === "working"
                    ? "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:shadow-md"
                    : "bg-amber-500 border-amber-500 text-white hover:bg-amber-600 shadow-lg shadow-amber-100"
                }`}
              >
                <div className="flex items-center gap-2">
                  {status === "working" ? (
                    <Coffee size={16} />
                  ) : (
                    <Play size={16} />
                  )}

                  {loading
                    ? "Please wait..."
                    : status === "working"
                      ? "Take Break"
                      : "Resume Work"}
                </div>
              </motion.button>

              <motion.button
                key="clockout"
                disabled={loading}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleClockOut}
                className="flex-1 px-6 py-3 rounded-2xl text-sm font-semibold text-white bg-linear-to-r from-rose-500 to-red-500 shadow-xl hover:shadow-rose-200 disabled:opacity-50"
              >
                <div className="flex items-center justify-center gap-2">
                  <LogOut size={16} />
                  {loading ? "Ending..." : "End Workday"}
                </div>
              </motion.button>
            </>
          )}

          {/* COMPLETED */}
          {status === "completed" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full flex flex-col gap-3"
            >
              <div className="w-full py-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-center">
                <p className="text-sm font-semibold text-emerald-700">
                  Workday Completed
                </p>
              </div>

              {sidebarAccessStatus === "NONE" && (
                <button
                  disabled={loading}
                  onClick={handleAppealAccess}
                  className="px-6 py-3 rounded-2xl text-sm font-semibold bg-indigo-50 text-indigo-600 border border-indigo-100 hover:bg-indigo-100 transition-colors"
                >
                  Request Sidebar Access
                </button>
              )}

              {sidebarAccessStatus === "PENDING" && (
                <div className="w-full py-3 rounded-2xl bg-amber-50 border border-amber-100 text-center">
                  <p className="text-sm font-medium text-amber-700">
                    Sidebar Access Appeal Pending...
                  </p>
                </div>
              )}

              {sidebarAccessStatus === "APPROVED" && (
                <div className="w-full py-3 rounded-2xl bg-emerald-50 border border-emerald-100 text-center">
                  <p className="text-sm font-medium text-emerald-700">
                    Sidebar Access Approved
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      </motion.div>
      <PendingWorkGuardModal
        status={pendingWorkStatus}
        action="end-work"
        onSubmitAppeal={handleSubmitEndWorkAppeal}
        appealSubmitting={loading}
        onRefreshStatus={handleRefreshPendingStatus}
        onClose={() => setPendingWorkStatus(null)}
      />
    </>
  );
}