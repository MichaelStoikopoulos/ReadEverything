import type { Book } from "../shared.js";

type Source = Pick<Book, "name" | "customTitle">;

// Only treat a trailing group name as release information when it follows
// an explicit file/edition tag. A hyphen alone can introduce a real subtitle.
function stripReleaseTags(name: string) {
  const withoutGroup = name.replace(
    /([ .](?:cb[zrt7]|pdf|epub|ebook|digital|retail))-[\p{L}\p{N}+.-]+$/iu,
    "$1",
  );
  return withoutGroup.replace(
    /(?:[ .]+(?:cb[zrt7]|pdf|epub|ebook|digital|retail|scan|french|english|german|spanish|italian|japanese|multi|vostfr))+$/i,
    "",
  );
}

function seriesName(prefix: string) {
  return prefix
    .replace(/\s+-$/, "")
    .replace(/\.(?!\s)/g, (dot, index, text) =>
      /\d/.test(text[index - 1]) && /\d/.test(text[index + 1]) ? dot : " ",
    )
    .trim()
    .replace(/\b[A-Z]{5,}\b/g, (word) => word[0] + word.slice(1).toLowerCase());
}

// Parse only explicit numbering conventions. A bare number may be part
// of the title (e.g. 1984 or Blade Runner 2049), not an issue number.
export function bookTitle({ name, customTitle }: Source) {
  if (customTitle)
    return { title: customTitle, subtitle: "", label: customTitle };
  const clean = name.replace(/_+/g, " ").replace(/\s+/g, " ").trim() || name;
  const match =
    /^(.+?)(?:\s*---+\s*|[ .]*#\s*|[ .]+(issue|vol(?:ume)?|tome|chapter|ch|v|t)\.?\s*)(\d{1,4}(?:\.\d+)?)(?:\s+\(([^()]+)\))?$/i.exec(
      stripReleaseTags(clean),
    );
  if (!match) return { title: clean, subtitle: "", label: clean };
  const [, prefix, kind, number, note] = match;
  // A leading year and sequence number are common in event reading orders.
  const order = /^((?:19|20)\d{2}) \d{1,4}\s*---+\s*(.+)$/.exec(prefix);
  const title = seriesName(order?.[2] ?? prefix);
  if (!title) return { title: clean, subtitle: "", label: clean };
  const type = kind?.toLowerCase();
  const unit = type?.startsWith("t")
    ? "Tome"
    : type?.startsWith("v")
      ? "Volume"
      : type?.startsWith("ch")
        ? "Chapter"
        : "Issue";
  const sequence = unit + " " + number;
  return {
    title,
    subtitle: [sequence, note, order?.[1]].filter(Boolean).join(" · "),
    label: title + " · " + sequence,
  };
}
