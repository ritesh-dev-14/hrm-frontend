import API from "./api";

// START WORK
export const startAttendance = async () => {
  const response = await API.post("/api/attendance/start");
  return response.data;
};

// START BREAK
export const startBreak = async () => {
  const response = await API.post("/api/attendance/break/start");
  return response.data;
};

// END BREAK
export const endBreak = async () => {
  const response = await API.post("/api/attendance/break/end");
  return response.data;
};

// CLOCK OUT
export const stopAttendance = async () => {
  const response = await API.post("/api/attendance/stop");
  return response.data;
};

export const submitEndWorkAppeal = async (reason) => {
  return API.post("/api/attendance/end-work-appeal", { reason });
};

export const getTodayAttendance = async () => {
  return API.get("/api/attendance/today");
};

export const getAttendanceHistory = async () => {
  return API.get("/api/attendance/history");
};

export const appealSidebarAccess = async (reason) => {
  return API.post("/api/attendance/appeal-sidebar", { reason });
};

export const getPendingAppeals = async () => {
  return API.get("/api/attendance/appeals");
};

export const approveSidebarAppeal = async (attendanceId) => {
  return API.post(`/api/attendance/appeal-sidebar/${attendanceId}/approve`);
};

export const rejectSidebarAppeal = async (attendanceId) => {
  return API.post(`/api/attendance/appeal-sidebar/${attendanceId}/reject`);
};

export const getPendingEndWorkAppeals = async () => {
  return API.get("/api/attendance/end-work-appeals");
};

export const approveEndWorkAppeal = async (appealId) => {
  return API.post(`/api/attendance/end-work-appeals/${appealId}/approve`);
};

export const rejectEndWorkAppeal = async (appealId) => {
  return API.post(`/api/attendance/end-work-appeals/${appealId}/reject`);
};
