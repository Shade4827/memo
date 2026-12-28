import type { Snapshot } from "./types";

async function request(path: string, init?: RequestInit): Promise<Snapshot> {
  const response = await fetch(path, {
    credentials: "same-origin",
    ...init,
    headers: {
      "content-type": "application/json",
      ...init?.headers,
    },
  });
  const payload = (await response.json().catch(() => ({}))) as Snapshot & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || `リクエストに失敗しました (${response.status})`);
  }
  return payload;
}

export const api = {
  snapshot: () => request("/api/snapshot"),
  createTab: (name: string) =>
    request("/api/tabs", { method: "POST", body: JSON.stringify({ name }) }),
  updateTab: (id: string, patch: { name?: string }) =>
    request(`/api/tabs/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteTab: (id: string) => request(`/api/tabs/${id}`, { method: "DELETE" }),
  reorderTabs: (ids: string[]) =>
    request("/api/tabs/order", { method: "PUT", body: JSON.stringify({ ids }) }),
  reorderMemos: (ids: string[]) =>
    request("/api/memos/order", { method: "PUT", body: JSON.stringify({ ids }) }),
  createMemo: (input: Record<string, unknown>) =>
    request("/api/memos", { method: "POST", body: JSON.stringify(input) }),
  updateMemo: (id: string, patch: Record<string, unknown>) =>
    request(`/api/memos/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  duplicateMemo: (id: string) => request(`/api/memos/${id}/duplicate`, { method: "POST" }),
  archiveMemo: (id: string) => request(`/api/memos/${id}/archive`, { method: "POST" }),
  unarchiveMemo: (id: string) => request(`/api/memos/${id}/unarchive`, { method: "POST" }),
  trashMemo: (id: string) => request(`/api/memos/${id}/trash`, { method: "POST" }),
  restoreMemo: (id: string) => request(`/api/memos/${id}/restore`, { method: "POST" }),
  deleteMemo: (id: string) => request(`/api/memos/${id}`, { method: "DELETE" }),
};
