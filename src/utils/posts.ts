import { getCollection, type CollectionEntry } from 'astro:content';

export type PostEntry = CollectionEntry<'posts'>;

const EMOJI_MAP: Record<string, string> = {
  ':joy:': '😂',
  ':smile:': '😄',
  ':heart:': '❤️',
  ':thumbsup:': '👍',
};

/** 获取所有已发布文章（过滤草稿），默认按日期降序排列 */
export async function getPublishedPosts(): Promise<PostEntry[]> {
  const posts = await getCollection('posts', ({ data }) => !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** 替换常见 Emoji 短代码 */
function replaceEmojis(text: string): string {
  let out = text;
  for (const [code, emoji] of Object.entries(EMOJI_MAP)) {
    out = out.replaceAll(code, emoji);
  }
  return out;
}

/** 清理 Markdown 标记（保留正文与表格文字，用于字数估算） */
export function stripMarkdown(raw: string): string {
  const text = raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/~~([^~]*)~~/g, '$1')
    .replace(/^\s*:?-{2,}:?(?:\s*\|\s*:?-{2,}:?)*\s*$/gm, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/\|:?[-]+:?/g, ' ')
    .replace(/(?:\s*:\s*){2,}/g, ' ')
    .replace(/[*_~|#>`-]/g, ' ');

  return replaceEmojis(text).replace(/\s+/g, ' ').trim();
}

/** 清理 Markdown 标记以生成干净的正文摘要（剥离表格、代码块、标题行等） */
export function stripMarkdownForExcerpt(raw: string): string {
  const base = raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/~~([^~]*)~~/g, '$1');

  const withoutTablesAndHeadings = base
    .replace(/^\s*\|.*$/gm, ' ')
    .replace(/^\s*:?-{2,}:?(?:\s*\|\s*:?-{2,}:?)*\s*$/gm, ' ')
    .replace(/^\s*[-*_]{3,}\s*$/gm, ' ')
    .replace(/^#{1,6}\s+.*$/gm, ' ')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/(?:\s*:\s*){2,}/g, ' ')
    .replace(/[*_~|#>`]/g, ' ');

  const cleaned = replaceEmojis(withoutTablesAndHeadings).replace(/\s+/g, ' ').trim();
  if (cleaned) return cleaned;

  // 回退：全文仅包含标题/表格时，保留非分隔线文本但彻底剥离表格与标记残渣
  const fallback = base
    .replace(/^\s*:?-{2,}:?(?:\s*\|\s*:?-{2,}:?)*\s*$/gm, ' ')
    .replace(/^\s*[-*_]{3,}\s*$/gm, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/\|:?[-]+:?/g, ' ')
    .replace(/(?:\s*:\s*){2,}/g, ' ')
    .replace(/[*_~|#>`]/g, ' ');

  return replaceEmojis(fallback).replace(/\s+/g, ' ').trim();
}

/** 获取文章摘要，优先使用 frontmatter 的 description */
export function excerptOf(post: PostEntry, maxLength = 72): string {
  if (post.data.description) return post.data.description;
  const plain = stripMarkdownForExcerpt(post.body ?? '');
  if (plain.length <= maxLength) return plain;
  return plain.slice(0, maxLength).trimEnd() + '…';
}

/** 生成安全且确定性的 CSS view-transition-name（custom-ident） */
export function postTransitionName(id: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `post-title-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/** 估算真实可读字数（CJK 字符 + 英文/数字单词） */
export function wordCountOf(body: string | undefined): number {
  const plain = stripMarkdown(body ?? '');
  const cjk = (plain.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g) || []).length;
  const nonCjkWords = (
    plain
      .replace(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g, ' ')
      .match(/[A-Za-z0-9_]+/g) || []
  ).length;
  return cjk + nonCjkWords;
}

/** 估算阅读分钟数 */
export function readingMinutesOf(body: string | undefined): number {
  return Math.max(1, Math.ceil(wordCountOf(body) / 250));
}

/** 提取系列文章分组名，兼容数字尾缀与中文括号序号 */
export function seriesBase(post: PostEntry): string {
  if (post.data.series) return post.data.series.trim();
  return post.data.title
    .replace(/[（(][一二三四五六七八九十百\d]+[）)]\s*$/, '')
    .replace(/[\s\d]*$/, '')
    .trim();
}
