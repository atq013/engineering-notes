import { parseArticle, qualityIssues, topicDuplicate } from './policy.mjs';
import { hash } from './local-policy.mjs';

export function verifyQueuedArticle({ name, markdown }, published) {
  if (markdown.length > 60000) throw new Error('Queued article exceeds the size limit');
  const article = parseArticle(markdown);
  const { slug, title, attribution } = article.data;
  const issues = qualityIssues(article);
  if (issues.length) throw new Error(issues.join('; '));
  if (name !== `${slug}.md`) throw new Error('Queue filename does not match slug');
  const duplicate = topicDuplicate(article, published.map(record => record.article));
  if (duplicate) throw new Error(duplicate);
  return {
    kind: 'new', slug, title, attribution, path: name, baseSha256: null,
    markdown, sha256: hash(markdown),
    rationale: 'Publish the existing Markdown draft from the repository editorial queue.',
    article,
  };
}
