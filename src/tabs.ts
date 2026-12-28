export interface FlattenTab {
  id: string;
  groupId: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface FlattenGroup {
  id: string;
  sortOrder: number;
}

export function flattenTabOrder(groups: FlattenGroup[], tabs: FlattenTab[]): string[] {
  const groupOrder = new Map(groups.map((group) => [group.id, group.sortOrder]));
  return [...tabs]
    .sort((a, b) => {
      const aGrouped = a.groupId ? 1 : 0;
      const bGrouped = b.groupId ? 1 : 0;
      if (aGrouped !== bGrouped) {
        return aGrouped - bGrouped;
      }
      const aGroup = a.groupId ? (groupOrder.get(a.groupId) ?? 0) : -1;
      const bGroup = b.groupId ? (groupOrder.get(b.groupId) ?? 0) : -1;
      if (aGroup !== bGroup) {
        return aGroup - bGroup;
      }
      return a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt);
    })
    .map((tab) => tab.id);
}
