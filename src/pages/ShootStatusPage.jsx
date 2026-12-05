import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Camera, LoaderCircle, Save, Video } from "lucide-react";
import { toast } from "react-toastify";
import API from "../services/api";

const getTodayDateKey = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const formatDate = (date) => {
  if (!date) return "N/A";
  return new Date(`${String(date).slice(0, 10)}T12:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

export default function ShootStatusPage() {
  const [statusDate, setStatusDate] = useState(getTodayDateKey);
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [shootStatus, setShootStatus] = useState("");
  const [tentativeShootDate, setTentativeShootDate] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) || null,
    [projects, selectedProjectId],
  );

  useEffect(() => {
    let active = true;
    const loadStatuses = async () => {
      try {
        setLoading(true);
        const response = await API.get("/api/shoot-status", {
          params: { date: statusDate },
        });
        const nextProjects = response?.data?.data || [];
        if (!active) return;
        setProjects(nextProjects);
        setSelectedProjectId((current) =>
          nextProjects.some((project) => project.id === current)
            ? current
            : nextProjects[0]?.id || "",
        );
      } catch (error) {
        if (active) {
          toast.error(error?.response?.data?.message || "Could not load Social Media projects.");
          setProjects([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadStatuses();
    return () => {
      active = false;
    };
  }, [statusDate]);

  useEffect(() => {
    const savedStatus = selectedProject?.shootStatus;
    setShootStatus(savedStatus?.status || "");
    setTentativeShootDate(savedStatus?.tentativeShootDate
      ? String(savedStatus.tentativeShootDate).slice(0, 10)
      : "");
    setReason(savedStatus?.reason || "");
  }, [selectedProject]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!selectedProject) return;
    if (shootStatus === "PLANNED" && !tentativeShootDate) {
      toast.error("Enter the tentative shoot date.");
      return;
    }
    if (shootStatus === "NOT_PLANNED" && !reason.trim()) {
      toast.error("Enter a reason for the Not Planned status.");
      return;
    }

    try {
      setSaving(true);
      await API.put("/api/shoot-status", {
        projectId: selectedProject.id,
        statusDate,
        status: shootStatus,
        tentativeShootDate: shootStatus === "PLANNED" ? tentativeShootDate : null,
        reason: shootStatus === "NOT_PLANNED" ? reason.trim() : null,
      });

      const response = await API.get("/api/shoot-status", {
        params: { date: statusDate },
      });
      setProjects(response?.data?.data || []);
      toast.success("Shoot status saved for this date.");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not save shoot status.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="rounded-3xl bg-gradient-to-r from-violet-700 to-indigo-700 p-6 text-white shadow-lg sm:p-8">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <Video size={26} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-100">
                Social Media Projects
              </p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">Shoot Status</h1>
              <p className="mt-2 max-w-2xl text-sm text-violet-100">
                Record whether a shoot is planned for each report date. This status appears in that date&apos;s client message.
              </p>
            </div>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-2">
              <Camera size={19} className="text-violet-600" />
              <h2 className="font-bold text-slate-900">Projects</h2>
            </div>
            <label htmlFor="shoot-status-date" className="mb-2 block text-sm font-semibold text-slate-700">
              Date this status applies to
            </label>
            <div className="relative mb-5">
              <CalendarDays size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="shoot-status-date"
                type="date"
                value={statusDate}
                onChange={(event) => setStatusDate(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm text-slate-800 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10"
              />
            </div>
            <p className="mb-4 text-xs leading-5 text-slate-500">
              The selected date identifies which daily message receives this status. Choose the tentative shoot date separately when status is Planned.
            </p>

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                <LoaderCircle size={18} className="animate-spin" /> Loading projects...
              </div>
            ) : projects.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                No active Social Media projects found.
              </p>
            ) : (
              <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
                {projects.map((project) => {
                  const savedStatus = project.shootStatus;
                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => setSelectedProjectId(project.id)}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        project.id === selectedProjectId
                          ? "border-violet-300 bg-violet-50 ring-2 ring-violet-500/10"
                          : "border-slate-200 bg-white hover:border-violet-200 hover:bg-slate-50"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-3">
                        <span className="font-bold text-slate-800">{project.projectName}</span>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                          savedStatus?.status === "PLANNED"
                            ? "bg-emerald-100 text-emerald-700"
                            : savedStatus?.status === "NOT_PLANNED"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-100 text-slate-500"
                        }`}>
                          {savedStatus?.status === "PLANNED"
                            ? "Planned"
                            : savedStatus?.status === "NOT_PLANNED"
                              ? "Not Planned"
                              : "Not set"}
                        </span>
                      </span>
                      {project.clientName && (
                        <span className="mt-1 block text-xs text-slate-500">{project.clientName}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-bold text-slate-900">
              {selectedProject ? `Update ${selectedProject.projectName}` : "Shoot details"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Status date: <span className="font-semibold text-slate-700">{formatDate(statusDate)}</span>
            </p>

            {!selectedProject ? (
              <p className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                Select a Social Media project to enter its shoot status.
              </p>
            ) : (
              <form onSubmit={handleSave} className="mt-6 space-y-5">
                <div>
                  <label htmlFor="shoot-status" className="mb-2 block text-sm font-semibold text-slate-700">
                    Shoot status
                  </label>
                  <select
                    id="shoot-status"
                    value={shootStatus}
                    onChange={(event) => {
                      setShootStatus(event.target.value);
                      if (event.target.value === "NOT_PLANNED") setTentativeShootDate("");
                      if (event.target.value === "PLANNED") setReason("");
                    }}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10"
                  >
                    <option value="">Select status</option>
                    <option value="PLANNED">Planned</option>
                    <option value="NOT_PLANNED">Not Planned</option>
                  </select>
                </div>

                {shootStatus === "PLANNED" && (
                  <div>
                    <label htmlFor="tentative-shoot-date" className="mb-2 block text-sm font-semibold text-slate-700">
                      Tentative shoot date
                    </label>
                    <input
                      id="tentative-shoot-date"
                      type="date"
                      min={statusDate}
                      value={tentativeShootDate}
                      onChange={(event) => setTentativeShootDate(event.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10"
                    />
                  </div>
                )}

                {shootStatus === "NOT_PLANNED" && (
                  <div>
                    <label htmlFor="shoot-status-reason" className="mb-2 block text-sm font-semibold text-slate-700">
                      Reason
                    </label>
                    <textarea
                      id="shoot-status-reason"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      maxLength={2000}
                      required
                      rows={4}
                      placeholder="Explain why the shoot is not planned for this date"
                      className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10"
                    />
                  </div>
                )}

                {shootStatus && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                    <p className="font-bold">Client message preview</p>
                    <p className="mt-2">Status: {shootStatus === "PLANNED" ? "Planned" : "Not Planned"}</p>
                    <p>
                      Tentative Shoot Date: {shootStatus === "PLANNED" ? formatDate(tentativeShootDate) : "N/A"}
                    </p>
                    {shootStatus === "NOT_PLANNED" && reason.trim() && <p>Reason: {reason.trim()}</p>}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving || loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {saving ? <LoaderCircle size={17} className="animate-spin" /> : <Save size={17} />}
                  {saving ? "Saving..." : "Save status for this date"}
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
