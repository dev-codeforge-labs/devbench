import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { expect, it, vi } from 'vitest';
import es from '../../../i18n/es.json';
import { FileDrop, MAX_FILE_BYTES } from './file-drop.component';

it('rejects files over the limit with a translated message', () => {
  TestBed.configureTestingModule({
    imports: [
      TranslocoTestingModule.forRoot({
        langs: { es },
        translocoConfig: { defaultLang: 'es', availableLangs: ['es'] },
        preloadLangs: true,
      }),
    ],
  });
  const fixture = TestBed.createComponent(FileDrop);
  const onFile = vi.fn();
  fixture.componentInstance.fileSelected.subscribe(onFile);
  fixture.detectChanges();

  const host: HTMLElement = fixture.nativeElement;
  const picker = host.querySelector('input')!;
  const oversized = new File([], 'large.txt');
  Object.defineProperty(oversized, 'size', { value: MAX_FILE_BYTES + 1 });
  Object.defineProperty(picker, 'files', { value: [oversized] });
  picker.dispatchEvent(new Event('change'));
  fixture.detectChanges();

  expect(onFile).not.toHaveBeenCalled();
  expect(host.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
    'El archivo supera el límite de 200 MB.',
  );

  const atLimit = new File([], 'limit.txt');
  Object.defineProperty(atLimit, 'size', { value: MAX_FILE_BYTES });
  const drop = new Event('drop', { cancelable: true });
  Object.defineProperty(drop, 'dataTransfer', { value: { files: [atLimit] } });
  host.querySelector('.drop-area')!.dispatchEvent(drop);
  fixture.detectChanges();
  expect(drop.defaultPrevented).toBe(true);
  expect(onFile).toHaveBeenCalledExactlyOnceWith(atLimit);
  expect(host.querySelector('[role="alert"]')).toBeNull();
});
