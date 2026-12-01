/**
 * 导出工具：一键复制 Markdown / 导出 .md / 导出 Word 兼容 .doc。
 * 全部是浏览器端纯函数，不依赖任何第三方库。
 */

export interface ExportMeta {
  label: string;
  value: string;
}

export function composeMarkdown(input: {
  title: string;
  meta?: ExportMeta[];
  body: string;
}): string {
  const head: string[] = [`# ${input.title}`, ""];
  if (input.meta?.length) {
    for (const item of input.meta) head.push(`- **${item.label}**：${item.value}`);
    head.push("");
  }
  return `${head.join("\n")}${input.body.trim()}\n`;
}

/** 复制到剪贴板，返回是否成功（失败时调用方自己提示） */
export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 落到兜底方案
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([`\ufeff${content}`], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadMarkdown(filename: string, markdown: string): void {
  downloadBlob(filename, markdown, "text/markdown;charset=utf-8");
}

/** -------------------------------------------------------------- */
/** 极简 Markdown → HTML（只为导出 Word 用，不追求完整规范）         */
/** -------------------------------------------------------------- */

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inline(text: string): string {
  return escapeHtml(text)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" />')
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/==([^=]+)==/g, "<mark>$1</mark>");
}

export function markdownToHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let inCode = false;
  let listType: "ul" | "ol" | null = null;
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      out.push(`<p>${inline(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  };
  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\t/g, "  ");

    if (/^```/.test(line.trim())) {
      flushParagraph();
      closeList();
      if (!inCode) out.push("<pre>");
      else out.push("</pre>");
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      out.push(`${escapeHtml(rawLine)}\n`);
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      closeList();
      continue;
    }
    const image = line.trim().match(/^!\[([^\]]*)\]\((\S+?)\)$/);
    if (image) {
      flushParagraph();
      closeList();
      const alt = image[1].trim();
      out.push(
        `<figure><img src="${escapeHtml(image[2])}" alt="${escapeHtml(alt || "图片")}" loading="lazy" decoding="async" />` +
          (alt ? `<figcaption>${escapeHtml(alt)}</figcaption>` : "") +
          "</figure>",
      );
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      closeList();
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      flushParagraph();
      closeList();
      out.push("<hr />");
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushParagraph();
      closeList();
      out.push(`<blockquote>${inline(line.replace(/^>\s?/, ""))}</blockquote>`);
      continue;
    }
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    if (ul) {
      flushParagraph();
      if (listType !== "ul") {
        closeList();
        out.push("<ul>");
        listType = "ul";
      }
      out.push(`<li>${inline(ul[1])}</li>`);
      continue;
    }
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ol) {
      flushParagraph();
      if (listType !== "ol") {
        closeList();
        out.push("<ol>");
        listType = "ol";
      }
      out.push(`<li>${inline(ol[1])}</li>`);
      continue;
    }
    paragraph.push(line.trim());
  }
  flushParagraph();
  closeList();
  if (inCode) out.push("</pre>");
  return out.join("\n");
}

/** 导出 Word 兼容 .doc（HTML 单文件，Word / WPS / Pages 均可打开） */
export function buildWordHtml(title: string, markdown: string): string {
  const body = markdownToHtml(markdown);
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page WordSection1 { size: 595.3pt 841.9pt; margin: 56.7pt 56.7pt 56.7pt 56.7pt; }
div.WordSection1 { page: WordSection1; }
body { font-family: "Microsoft YaHei", "PingFang SC", SimSun, serif; font-size: 11pt; line-height: 1.7; color: #1f2328; }
h1 { font-size: 20pt; margin: 0 0 8pt; }
h2 { font-size: 15pt; margin: 16pt 0 6pt; }
h3 { font-size: 12.5pt; margin: 12pt 0 4pt; }
p { margin: 0 0 8pt; }
code { font-family: Consolas, "Courier New", monospace; background: #f2f3f5; padding: 0 2pt; }
pre { font-family: Consolas, "Courier New", monospace; background: #f6f7f8; padding: 6pt; }
blockquote { margin: 0 0 8pt; padding: 4pt 8pt; border-left: 2pt solid #d0d7de; color: #57606a; }
ul, ol { margin: 0 0 8pt 18pt; }
hr { border: none; border-top: 0.75pt solid #d0d7de; margin: 12pt 0; }
table { border-collapse: collapse; }
img { max-width: 100%; height: auto; }
figure { margin: 0 0 10pt; text-align: center; }
figcaption { font-size: 9pt; color: #57606a; }
</style>
</head>
<body>
<div class="WordSection1">
${body}
</div>
</body>
</html>`;
}

export function downloadWord(filename: string, title: string, markdown: string): void {
  downloadBlob(filename, buildWordHtml(title, markdown), "application/msword;charset=utf-8");
}

/** 给文件名加日期前缀，避免重复覆盖 */
export function datedFileName(base: string, ext: string, date = new Date()): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  const safe = base.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 60) || "export";
  return `${y}${m}${d}-${safe}.${ext}`;
}
