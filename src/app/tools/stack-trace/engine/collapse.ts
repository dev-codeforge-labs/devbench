import type { ClassifyFrame } from './classify';
import type { StackFrame } from './parse';

export type FrameRow =
  { kind: 'framework'; frames: StackFrame[] } | { kind: 'user' | 'other'; frame: StackFrame };

export function collapseFrames(frames: readonly StackFrame[], classify: ClassifyFrame): FrameRow[] {
  const rows: FrameRow[] = [];
  for (const frame of frames) {
    const kind = classify(frame);
    const previous = rows.at(-1);
    if (kind !== 'framework') rows.push({ kind, frame });
    else if (previous?.kind === 'framework') previous.frames.push(frame);
    else rows.push({ kind, frames: [frame] });
  }
  return rows;
}
