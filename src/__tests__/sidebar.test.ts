import { describe, expect, it } from "vite-plus/test";

import { SIDEBAR_COLLAPSED_KEY, readSidebarCollapsed, writeSidebarCollapsed } from "../sidebar";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem(key: string) {
      return Object.hasOwn(data, key) ? data[key]! : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
    data,
  };
}

describe("sidebar preference", () => {
  it("keeps the sidebar open on first use", () => {
    expect(readSidebarCollapsed(memoryStorage())).toBe(false);
  });

  it("restores a collapsed choice and writes the next choice", () => {
    const storage = memoryStorage({ [SIDEBAR_COLLAPSED_KEY]: "1" });
    expect(readSidebarCollapsed(storage)).toBe(true);
    writeSidebarCollapsed(false, storage);
    expect(storage.data[SIDEBAR_COLLAPSED_KEY]).toBe("0");
    expect(readSidebarCollapsed(storage)).toBe(false);
    writeSidebarCollapsed(true, storage);
    expect(readSidebarCollapsed(storage)).toBe(true);
  });
});
