import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, data } from "./client";

/* ---------------- player ---------------- */
export const useLevels = () => useQuery({ queryKey: ["levels"], queryFn: () => data(api.get("/levels")) });

export const useLevel = (id) =>
  useQuery({ queryKey: ["levels", String(id)], queryFn: () => data(api.get(`/levels/${encodeURIComponent(id)}`)) });

export function useSubmitAnswer(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (answer) => data(api.post(`/levels/${id}/answer`, { answer })),
    onSuccess: (result) => {
      if (!result.correct) return;
      qc.invalidateQueries({ queryKey: ["levels"] });
      qc.invalidateQueries({ queryKey: ["leaderboard"] });
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["players"] });
    },
  });
}

export function useUnlockHint(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => data(api.post(`/levels/${id}/hint`)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["levels", String(id)] }),
  });
}

export const useLeaderboard = (page, pageSize = 25) =>
  useQuery({
    queryKey: ["leaderboard", page, pageSize],
    queryFn: () => data(api.get("/leaderboard", { params: { page, pageSize } })),
    placeholderData: (prev) => prev,
  });

export const usePlayer = (id) => useQuery({ queryKey: ["players", String(id)], queryFn: () => data(api.get(`/players/${id}`)) });

export const useProfile = () => useQuery({ queryKey: ["profile"], queryFn: () => data(api.get("/profile")) });

/* ---------------- admin ---------------- */
const useAdminMutation = (mutationFn, keys) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => keys.forEach((queryKey) => qc.invalidateQueries({ queryKey })),
  });
};

const LEVEL_KEYS = [["admin", "levels"], ["admin", "stats"], ["levels"], ["leaderboard"], ["players"]];
const USER_KEYS = [["admin", "users"], ["admin", "stats"], ["leaderboard"], ["players"]];

export const useAdminStats = () => useQuery({ queryKey: ["admin", "stats"], queryFn: () => data(api.get("/admin/stats")) });
export const useAdminLevels = () => useQuery({ queryKey: ["admin", "levels"], queryFn: () => data(api.get("/admin/levels")) });
export const useAdminLevel = (id, enabled = true) =>
  useQuery({ queryKey: ["admin", "levels", String(id)], queryFn: () => data(api.get(`/admin/levels/${id}`)), enabled });

export const useSaveLevel = (id) =>
  useAdminMutation((level) => data(id ? api.put(`/admin/levels/${id}`, level) : api.post("/admin/levels", level)), LEVEL_KEYS);
export const useDeleteLevel = () => useAdminMutation((id) => data(api.delete(`/admin/levels/${id}`)), LEVEL_KEYS);
export const useSetPublished = () =>
  useAdminMutation(({ id, published }) => data(api.put(`/admin/levels/${id}/published`, { is_published: published })), LEVEL_KEYS);
export const useReorderLevels = () => useAdminMutation((ids) => data(api.put("/admin/levels/order", { ids })), LEVEL_KEYS);
export const useUploadLevelFile = (id) =>
  useAdminMutation(
    (file) => {
      const form = new FormData();
      form.append("file", file);
      return data(api.post(`/admin/levels/${id}/files`, form));
    },
    [["admin", "levels", String(id)]]
  );
export const useDeleteLevelFile = (id) =>
  useAdminMutation((fileId) => data(api.delete(`/admin/levels/${id}/files/${fileId}`)), [["admin", "levels", String(id)]]);

export const useAdminUsers = () => useQuery({ queryKey: ["admin", "users"], queryFn: () => data(api.get("/admin/users")) });
export const useAdminUser = (id, enabled = true) =>
  useQuery({ queryKey: ["admin", "users", String(id)], queryFn: () => data(api.get(`/admin/users/${id}`)), enabled });
export const useSaveUser = (id) =>
  useAdminMutation((user) => data(id ? api.put(`/admin/users/${id}`, user) : api.post("/admin/users", user)), USER_KEYS);
export const useDeleteUser = () => useAdminMutation((id) => data(api.delete(`/admin/users/${id}`)), USER_KEYS);

export const useAuditLog = (page) =>
  useQuery({
    queryKey: ["admin", "audit", page],
    queryFn: () => data(api.get("/admin/audit", { params: { page, pageSize: 50 } })),
    placeholderData: (prev) => prev,
  });
