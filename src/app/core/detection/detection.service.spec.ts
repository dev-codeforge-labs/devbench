import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decoder } from '../../tools/decoder/tool';
import type { ToolDefinition } from '../registry/tool-definition';
import { TOOL_DEFINITIONS } from '../registry/tool-registry.service';
import { DetectionService } from './detection.service';

function detector(id: string, confidence: number): ToolDefinition {
  return {
    ...decoder,
    id,
    detect: vi.fn(() => ({ toolId: id, confidence, reasonKey: `${id}.match` })),
  };
}

function service(...tools: ToolDefinition[]): DetectionService {
  TestBed.configureTestingModule({
    providers: [{ provide: TOOL_DEFINITIONS, useValue: tools }],
  });
  return TestBed.inject(DetectionService);
}

describe('DetectionService', () => {
  afterEach(() => vi.restoreAllMocks());

  it('ranks by confidence then registry order', () => {
    const tools = [
      detector('low', 0.1),
      detector('first-tie', 0.7),
      detector('top', 1),
      detector('second-tie', 0.7),
      detector('middle', 0.8),
      detector('last', 0.6),
    ];
    expect(
      service(...tools)
        .detect('input')
        .map((match) => match.toolId),
    ).toEqual(['top', 'middle', 'first-tie', 'second-tie', 'last']);
    for (const tool of tools) expect(tool.detect).toHaveBeenCalledExactlyOnceWith('input');
  });

  it('isolates throwing detectors', () => {
    const broken: ToolDefinition = {
      ...decoder,
      id: 'broken',
      detect: () => {
        throw new Error('Detector failed');
      },
    };
    expect(service(broken, decoder).detect(btoa('sample input'))).toEqual([
      { toolId: 'decoder', confidence: 0.94, reasonKey: 'decoder.matchBase64' },
    ]);
  });

  it('only passes the first 64 KB', () => {
    const tool = detector('sample', 0.5);
    const detection = service(tool);
    const limit = 64 * 1024;
    const ascii = 'a'.repeat(limit);
    const multibyte = '🔧'.repeat(limit / 4 - 1) + 'abc';

    detection.detect(ascii + 'ignored');
    detection.detect(multibyte + 'éignored');

    expect(tool.detect).toHaveBeenNthCalledWith(1, ascii);
    expect(tool.detect).toHaveBeenNthCalledWith(2, multibyte);
  });

  it('warns in dev mode when a detector takes more than 5 ms', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(0);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const detection = service(detector('slow', 1), detector('within-budget', 0.5));
    now
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(6)
      .mockReturnValueOnce(6)
      .mockReturnValueOnce(11);

    detection.detect('input');

    expect(warn).toHaveBeenCalledExactlyOnceWith('Detector for "slow" exceeded 5 ms.');
  });
});
