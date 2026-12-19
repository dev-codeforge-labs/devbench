import {
  computed,
  DOCUMENT,
  DestroyRef,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { distinctUntilChanged, map, switchMap } from 'rxjs';
import { ToolRegistry } from '../registry/tool-registry.service';
import { scanSnapshot } from '../secrets/share-scanner';
import { decodeState, encodeState, MAX_SHARE_LENGTH, StateCodecError } from './state-codec';

export interface SecretScanner {
  /** Receives the complete JSON snapshot, including input and options. */
  scan(json: string): readonly { ruleId: string }[];
}

export const SECRET_SCANNER = new InjectionToken<SecretScanner>('Share link secret scanner', {
  providedIn: 'root',
  factory: () => ({ scan: scanSnapshot }),
});

export interface ToolStateRegistration {
  getState(): unknown;
  setState(state: unknown): void;
}

export interface PreparedShare {
  readonly findings: readonly { ruleId: string }[];
  readonly requiresWarning: boolean;
  createLink(): Promise<string>;
}

@Injectable()
export class ToolStateService {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly registry = inject(ToolRegistry);
  private readonly scanner = inject(SECRET_SCANNER);
  private readonly registration = signal<ToolStateRegistration | undefined>(undefined);
  private readonly restoreError = signal(false);

  readonly registered = computed(() => this.registration() !== undefined);
  readonly restorationFailed = this.restoreError.asReadonly();

  /** Call from the routed tool's constructor so restoration follows its lifetime. */
  register(registration: ToolStateRegistration): void {
    const destroyRef = inject(DestroyRef);
    const id = this.route.snapshot.paramMap.get('id');
    this.registration.set(registration);
    this.restoreError.set(false);
    destroyRef.onDestroy(() => {
      if (this.registration() === registration) this.registration.set(undefined);
    });

    this.route.queryParamMap
      .pipe(
        map((params) => (this.route.snapshot.paramMap.get('id') === id ? params.get('s') : null)),
        distinctUntilChanged(),
        switchMap(async (payload) => {
          if (payload === null) return { status: 'absent' } as const;
          try {
            return { status: 'decoded', state: await decodeState(payload) } as const;
          } catch {
            return { status: 'invalid' } as const;
          }
        }),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((result) => {
        if (this.registration() !== registration || this.route.snapshot.paramMap.get('id') !== id) {
          return;
        }
        try {
          if (result.status === 'decoded') registration.setState(result.state);
          this.restoreError.set(result.status === 'invalid');
        } catch {
          this.restoreError.set(true);
        }
      });
  }

  prepareShare(): PreparedShare {
    const id = this.route.snapshot.paramMap.get('id');
    const tool = id === null ? undefined : this.registry.get(id);
    const json = JSON.stringify(this.registration()?.getState());
    if (!tool || json === undefined) throw new StateCodecError('invalid-state');

    const findings = this.scanner.scan(json);
    const url = new URL(this.document.location.href);
    url.search = '';
    return {
      findings,
      requiresWarning: tool.sensitive || findings.length > 0,
      createLink: async () => {
        const payload = await encodeState(json);
        const hashRoute = this.router.createUrlTree(['/tools', tool.id], {
          queryParams: { s: payload },
        });
        url.hash = this.router.serializeUrl(hashRoute);
        if (url.href.length > MAX_SHARE_LENGTH) throw new StateCodecError('too-large');
        return url.href;
      },
    };
  }
}
