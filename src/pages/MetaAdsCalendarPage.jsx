import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  Save,
  UserRound,
} from "lucide-react";
import { toast } from "react-toastify";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  ALL_MANAGERS_FILTER,
  getUniqueProjectManagers,
  projectMatchesManager,
  UNASSIGNED_MANAGER_FILTER,
} from "../utils/projectManagerFilters";

const formatBudget = (value) => {
  if (value === "" || value == null) return "Not set";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value));
};

const objectiveLabel = (value) => ({
  LEAD: "Leads",
  AWARENESS: "Awareness",
  BOTH: "Both",
}[value] || "Not set");

const getMonthValue = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const MetaAdsCalendarPage = () => {
  const { role, roles = [] } = useAuth();
  const userRoles = [role, ...roles].map((value) => String(value || "").toUpperCase());
  const canEditPlans = userRoles.some((value) => ["ADMIN", "HR"].includes(value));
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [plans, setPlans] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [search, setSearch] = useState("");
  const [managerFilter, setManagerFilter] = useState(ALL_MANAGERS_FILTER);
  const [loading, setLoading] = useState(true);
  const [savingProjectId, setSavingProjectId] = useState("");
  const [error, setError] = useState("");

  const year = month.getFullYear();
  const monthNumber = month.getMonth() + 1;
  const monthLabel = month.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  useEffect(() => {
    let active = true;
    const loadPlans = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await API.get("/api/marketing-reports/monthly-plans", {
          params: { year, month: monthNumber },
        });
        const rows = response.data?.data || [];
        if (active) {
          setPlans(rows);
          setDrafts(Object.fromEntries(rows.map((plan) => [
            plan.projectId,
            {
              amount: plan.amount == null ? "" : String(plan.amount),
              area: plan.area || "",
              objective: plan.objective || "",
            },
          ])));
        }
      } catch (requestError) {
        if (active) {
          setPlans([]);
          setDrafts({});
          setError(requestError.response?.data?.message || "Could not load monthly Meta Ads plans.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPlans();
    return () => {
      active = false;
    };
  }, [year, monthNumber]);

  const managerOptions = useMemo(() => getUniqueProjectManagers(plans), [plans]);
  const visiblePlans = useMemo(() => {
    const query = search.trim().toLowerCase();
    return plans.filter((plan) =>
      projectMatchesManager(plan, managerFilter)
      && (!query || `${plan.projectName || ""} ${plan.clientName || ""} ${plan.departmentName || ""}`
        .toLowerCase()
        .includes(query)),
    );
  }, [plans, search, managerFilter]);

  const changeMonth = (offset) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  };

  const updateDraft = (projectId, field, value) => {
    setDrafts((current) => ({
      ...current,
      [projectId]: { ...current[projectId], [field]: value },
    }));
  };

  const savePlan = async (event, plan) => {
    event.preventDefault();
    const draft = drafts[plan.projectId];
    if (!draft || draft.amount === "" || !draft.area.trim() || !draft.objective) {
      toast.error("Enter a budget, area, and objective for this month.");
      return;
    }

    setSavingProjectId(plan.projectId);
    setError("");
    try {
      const response = await API.put(
        `/api/marketing-reports/monthly-plans/${plan.projectId}`,
        {
          year,
          month: monthNumber,
          amount: Number(draft.amount),
          area: draft.area.trim(),
          objective: draft.objective,
        },
      );
      const savedPlan = response.data?.data;
      const updatedValues = {
        planId: savedPlan.id,
        amount: savedPlan.amount,
        area: savedPlan.area,
        objective: savedPlan.objective,
      };
      setPlans((current) => current.map((item) =>
        item.projectId === plan.projectId ? { ...item, ...updatedValues } : item,
      ));
      toast.success(`Monthly plan saved for ${plan.projectName}.`);
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not save this monthly plan.";
      setError(message);
      toast.error(message);
    } finally {
      setSavingProjectId("");
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-orange-700">
              <BarChart3 size={16} /> Meta Ads
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Meta Ads Monthly Planner</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              Set each project&apos;s monthly budget, target area, and objective. This planner does not schedule ad or report dates.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="Previous month"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            >
              <ChevronLeft size={18} />
            </button>
            <input
              type="month"
              value={getMonthValue(month)}
              onChange={(event) => {
                if (!event.target.value) return;
                const [selectedYear, selectedMonth] = event.target.value.split("-").map(Number);
                setMonth(new Date(selectedYear, selectedMonth - 1, 1));
              }}
              aria-label="Planning month"
              className="min-w-36 border-0 bg-transparent text-center text-sm font-bold text-slate-800 outline-none"
            />
            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="Next month"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </header>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-black">{monthLabel}</h2>
              <p className="mt-1 text-xs text-slate-400">
                {plans.filter((plan) => plan.planId && plan.amount != null && plan.area && plan.objective).length} of {plans.length} projects have a complete monthly plan
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-[minmax(12rem,1fr)_auto]">
              <label className="relative block sm:w-72">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search projects"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                />
              </label>
              <label>
                <span className="sr-only">Filter Meta Ads projects by manager</span>
                <select
                  aria-label="Filter Meta Ads projects by manager"
                  value={managerFilter}
                  onChange={(event) => setManagerFilter(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 sm:min-w-44"
                >
                  <option value={ALL_MANAGERS_FILTER}>All Managers</option>
                  {managerOptions.map((manager) => (
                    <option key={manager.id} value={manager.id}>{manager.name}</option>
                  ))}
                  <option value={UNASSIGNED_MANAGER_FILTER}>Unassigned</option>
                </select>
              </label>
            </div>
          </div>

          {error && (
            <div role="alert" className="mx-5 mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex min-h-64 items-center justify-center gap-3 text-sm font-medium text-slate-500">
              <Loader2 className="animate-spin text-orange-600" size={20} /> Loading monthly plans...
            </div>
          ) : visiblePlans.length === 0 ? (
            <div className="px-5 py-16 text-center text-sm text-slate-500">
              {plans.length ? "No projects match your filters." : "No Meta Ads projects found."}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {visiblePlans.map((plan) => {
                const draft = drafts[plan.projectId] || { amount: "", area: "", objective: "" };
                const isSaving = savingProjectId === plan.projectId;
                return (
                  <article key={plan.projectId} className="px-5 py-5 sm:px-6">
                    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-extrabold text-slate-800">
                          {plan.projectName || plan.clientName || "Unnamed project"}
                        </h3>
                        <p className="mt-1 text-xs font-medium text-slate-400">
                          {plan.departmentName}
                        </p>
                      </div>
                      <p className="flex items-center gap-1.5 text-xs text-slate-500">
                        <UserRound size={14} />
                        {plan.managers?.map((manager) => manager.name).filter(Boolean).join(", ") || "No manager assigned"}
                      </p>
                    </div>

                    {canEditPlans ? (
                      <form onSubmit={(event) => savePlan(event, plan)} className="grid gap-3 md:grid-cols-[1fr_1.2fr_1fr_auto] md:items-end">
                        <label className="block">
                          <span className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-slate-500">Monthly budget (₹)</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={draft.amount}
                            onChange={(event) => updateDraft(plan.projectId, "amount", event.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                            placeholder="Enter budget"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-slate-500">Area</span>
                          <input
                            type="text"
                            maxLength={200}
                            required
                            value={draft.area}
                            onChange={(event) => updateDraft(plan.projectId, "area", event.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                            placeholder="e.g. North Delhi"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-slate-500">Objective</span>
                          <select
                            required
                            value={draft.objective}
                            onChange={(event) => updateDraft(plan.projectId, "objective", event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                          >
                            <option value="">Select objective</option>
                            <option value="LEAD">Leads</option>
                            <option value="AWARENESS">Awareness</option>
                            <option value="BOTH">Both</option>
                          </select>
                        </label>
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                          Save
                        </button>
                      </form>
                    ) : (
                      <dl className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-3">
                        <div>
                          <dt className="text-[10px] font-black uppercase tracking-widest text-slate-400">Monthly budget</dt>
                          <dd className="mt-1 text-sm font-bold text-slate-800">{formatBudget(plan.amount)}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-black uppercase tracking-widest text-slate-400">Area</dt>
                          <dd className="mt-1 text-sm font-bold text-slate-800">{plan.area || "Not set"}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-black uppercase tracking-widest text-slate-400">Objective</dt>
                          <dd className="mt-1 text-sm font-bold text-slate-800">{objectiveLabel(plan.objective)}</dd>
                        </div>
                      </dl>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default MetaAdsCalendarPage;
