export function normalizeWhitespace(str: string) {
  return str.trim().replace(/\s+/g, " ");
}

export function removeDiacritics(str: string) {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function toSnakeCase(str: string) {
  return normalizeWhitespace(removeDiacritics(str))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}
