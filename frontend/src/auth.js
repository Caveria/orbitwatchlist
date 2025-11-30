export const getUser = () => {
  try { return JSON.parse(localStorage.getItem("user") || "null"); }
  catch { return null; }
};
export const setUser = (u) => localStorage.setItem("user", JSON.stringify(u));
export const clearUser = () => localStorage.removeItem("user");