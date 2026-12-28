export function fitChecklistPreview(
  total: number,
  availableHeight: number,
  itemHeight: number,
  moreHeight: number,
): { visible: number; hidden: number } {
  if (total <= 0) {
    return { visible: 0, hidden: 0 };
  }
  if (itemHeight <= 0 || availableHeight <= 0) {
    return { visible: total, hidden: 0 };
  }
  const fitAll = Math.floor(availableHeight / itemHeight);
  if (total <= fitAll) {
    return { visible: total, hidden: 0 };
  }
  const room = Math.max(0, availableHeight - moreHeight);
  const visible = Math.max(0, Math.min(total - 1, Math.floor(room / itemHeight)));
  return { visible, hidden: total - visible };
}

export function clampLineCount(availableHeight: number, lineHeight: number): number {
  if (availableHeight <= 0 || lineHeight <= 0) {
    return 1;
  }
  return Math.max(1, Math.floor(availableHeight / lineHeight));
}
