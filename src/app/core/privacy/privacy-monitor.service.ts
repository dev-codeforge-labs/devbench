import { computed, DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PrivacyMonitor {
  private readonly violations = signal(0);
  private readonly crossOriginResources = signal(0);

  readonly violationCount = this.violations.asReadonly();
  readonly crossOriginCount = this.crossOriginResources.asReadonly();
  readonly hasAlerts = computed(() => this.violationCount() > 0 || this.crossOriginCount() > 0);

  constructor() {
    const document = inject(DOCUMENT);
    const destroyRef = inject(DestroyRef);
    const recordViolation = () => this.violations.update((count) => count + 1);
    document.addEventListener('securitypolicyviolation', recordViolation);
    destroyRef.onDestroy(() =>
      document.removeEventListener('securitypolicyviolation', recordViolation),
    );

    const origin = document.location?.origin;
    if (!origin || typeof PerformanceObserver === 'undefined') return;

    const observer = new PerformanceObserver((entries) => {
      const crossOriginCount = entries.getEntries().filter((entry) => {
        const url = URL.parse(entry.name);
        return url && url.origin !== origin;
      }).length;
      this.crossOriginResources.update((count) => count + crossOriginCount);
    });
    observer.observe({ type: 'resource', buffered: true });
    destroyRef.onDestroy(() => observer.disconnect());
  }
}
