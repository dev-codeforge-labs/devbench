import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { appConfig } from '../../app.config';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { JavaEscape } from './java-escape.component';

async function open(pending: string) {
  TestBed.configureTestingModule({ providers: [...appConfig.providers, ToolStateService] });
  await TestBed.inject(ApplicationInitStatus).donePromise;
  TestBed.inject(PendingInputService).set('java-escape', pending);
  const fixture = TestBed.createComponent(JavaEscape);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;
  return {
    selected: [...element.querySelectorAll('select')].map((select) => select.value),
    output: element.querySelector('[data-testid="java-escape-output"]')!.textContent,
  };
}

describe('JavaEscape pending input', () => {
  it('decodes pasted Unicode escapes', async () => {
    expect(await open('\\u0048\\u0069')).toEqual({ selected: ['unicode', 'decode'], output: 'Hi' });
  });

  it('keeps the default conversion for other text', async () => {
    expect(await open('say "hi"')).toEqual({
      selected: ['literal', 'encode'],
      output: '"say \\"hi\\""',
    });
  });
});
