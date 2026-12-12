# Adding a tool

1. Create `src/app/tools/<id>/` using a unique kebab-case route ID. The Echo demo in `src/app/tools/echo/` is a working example.
2. Export a named `ToolDefinition` from `tool.ts`. Choose a category, a Material Symbols icon name, English search keywords, a sensitivity flag, and the payload kinds the tool accepts and produces. The types live in `src/app/core/registry/tool-definition.ts`.
3. Implement the standalone component and return its class from `loadComponent` using a dynamic `import()`. Keep any parsing in worker-safe TypeScript under `engine/`. An optional synchronous `detect` function may inspect the input prefix and return a detection with a scoped reason key. Keep the definition and detector free of imports of the component and engine.
4. Include `i18n/{en,es,fr,de,it,pt}.json` in the tool folder. Put the catalogue title in `title` and include the remaining UI and detector strings in each language. Implement `loadTranslations(lang)` with a dynamic JSON import as in Echo. Register `provideTranslocoScope('<id>')` in the tool component and use keys such as `'<id>.title'` with `TranslocoPipe`.
5. Add one named re-export to `src/app/core/registry/tools.ts`. For example, a tool with the ID `text-count` would add the following line.

   ```ts
   export { textCount } from '../../tools/text-count/tool';
   ```

The registry supplies both the catalogue entry and the route at `#/tools/<id>`. Open the home page to check search by title and keyword, then follow the card and reload the tool URL.

## Shareable state

To enable the **Share link** action in `ToolPage`, inject `ToolStateService` in the
routed tool's constructor and call `register({ getState, setState })`. Return a
JSON-serializable snapshot of the input and options from `getState`. Validate the
decoded value in `setState` before updating signals or running the tool. Throw if
the shape is invalid so the page can explain that restoration failed.
