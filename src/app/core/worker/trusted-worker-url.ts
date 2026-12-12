import type { TrustedScriptURL, TrustedTypesWindow } from 'trusted-types/lib';

// Angular emits worker bundles alongside the entry point, including on Pages subpaths.
function bundledScriptURL(input: string): string {
  const directory = new URL('./', document.baseURI);
  const url = new URL(input, directory);
  if (
    url.origin !== location.origin ||
    !['http:', 'https:'].includes(url.protocol) ||
    !url.href.startsWith(directory.href) ||
    !/^[\w.-]+\.js$/.test(url.href.slice(directory.href.length))
  ) {
    throw new TypeError('Expected a bundled JavaScript file in the application directory');
  }
  return url.href;
}

const { trustedTypes } = window as Window & Pick<TrustedTypesWindow, 'trustedTypes'>;
const policy = trustedTypes?.createPolicy('devbench-worker', {
  createScriptURL: bundledScriptURL,
});

export function trustedWorkerURL(url: URL): TrustedScriptURL | string {
  return policy ? policy.createScriptURL(url.href) : bundledScriptURL(url.href);
}
