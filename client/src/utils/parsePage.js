/** Page number from the address. Anything incorrect becomes the first page. */
export function parsePage(text) {
  return Math.max(1, Number.parseInt(text, 10) || 1);
}
