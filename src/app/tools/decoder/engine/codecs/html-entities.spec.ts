import { describe, expect, it } from 'vitest';
import { htmlEntities } from './html-entities';
describe('html entities', () => {
  it('decodes named and numeric entities', () => {
    const input = '&lt;&amp;&quot;&eacute;&NotEqualTilde; &#65; &#x1F680; &unknown; &#0;';
    expect(htmlEntities.detect(input)).toBeGreaterThan(0.5);
    expect(htmlEntities.decode(input)).toBe('<&"é≂̸ A 🚀 &unknown; �');
    expect(htmlEntities.detect('&unknown;')).toBe(0);
  });
});
