import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowRight, BarChart2, ClipboardList, X, FolderOpen } from "lucide-react";
import { useNavigate } from "react-router-dom";

const upper = (value) => String(value || "").toUpperCase();

const getItemTitle = (item, isReport) =>
  item?.title || item?.taskTitle || item?.reportTitle || item?.projectName || item?.name ||
  (isReport ? "Marketing report" : "Assigned task");

const getItemId = (item) =>
  item?.id || item?._id || item?.taskId || item?.taskItemId || item?.assignmentId ||
  item?.reportId || item?.projectId || "Not available";

const getDueDate = (item) => {
  const dateStr = item?.dueDate || item?.dueAt || item?.deadline || item?.date;
  if (!dateStr) return null;
  try {
    return new Date(dateStr).toLocaleDateString();
  } catch (e) {
    return dateStr;
  }
};

const getNavigationPath = (item, isReport, isManager) => {
  if (item?.path || item?.route) return item.path || item.route;
  const id = item?.id || item?._id || item?.taskId || item?.taskItemId || item?.assignmentId || item?.reportId || item?.projectId;
  if (isReport) return item?.projectId ? `/project/${item.projectId}` : "/marketing";
  return isManager ? "/manager-pending" : "/employee-pending";
};

const normalizeStatus = (status) => {
  const isManager = upper(status?.role) === "MANAGER" ||
    Array.isArray(status?.pendingEaTasks) || Array.isArray(status?.pendingMarketingReports) || Array.isArray(status?.pendingUploads);
  const taskItems = isManager
    ? status?.pendingEaTasks || []
    : [...(status?.pendingTasks || []), ...(status?.pendingEaAssignments || [])];
  const reportItems = isManager ? status?.pendingMarketingReports || [] : [];
  const voiceReportItems = isManager ? status?.pendingWeeklyVoiceReports || [] : [];
  const uploadItems = isManager ? status?.pendingUploads || [] : [];

  return {
    isManager,
    taskItems: Array.isArray(taskItems) ? taskItems : [],
    reportItems: Array.isArray(reportItems) ? reportItems : [],
    voiceReportItems: Array.isArray(voiceReportItems) ? voiceReportItems : [],
    uploadItems: Array.isArray(uploadItems) ? uploadItems : [],
  };
};

function EndWorkAppealForm({ onSubmit, submitting }) {
  const [reason, setReason] = useState("");

  return (
    <form
      className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(reason.trim());
      }}
    >
      <label htmlFor="end-work-appeal-reason" className="block text-sm font-bold text-slate-800">
        Why do you need to end work with pending items?
      </label>
      <textarea
        id="end-work-appeal-reason"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        maxLength={2000}
        required
        rows={3}
        className="w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10"
        placeholder="Explain why the pending work cannot be completed today..."
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">The request will be sent to HR and the Coordinator.</p>
        <button
          type="submit"
          disabled={submitting || !reason.trim()}
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Submitting..." : "Submit Appeal"}
        </button>
      </div>
    </form>
  );
}

