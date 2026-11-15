import { XMLParser } from "fast-xml-parser";

/**
 * PubMed efetch XML parser (port of _mcp/ncbi/xml_parser.py).
 *
 * The document is parsed in order-preserving mode, so text around inline markup
 * (e.g. "Effect of <i>DNA</i> repair") keeps its order and spacing.
 */

export type Paper = {
  pmid: string;
  pmcId: string | null;
  title: string;
  authors: string[];
  abstract: string | null;
  journal: string | null;
  publicationDate: string | null;
  doi: string | null;
  sourceLink: string;
  pdfLink: string | null;
};

type Element = { name: string; attrs: Record<string, string>; kids: Tree[] };
type Tree = { text: string } | Element;

const isElement = (n: Tree): n is Element => "name" in n;

const PUBMED_URL = "https://pubmed.ncbi.nlm.nih.gov";

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
});

/** Converts fast-xml-parser's ordered output into a simple element/text tree. */
function toTree(items: unknown): Tree[] {
  if (!Array.isArray(items)) return [];
  const out: Tree[] = [];
  for (const item of items as Record<string, unknown>[]) {
    const key = Object.keys(item).find((k) => k !== ":@");
    if (key === undefined) continue;
    if (key === "#text") {
      out.push({ text: String(item["#text"]) });
      continue;
    }
    const attrs: Record<string, string> = {};
    const raw = item[":@"] as Record<string, unknown> | undefined;
    for (const [k, v] of Object.entries(raw ?? {})) attrs[k.replace(/^@_/, "")] = String(v);
    out.push({ name: key, attrs, kids: toTree(item[key]) });
  }
  return out;
}

/** Raw text in document order, keeping the spaces next to inline markup. */
function rawText(node: Tree): string {
  return isElement(node) ? node.kids.map(rawText).join("") : node.text;
}

/** Text of a node including inline markup. Whitespace is collapsed and trimmed once, at the end. */
function textOf(node: Tree | undefined): string {
  return node ? rawText(node).replace(/\s+/g, " ").trim() : "";
}

/** Direct child elements with this name. */
function children(node: Element | undefined, name: string): Element[] {
  return (node?.kids ?? []).filter((k): k is Element => isElement(k) && k.name === name);
}

/** First direct child element with this name. */
function child(node: Element | undefined, name: string): Element | undefined {
  return children(node, name)[0];
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function monthNumber(value: string): number {
  if (/^\d+$/.test(value)) return Math.min(Math.max(Number(value), 1), 12);
  const idx = MONTHS.indexOf(value.slice(0, 3).toLowerCase());
  return idx >= 0 ? idx + 1 : 1;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Publication date as YYYY-MM-DD. A missing month or day defaults to 01. */
function publicationDate(article: Element): string | null {
  const pubDate = child(child(child(article, "Journal"), "JournalIssue"), "PubDate");
  if (!pubDate) return null;

  const year = textOf(child(pubDate, "Year"));
  if (!year) {
    const medline = textOf(child(pubDate, "MedlineDate")).slice(0, 4);
    return /^\d{4}$/.test(medline) ? `${medline}-01-01` : null;
  }
  const month = monthNumber(textOf(child(pubDate, "Month")) || "1");
  const dayText = textOf(child(pubDate, "Day"));
  const day = /^\d+$/.test(dayText) ? Number(dayText) : 1;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** Abstract text. Structured sections keep their labels. */
function abstractText(article: Element): string | null {
  const parts: string[] = [];
  for (const node of children(child(article, "Abstract"), "AbstractText")) {
    const text = textOf(node);
    if (!text) continue;
    const label = node.attrs.Label;
    parts.push(label ? `${label}: ${text}` : text);
  }
  return parts.length ? parts.join("\n") : null;
}

/** Author names as "Last First". Collective names are kept as they are. */
function authors(article: Element): string[] {
  const names: string[] = [];
  for (const author of children(child(article, "AuthorList"), "Author")) {
    const last = textOf(child(author, "LastName"));
    if (last) {
      names.push(`${last} ${textOf(child(author, "ForeName"))}`.trim());
    } else {
      const collective = textOf(child(author, "CollectiveName"));
      if (collective) names.push(collective);
    }
  }
  return names;
}

/**
 * Parse an efetch PubMed XML document into papers keyed by PMID.
 * Returns an empty map for an empty or unrecognised document.
 */
export function parsePubmedXml(xml: string): Map<string, Paper> {
  const papers = new Map<string, Paper>();
  const root = toTree(parser.parse(xml)).find(
    (n): n is Element => isElement(n) && n.name === "PubmedArticleSet",
  );
  if (!root) return papers;

  for (const entry of children(root, "PubmedArticle")) {
    const citation = child(entry, "MedlineCitation");
    const article = child(citation, "Article");
    const pmid = textOf(child(citation, "PMID"));
    if (!pmid || !article) continue;

    const ids = new Map<string, string>();
    for (const id of children(child(child(entry, "PubmedData"), "ArticleIdList"), "ArticleId")) {
      const type = (id.attrs.IdType ?? "").toLowerCase();
      if (type) ids.set(type, textOf(id));
    }

    const pmcId = ids.get("pmc") || null;
    papers.set(pmid, {
      pmid,
      pmcId,
      title: textOf(child(article, "ArticleTitle")),
      authors: authors(article),
      abstract: abstractText(article),
      journal: textOf(child(child(article, "Journal"), "Title")) || null,
      publicationDate: publicationDate(article),
      doi: ids.get("doi") || null,
      sourceLink: `${PUBMED_URL}/${pmid}/`,
      pdfLink: pmcId ? `https://europepmc.org/api/getPdf?pmcid=${pmcId}` : null,
    });
  }
  return papers;
}
