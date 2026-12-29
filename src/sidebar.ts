export const SIDEBAR_COLLAPSED_KEY = "memo.sidebarCollapsed";

export function readSidebarCollapsed(storage: Pick<Storage, "getItem"> = localStorage): boolean {
  try {
    return storage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeSidebarCollapsed(
  collapsed: boolean,
  storage: Pick<Storage, "setItem"> = localStorage,
): void {
  try {
    storage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0");
  } catch {
    // Private mode and quota errors should not break the layout.
  }
}
