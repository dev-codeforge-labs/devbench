import { describe, expect, it } from 'vitest';
import { detectHeaders } from './headers.detector';

describe('header paste detector', () => {
  it('requires several fields including a recognized response header', () => {
    expect(
      detectHeaders('HTTP/2 200\nContent-Type: text/html\nVary: Origin\nServer: example'),
    ).toMatchObject({ toolId: 'headers', reasonKey: 'headers.match' });
    expect(detectHeaders('color: red\nfont-size: 15px\nbackground: white')).toBeNull();
    expect(detectHeaders('Content-Type: text/html\nServer: example')).toBeNull();
  });
});
