# Adding a tool

1. Create `src/app/tools/<id>/` using a unique kebab-case route ID.
2. Export a named `ToolDefinition` from `tool.ts`. Choose a category, a Material Symbols icon name, English search keywords, a sensitivity flag, and the payload kinds the tool accepts and produces. The types live in `src/app/core/registry/tool-definition.ts`.
3. Implement the standalone component and return its class from `loadComponent` using a dynamic `import()`. Keep any parsing in worker-safe TypeScript under `engine/`. For tools with a detector, follow the paste detection rules below.
4. Include `i18n/{en,es,fr,de,it,pt}.json` in the tool folder. Put the catalogue title in `title` and include the remaining UI and detector strings in each language. Implement `loadTranslations(lang)` with a dynamic JSON import as in the decoder. Register `provideTranslocoScope('<id>')` in the tool component and use keys such as `'<id>.title'` with `TranslocoPipe`.
5. Add one named re-export to `src/app/core/registry/tools.ts`. For example, a tool with the ID `text-count` would add the following line.

   ```ts
   export { textCount } from '../../tools/text-count/tool';
   ```

The registry supplies both the catalogue entry and the route at `#/tools/<id>`. Open the home page to check search by title and keyword, then follow the card and reload the tool URL.

## Paste detection

The optional `detect` function in `tool.ts` runs eagerly on the first 64 KiB of input
measured in UTF-8. Keep it pure, synchronous, dependency-free and under 5 ms
at that size. Use cheap prefix or format checks with bounded work. Return
`null` for no match, or return your tool ID, a confidence from 0 to 1, and a
reason key scoped to your tool (for example `decoder.matchBase64`). Add the reason
to all six tool translation files.

In the routed component's constructor, call
`inject(PendingInputService).consume('<id>')` and pass the result to the
normal input handler if it is defined. The service delivers the full text
once, in memory.

## Tool chaining

Declare each transferable output kind in `produces`. Add
`<app-send-to-menu [value]="output" kind="json" />` next to that output's
actions and import `SendToMenu` in the tool component. The default kind is
`text`. For a shortened preview, bind the full text or its text Blob. Bind
the same redacted output users can otherwise copy or download.

## Shareable state

To enable the **Share link** action in `ToolPage`, inject `ToolStateService` in the
routed tool's constructor and call `register({ getState, setState })`. Return a
JSON-serializable snapshot of the input and options from `getState`. Validate the
decoded value in `setState` before updating signals or running the tool. Throw if
the shape is invalid so the page can explain that restoration failed.

## Reference tool

The [universal decoder](../src/app/tools/decoder/) demonstrates the complete contract.
Its registry entry imports a small synchronous paste detector. The lazy component
registers shareable text and layer choices, consumes pending input, and dispatches
large files or text to its worker. Both paths use the same DOM-free engine.
Each codec reports a confidence and decodes one layer. The chain keeps binary
data as bytes, limits recursion, and returns a short preview for each step.
See the [decoder browser tests](../e2e/tools/decoder.spec.ts) for the complete flow.
