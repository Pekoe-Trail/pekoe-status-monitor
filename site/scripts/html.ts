/** Markup that is safe to put in a page: written by a template here, never by the API. */
export class Html {
  /**
   * Wraps finished markup.
   *
   * @param markup The markup.
   */
  constructor(readonly markup: string) {}
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * Turns a template value into markup: text is escaped, nested templates are kept, lists are
 * joined, and null, undefined and false are left out.
 *
 * @param value The value.
 * @returns The markup.
 */
function toMarkup(value: unknown): string {
  if (value instanceof Html) return value.markup;
  if (Array.isArray(value)) return value.map(toMarkup).join('');
  if (value === null || value === undefined || value === false) return '';
  return String(value).replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

/**
 * Builds markup from a template, escaping every value put into it. Attribute values must be
 * quoted in the template.
 *
 * @param strings The template's own text.
 * @param values The values put into it.
 * @returns The markup.
 */
export const html = (strings: TemplateStringsArray, ...values: unknown[]) =>
  new Html(strings.reduce((markup, text, i) => markup + toMarkup(values[i - 1]) + text));

/**
 * Replaces an element's content.
 *
 * @param element The element.
 * @param content The new content.
 */
export function render(element: Element, content: Html): void {
  element.innerHTML = content.markup;
}
