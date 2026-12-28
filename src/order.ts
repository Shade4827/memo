export function applySubsetOrder(allIds: string[], subsetIds: string[]): string[] {
  const present = new Set(allIds);
  const wanted = subsetIds.filter(
    (id, index) => present.has(id) && subsetIds.indexOf(id) === index,
  );
  const moving = new Set(wanted);
  const queue = [...wanted];
  return allIds.map((id) => (moving.has(id) ? (queue.shift() ?? id) : id));
}
