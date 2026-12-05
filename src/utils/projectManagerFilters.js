export const ALL_MANAGERS_FILTER = "ALL";
export const UNASSIGNED_MANAGER_FILTER = "__UNASSIGNED__";

const normalizeManager = (manager) => {
  if (typeof manager === "string") {
    const name = manager.trim();
    return name ? { id: name, name } : null;
  }
  if (!manager || typeof manager !== "object") return null;

  const name = manager.name || manager.fullName || manager.email || manager.employeeId;
  const id = manager.id ?? manager._id ?? manager.employeeId ?? manager.email ?? name;
  return id && name ? { id: String(id), name: String(name) } : null;
};

export const getProjectManagers = (project) => {
  const managers = [
    ...(Array.isArray(project?.managers) ? project.managers : []),
    ...(Array.isArray(project?.assignments)
      ? project.assignments.map((assignment) =>
        assignment.manager || (assignment.managerId
          ? { id: assignment.managerId, name: assignment.managerName }
          : null))
      : []),
    project?.assignedTo,
  ].map(normalizeManager).filter(Boolean);

  return [...new Map(managers.map((manager) => [manager.id, manager])).values()];
};

export const getUniqueProjectManagers = (projects) => {
  const managers = projects.flatMap(getProjectManagers);
  return [...new Map(managers.map((manager) => [manager.id, manager])).values()]
    .sort((left, right) => left.name.localeCompare(right.name));
};

export const projectMatchesManager = (project, managerFilter) => {
  if (managerFilter === ALL_MANAGERS_FILTER) return true;
  const managers = getProjectManagers(project);
  if (managerFilter === UNASSIGNED_MANAGER_FILTER) return managers.length === 0;
  return managers.some((manager) => manager.id === managerFilter);
};
