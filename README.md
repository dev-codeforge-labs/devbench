# DevBench

DevBench is a browser-based toolbox for developers.

Use Node.js 26. Node.js 24.15 or later in the 24.x line is also supported.

```sh
npm ci
npm start
npm run test:ci
npm run test:coverage
npm run lint
npm run build
```

Open the development server at `http://localhost:4200`. The production build is written to
`dist/devbench/browser`. See [the specification](docs/specs/SPEC.md) for the application design.
