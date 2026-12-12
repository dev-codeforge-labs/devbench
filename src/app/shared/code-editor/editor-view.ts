import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { java } from '@codemirror/lang-java';
import { json } from '@codemirror/lang-json';
import { sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';
import { yaml } from '@codemirror/lang-yaml';
import { defaultHighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { properties } from '@codemirror/legacy-modes/mode/properties';
import {
  Annotation,
  Compartment,
  EditorState,
  Transaction,
  type Extension,
} from '@codemirror/state';
import { oneDarkHighlightStyle } from '@codemirror/theme-one-dark';
import { EditorView, keymap } from '@codemirror/view';

export type CodeEditorLanguage = 'json' | 'yaml' | 'sql' | 'java' | 'properties' | 'xml' | 'text';

export interface EditorOptions {
  value: string;
  label: string;
  language: CodeEditorLanguage;
  readOnly: boolean;
  lineWrapping: boolean;
  dark: boolean;
}

const languages: Record<CodeEditorLanguage, () => Extension> = {
  json,
  yaml,
  sql,
  java,
  xml,
  properties: () => StreamLanguage.define(properties),
  text: () => [],
};

const surface = EditorView.theme({
  '&': {
    color: 'var(--mat-sys-on-surface)',
    backgroundColor: 'var(--mat-sys-surface)',
    border: '1px solid var(--mat-sys-outline)',
    borderRadius: '0.375rem',
  },
  '&.cm-focused': { outline: '2px solid var(--mat-sys-primary)', outlineOffset: '2px' },
  '.cm-content': { minHeight: '7rem', caretColor: 'var(--mat-sys-on-surface)' },
  '.cm-scroller': { maxHeight: '60vh' },
});

const lightTheme = syntaxHighlighting(defaultHighlightStyle);
const darkTheme = [EditorView.theme({}, { dark: true }), syntaxHighlighting(oneDarkHighlightStyle)];

function editability(readOnly: boolean): Extension {
  return [EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)];
}

function accessibility(label: string): Extension {
  return EditorView.contentAttributes.of({ 'aria-label': label, tabindex: '0' });
}

const externalChange = Annotation.define<boolean>();

export function createEditor(
  parent: HTMLElement,
  options: EditorOptions,
  onChange: (value: string) => void,
) {
  const language = new Compartment();
  const editable = new Compartment();
  const wrapping = new Compartment();
  const attributes = new Compartment();
  const colorScheme = new Compartment();
  let displayedValue = options.value;
  const view = new EditorView({
    parent,
    doc: options.value,
    extensions: [
      surface,
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap]),
      colorScheme.of(options.dark ? darkTheme : lightTheme),
      language.of(languages[options.language]()),
      editable.of(editability(options.readOnly)),
      wrapping.of(options.lineWrapping ? EditorView.lineWrapping : []),
      attributes.of(accessibility(options.label)),
      EditorView.updateListener.of((update) => {
        if (
          update.docChanged &&
          update.transactions.some(
            (transaction) => transaction.docChanged && !transaction.annotation(externalChange),
          )
        ) {
          displayedValue = update.state.doc.toString();
          onChange(displayedValue);
        }
      }),
    ],
  });

  return {
    update(next: EditorOptions): void {
      const effects = [];
      if (next.dark !== options.dark)
        effects.push(colorScheme.reconfigure(next.dark ? darkTheme : lightTheme));
      if (next.language !== options.language)
        effects.push(language.reconfigure(languages[next.language]()));
      if (next.readOnly !== options.readOnly)
        effects.push(editable.reconfigure(editability(next.readOnly)));
      if (next.lineWrapping !== options.lineWrapping) {
        effects.push(wrapping.reconfigure(next.lineWrapping ? EditorView.lineWrapping : []));
      }
      if (next.label !== options.label)
        effects.push(attributes.reconfigure(accessibility(next.label)));

      const { state } = view;
      const doc = next.value === displayedValue ? undefined : state.toText(next.value);
      const changes =
        !doc || state.doc.eq(doc) ? undefined : { from: 0, to: state.doc.length, insert: doc };
      if (changes || effects.length) {
        view.dispatch({
          effects,
          changes,
          annotations: [externalChange.of(true), Transaction.addToHistory.of(false)],
        });
      }
      displayedValue = next.value;
      options = next;
    },
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}
