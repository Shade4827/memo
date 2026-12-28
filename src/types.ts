export const MEMO_COLORS = [
  "default",
  "coral",
  "peach",
  "sand",
  "mint",
  "fog",
  "storm",
  "dusk",
  "blossom",
  "clay",
  "stone",
] as const;

export type MemoColor = (typeof MEMO_COLORS)[number];

export const COLOR_LABELS: Record<MemoColor, string> = {
  default: "なし",
  coral: "コーラル",
  peach: "ピーチ",
  sand: "サンド",
  mint: "ミント",
  fog: "フォグ",
  storm: "ストーム",
  dusk: "ダスク",
  blossom: "ブロッサム",
  clay: "クレイ",
  stone: "ストーン",
};

export const MEMO_KINDS = ["note", "checklist", "quantity"] as const;

export type MemoKind = (typeof MEMO_KINDS)[number];

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  quantity: number;
}

export interface Tab {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Memo {
  id: string;
  tabId: string | null;
  title: string;
  body: string;
  color: MemoColor;
  kind: MemoKind;
  pinned: boolean;
  archived: boolean;
  trashed: boolean;
  checklist: ChecklistItem[];
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Snapshot {
  tabs: Tab[];
  memos: Memo[];
}

export type ViewId =
  | { kind: "all" }
  | { kind: "tab"; tabId: string }
  | { kind: "archive" }
  | { kind: "trash" };
