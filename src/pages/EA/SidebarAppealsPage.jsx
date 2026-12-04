import { useCallback, useEffect, useState } from "react";
import {
  getPendingAppeals,
  approveSidebarAppeal,
  rejectSidebarAppeal,
  getPendingEndWorkAppeals,
  approveEndWorkAppeal,
  rejectEndWorkAppeal,
} from "../../services/attendanceApi";
import { Check, X, ShieldAlert } from "lucide-react";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";

const getPendingItems = (pendingWork = {}) =>
  [
    ...(pendingWork.pendingTasks || []),
    ...(pendingWork.pendingEaAssignments || []),
    ...(pendingWork.pendingEaTasks || []),
    ...(pendingWork.pendingMarketingReports || []),
    ...(pendingWork.pendingWeeklyVoiceReports || []),
    ...(pendingWork.pendingUploads || []),
  ];

export default function SidebarAppealsPage() {
  const [appeals, setAppeals] = useState([]);
  const [workdayAppeals, setWorkdayAppeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const { role, roles = [] } = useAuth();
  const canReviewWorkdayAppeals =
    ["HR", "COORDINATOR", "ADMIN"].includes(String(role || "").toUpperCase()) ||
    roles.some((item) => ["HR", "COORDINATOR", "ADMIN"].includes(String(item).toUpperCase()));

  const fetchAppeals = useCallback(async () => {
    try {
      const [sidebarResponse, workdayResponse] = await Promise.all([
        getPendingAppeals(),
        canReviewWorkdayAppeals ? getPendingEndWorkAppeals() : Promise.resolve(null),
      ]);
      setAppeals(sidebarResponse.data?.data || []);
      setWorkdayAppeals(workdayResponse?.data?.data || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to load attendance appeals.");
    } finally {
      setLoading(false);
    }
  }, [canReviewWorkdayAppeals]);

  useEffect(() => {
    fetchAppeals();
  }, [fetchAppeals]);

  const handleApprove = async (id) => {
    try {
      await approveSidebarAppeal(id);
      toast.success("Sidebar access appeal approved.");
      await fetchAppeals();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to approve sidebar access.");
    }
  };

  const handleReject = async (id) => {
    try {
      await rejectSidebarAppeal(id);
      toast.success("Sidebar access appeal rejected.");
      await fetchAppeals();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to reject sidebar access.");
    }
  };

  const handleReviewWorkdayAppeal = async (id, decision) => {
    try {
      setProcessingId(id);
      if (decision === "APPROVED") {
        await approveEndWorkAppeal(id);
        toast.success("Workday appeal approved.");
      } else {
        await rejectEndWorkAppeal(id);
        toast.success("Workday appeal rejected.");
      }
      await fetchAppeals();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to review workday appeal.");
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-6">
      <header className="flex items-center gap-3">
        <div className="rounded-xl bg-amber-100 p-3 text-amber-600">
          <ShieldAlert size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance Appeals</h1>
          <p className="text-slate-500">
            Review workday end requests and sidebar access requests.
          </p>
        </div>
      </header>

      {canReviewWorkdayAppeals && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">End-work appeals</h2>
            <p className="text-sm text-slate-500">
              Review requests from people with unfinished work.
            </p>
          </div>
          {workdayAppeals.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-8 text-center">
              <p className="font-medium text-slate-500">No pending end-work appeals.</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {workdayAppeals.map((appeal) => {
                const pendingItems = getPendingItems(appeal.pendingWork);
                const staff = appeal.attendance?.user;
                return (
                  <article
                    key={appeal.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-lg font-semibold text-slate-900">
                          {staff?.name}
                          <span className="ml-2 text-sm font-normal text-slate-500">
                            ({staff?.employeeId})
                          </span>
                        </h3>
                        <p className="mb-3 text-sm font-medium text-indigo-600">
                          {staff?.department?.name || staff?.role}
                          {" · "}
                          {appeal.attendance?.date
                            ? new Date(appeal.attendance.date).toLocaleDateString()
                            : "Today"}
                        </p>
                        <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm text-slate-700">
                          <span className="mr-2 font-semibold text-slate-900">Reason:</span>
                          {appeal.reason}
                        </div>
                        <div className="mt-3">
                          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                            Pending work ({pendingItems.length})
                          </p>
                          {pendingItems.length > 0 ? (
                            <ul className="space-y-1 text-sm text-slate-700">
                              {pendingItems.slice(0, 8).map((item, index) => (
                                <li key={`${item.id || item.assignmentId || item.projectId || "pending"}-${index}`}>
                                  {item.title || item.projectName || item.clientName || item.name || "Pending task"}
                                  {item.status
                                    ? ` — ${String(item.status).replace(/_/g, " ").toLowerCase()}`
                                    : ""}
                                </li>
                              ))}
                              {pendingItems.length > 8 && (
                                <li className="text-xs text-slate-500">
                                  And {pendingItems.length - 8} more
                                </li>
                              )}
                            </ul>
                          ) : (
                            <p className="text-sm text-slate-500">
                              Pending work details unavailable.
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={processingId === appeal.id}
                          onClick={() => handleReviewWorkdayAppeal(appeal.id, "REJECTED")}
                          className="flex items-center gap-2 rounded-lg bg-rose-50 px-4 py-2 font-medium text-rose-600 transition-colors hover:bg-rose-100 disabled:opacity-50"
                        >
                          <X size={16} /> Reject
                        </button>
                        <button
                          type="button"
                          disabled={processingId === appeal.id}
                          onClick={() => handleReviewWorkdayAppeal(appeal.id, "APPROVED")}
                          className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 font-medium text-white shadow-sm shadow-emerald-200 transition-colors hover:bg-emerald-600 disabled:opacity-50"
                        >
                          <Check size={16} /> Approve
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Sidebar access appeals</h2>
          <p className="text-sm text-slate-500">
            Review requests from users who ended attendance and need sidebar access.
          </p>
        </div>
        {appeals.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white py-8 text-center">
            <p className="font-medium text-slate-500">No pending sidebar access appeals.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {appeals.map((appeal) => (
              <article
                key={appeal.id}
                className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    {appeal.user?.name}
                    <span className="ml-2 text-sm font-normal text-slate-500">
                      ({appeal.user?.employeeId})
                    </span>
                  </h3>
                  <p className="mb-2 text-sm font-medium text-indigo-600">
                    {appeal.user?.department?.name || "Department"}
                  </p>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm text-slate-700">
                    <span className="mr-2 font-semibold text-slate-900">Reason:</span>
                    {appeal.sidebarAccessReason || "No reason provided."}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleReject(appeal.id)}
                    className="flex items-center gap-2 rounded-lg bg-rose-50 px-4 py-2 font-medium text-rose-600 transition-colors hover:bg-rose-100"
                  >
                    <X size={16} /> Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApprove(appeal.id)}
                    className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 font-medium text-white shadow-sm shadow-emerald-200 transition-colors hover:bg-emerald-600"
                  >
                    <Check size={16} /> Approve
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
