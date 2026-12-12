import { test as base, expect } from '@playwright/test';

interface Violation {
  directive: string;
  blockedURI: string;
  sourceFile: string;
}

interface PrivacyLog {
  violations: Violation[];
  crossOriginRequests: string[];
}

declare global {
  interface Window {
    recordCspViolation: (violation: Violation) => Promise<void>;
  }
}

export const test = base.extend<{ privacy: PrivacyLog }>({
  privacy: [
    async ({ page, context, baseURL }, use) => {
      const origin = new URL(baseURL!).origin;
      const log: PrivacyLog = { violations: [], crossOriginRequests: [] };

      context.on('request', (request) => {
        if (new URL(request.url()).origin !== origin) {
          log.crossOriginRequests.push(request.url());
        }
      });
      await page.exposeFunction('recordCspViolation', (violation: Violation) => {
        log.violations.push(violation);
      });
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          void window.recordCspViolation({
            directive: event.effectiveDirective,
            blockedURI: event.blockedURI,
            sourceFile: event.sourceFile,
          });
        });
      });

      await use(log);
    },
    { auto: true },
  ],
});

export { expect };