export default function PendingWorkGuardModal({
  status,
  onClose,
  action = "logout",
  onSubmitAppeal,
  appealSubmitting = false,
  onRefreshStatus,
}) {
  const navigate = useNavigate();
  if (!status) return null;

  const { isManager, taskItems, reportItems, voiceReportItems, uploadItems } = normalizeStatus(status);
  const hasItems = taskItems.length > 0 || reportItems.length > 0 || voiceReportItems.length > 0 || uploadItems.length > 0;
  const appealStatus = upper(status.workdayAppealStatus || "NONE");
  const canSubmitAppeal =
    action === "end-work" &&
    status.canLogout === false &&
    status.canAppeal !== false &&
    !["PENDING", "APPROVED"].includes(appealStatus) &&
    Boolean(onSubmitAppeal);
  const message = status.message || status.errorMessage ||
    "All assigned work must be completed before you can end work or logout.";
  const openItem = (item, isReport) => {
    onClose?.();
    navigate(getNavigationPath(item, isReport, isManager));
  };

  const renderItem = (item, isReport, index) => {
    const dueDate = getDueDate(item);
    return (
      <div key={`${getItemId(item)}-${index}`} className="rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-slate-800">{getItemTitle(item, isReport)}</p>
            {dueDate && <p className="mt-1 text-xs text-slate-500">Due: {dueDate}</p>}
          </div>
        <span className="shrink-0 rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-700">
          {item?.status || (isReport ? item?.approvalStatus : "PENDING")}
        </span>
      </div>
      <button
        type="button"
        onClick={() => openItem(item, isReport)}
        className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800"
      >
        Open {isReport ? "report" : "task"} <ArrowRight size={14} />
      </button>
    </div>
    );
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}
          className="w-full max-w-xl overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-2xl"
        >
          <div className="relative bg-gradient-to-br from-amber-500 to-orange-500 p-6 text-white">
            <button type="button" onClick={onClose} className="absolute right-4 top-4 rounded-full p-1.5 hover:bg-white/20">
              <X size={18} />
            </button>
            <div className="flex items-center gap-3">
              <AlertTriangle size={24} />
              <div>
                <h2 className="text-xl font-bold">Cannot {action === "end-work" ? "End Work" : "Logout"} Yet</h2>
                <p className="mt-1 text-sm text-amber-50">{message}</p>
              </div>
            </div>
          </div>

          <div className="max-h-[65vh] space-y-5 overflow-y-auto p-6">
            {!hasItems && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm text-slate-600">
                  {status.error
                    ? "Pending work could not be verified right now."
                    : "Pending work details are not available yet."}
                </p>
                {onRefreshStatus && (
                  <button
                    type="button"
                    onClick={onRefreshStatus}
                    disabled={appealSubmitting}
                    className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {appealSubmitting ? "Refreshing..." : "Refresh status"}
                  </button>
                )}
              </div>
            )}
            {action === "end-work" && appealStatus === "PENDING" && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-800">
                Your appeal has been sent to HR and the Coordinator. You can end your workday after it is approved.
              </p>
            )}
            {action === "end-work" && appealStatus === "REJECTED" && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700">
                Your previous appeal was rejected. You can submit a new appeal or complete your pending work.
              </p>
            )}
            {canSubmitAppeal && (
              <EndWorkAppealForm
                onSubmit={onSubmitAppeal}
                submitting={appealSubmitting}
              />
            )}
            {taskItems.length > 0 && (
              <section>
                <div className="mb-3 flex items-center gap-2">
                  <ClipboardList size={17} className="text-indigo-600" />
                  <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                    {isManager ? "Pending EA tasks" : "Pending assigned tasks"}
                  </h3>
                </div>
                <div className="space-y-2">{taskItems.map((item, index) => renderItem(item, false, index))}</div>
              </section>
            )}
            {reportItems.length > 0 && (
              <section>
                <div className="mb-3 flex items-center gap-2">
                  <BarChart2 size={17} className="text-orange-600" />
                  <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">Pending marketing reports</h3>
                </div>
                <div className="space-y-2">{reportItems.map((item, index) => renderItem(item, true, index))}</div>
              </section>
            )}
            {voiceReportItems.length > 0 && (
              <section>
                <div className="mb-3 flex items-center gap-2">
                  <BarChart2 size={17} className="text-blue-600" />
                  <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">Pending weekly voice reports</h3>
                </div>
                <div className="space-y-2">{voiceReportItems.map((item, index) => renderItem(item, true, index))}</div>
              </section>
            )}
            {uploadItems.length > 0 && (
              <section>
                <div className="mb-3 flex items-center gap-2">
                  <FolderOpen size={17} className="text-purple-600" />
                  <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">Pending uploads</h3>
                </div>
                <div className="space-y-2">{uploadItems.map((item, index) => renderItem(item, false, index))}</div>
              </section>
            )}
          </div>

          <div className="flex justify-end border-t border-slate-100 bg-slate-50 px-6 py-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
              Close
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}