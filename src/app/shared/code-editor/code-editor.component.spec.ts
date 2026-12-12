import { TestBed } from '@angular/core/testing';
import { insertNewlineAndIndent } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { describe, expect, it, vi } from 'vitest';
import { CodeEditor } from './code-editor.component';

async function setup(readOnly = false) {
  const fixture = TestBed.createComponent(CodeEditor);
  fixture.componentRef.setInput('label', 'Code input');
  fixture.componentRef.setInput('value', 'a');
  fixture.componentRef.setInput('readOnly', readOnly);
  fixture.detectChanges();

  const editor = await vi.waitFor(() => {
    const element = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.cm-editor');
    expect(element).not.toBeNull();
    return EditorView.findFromDOM(element!)!;
  });
  return { fixture, editor };
}

describe('CodeEditor', () => {
  it('emits value changes', async () => {
    const { fixture, editor } = await setup();
    const handler = vi.fn();
    fixture.componentInstance.valueChange.subscribe(handler);
    expect(insertNewlineAndIndent(editor)).toBe(true);
    expect(handler).toHaveBeenCalledExactlyOnceWith('\na');

    fixture.componentRef.setInput('value', 'new value');
    fixture.detectChanges();
    expect(editor.state.doc.toString()).toBe('new value');
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('respects readonly', async () => {
    const { fixture, editor } = await setup(true);
    const handler = vi.fn();
    fixture.componentInstance.valueChange.subscribe(handler);

    expect(editor.contentDOM.getAttribute('aria-readonly')).toBe('true');
    expect(editor.contentDOM.getAttribute('contenteditable')).toBe('false');
    expect(editor.contentDOM.tabIndex).toBe(0);
    expect(insertNewlineAndIndent(editor)).toBe(false);
    expect(editor.state.doc.toString()).toBe('a');
    expect(handler).not.toHaveBeenCalled();

    fixture.componentRef.setInput('readOnly', false);
    fixture.detectChanges();
    expect(insertNewlineAndIndent(editor)).toBe(true);
  });
});
