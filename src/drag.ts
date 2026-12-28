export function pointFromEvent(event: PointerEvent) {
  return { x: event.clientX, y: event.clientY };
}

export function movedFar(
  start: { x: number; y: number },
  next: { x: number; y: number },
  limit: number,
) {
  return Math.hypot(next.x - start.x, next.y - start.y) > limit;
}

export function attrFromPoint(x: number, y: number, attr: string): string | null {
  const stack = document.elementsFromPoint(x, y);
  for (const node of stack) {
    if (!(node instanceof Element)) {
      continue;
    }
    if (node.closest(".dragging, .card-move, .nav-move, .check-move")) {
      continue;
    }
    const hit = node.closest(`[${attr}]`);
    if (hit instanceof Element && !hit.classList.contains("dragging")) {
      return hit.getAttribute(attr);
    }
  }
  return null;
}

export function moveId(ids: string[], fromId: string, toId: string): string[] {
  if (fromId === toId) {
    return ids;
  }
  const from = ids.indexOf(fromId);
  const to = ids.indexOf(toId);
  if (from < 0 || to < 0) {
    return ids;
  }
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, fromId);
  return next;
}
