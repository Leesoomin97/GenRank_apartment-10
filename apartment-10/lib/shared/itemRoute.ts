export function itemRoute(floor: number, itemId: string) {
  return `/floor/${floor}/${encodeURIComponent(itemId)}`;
}
