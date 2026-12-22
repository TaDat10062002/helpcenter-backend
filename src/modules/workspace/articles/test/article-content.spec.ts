import {
  isArticleContent,
  MAX_CONTENT_BYTES,
  toContent,
} from '../utils/article-content.js';

describe('article content', () => {
  it('turns every line break into LF and keeps other spaces', () => {
    expect(toContent({ value: '  a  \r\n\tb\rc\n\n' })).toBe(
      '  a  \n\tb\nc\n\n',
    );
    expect(toContent({ value: 5 })).toBe(5);
  });

  it('measures UTF-8 bytes, not characters', () => {
    // "ệ" takes three bytes.
    const count = Math.floor(MAX_CONTENT_BYTES / 3);
    const rest = 'a'.repeat(MAX_CONTENT_BYTES - count * 3);
    expect(isArticleContent('ệ'.repeat(count) + rest)).toBe(true);
    expect(isArticleContent('ệ'.repeat(count) + rest + 'a')).toBe(false);
  });

  it.each(['', '# Tiêu đề\n\n| a | b |\n| - | - |'])('accepts %j', (value) => {
    expect(isArticleContent(value)).toBe(true);
  });

  it.each([null, undefined, 1, {}, [], ['a'], 'a\0b'])(
    'rejects %j',
    (value) => {
      expect(isArticleContent(value)).toBe(false);
    },
  );
});
