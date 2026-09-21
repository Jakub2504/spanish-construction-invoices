// @ts-check

/**
 * @param {unknown} value
 * @param {string} path
 * @returns {string | null}
 */
function notAnObject(value, path) {
  const isObject = typeof value === "object" && value !== null && !Array.isArray(value);
  return isObject ? null : `${path} should be an object`;
}

/**
 * The first problem in a list that may be left out, or in one of its entries.
 * @param {unknown} list
 * @param {string} path
 * @param {(entry: any, path: string) => string | null} entryProblem
 * @returns {string | null}
 */
function listProblem(list, path, entryProblem) {
  if (list === undefined) {
    return null;
  }
  if (!Array.isArray(list)) {
    return `${path} should be a list`;
  }
  for (const [index, entry] of list.entries()) {
    const problem = entryProblem(entry, `${path}[${index}]`);
    if (problem !== null) {
      return problem;
    }
  }
  return null;
}

/**
 * @param {any} owner a line or a discount, already known to be an object
 * @param {string} path
 * @returns {string | null}
 */
function taxesProblem(owner, path) {
  return listProblem(owner.taxes, `${path}.taxes`, notAnObject);
}

/**
 * Where a document stops having the shape of a built GOBL invoice, or null. It looks only at
 * what the checker walks through: the objects and lists it opens, and the note text it reads.
 * Values it only compares, such as a tax rate or a meta value, can be anything. GOBL always
 * builds this shape, so the rules do not guard every step, and the command turns away a
 * document without it. GOBL always adds `totals` when it builds an invoice, so a document
 * without them has not been built, and its line totals cannot be trusted.
 * @param {unknown} document
 * @returns {string | null} for example "$.lines[0].item should be an object"
 */
export function shapeProblem(document) {
  const topProblem = notAnObject(document, "$");
  if (topProblem !== null) {
    return topProblem;
  }
  const invoice = /** @type {any} */ (document);
  if (invoice.totals === undefined) {
    return "$.totals is missing (build the invoice with GOBL first)";
  }
  return (
    notAnObject(invoice.totals, "$.totals") ??
    (invoice.meta === undefined ? null : notAnObject(invoice.meta, "$.meta")) ??
    listProblem(
      invoice.lines,
      "$.lines",
      (line, path) =>
        notAnObject(line, path) ??
        notAnObject(line.item, `${path}.item`) ??
        (line.item.meta === undefined ? null : notAnObject(line.item.meta, `${path}.item.meta`)) ??
        taxesProblem(line, path),
    ) ??
    listProblem(
      invoice.discounts,
      "$.discounts",
      (discount, path) => notAnObject(discount, path) ?? taxesProblem(discount, path),
    ) ??
    listProblem(invoice.charges, "$.charges", () => null) ??
    listProblem(
      invoice.notes,
      "$.notes",
      (note, path) =>
        notAnObject(note, path) ??
        (typeof note.text === "string" ? null : `${path}.text should be text`),
    )
  );
}
