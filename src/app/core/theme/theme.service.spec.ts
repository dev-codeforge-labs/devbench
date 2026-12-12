import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const scheme = Object.assign(new EventTarget(), { matches: false });

  beforeEach(() => {
    scheme.matches = false;
    localStorage.removeItem('devbench.theme');
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => scheme),
    );
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('devbench.theme');
    vi.unstubAllGlobals();
  });

  it('applies the dark class when mode is dark', () => {
    const theme = TestBed.inject(ThemeService);
    theme.setMode('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    theme.setMode('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('system mode follows media query changes', () => {
    const theme = TestBed.inject(ThemeService);
    expect(theme.mode()).toBe('system');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    scheme.matches = true;
    scheme.dispatchEvent(new Event('change'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    scheme.matches = false;
    scheme.dispatchEvent(new Event('change'));
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    theme.setMode('light');
    scheme.matches = true;
    scheme.dispatchEvent(new Event('change'));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    theme.setMode('system');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('persists the choice', () => {
    TestBed.inject(ThemeService).setMode('dark');
    expect(localStorage.getItem('devbench.theme')).toBe('dark');
    TestBed.resetTestingModule();
    const restarted = TestBed.inject(ThemeService);
    expect(restarted.mode()).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    restarted.setMode('system');
    expect(localStorage.getItem('devbench.theme')).toBe('system');
  });
});
