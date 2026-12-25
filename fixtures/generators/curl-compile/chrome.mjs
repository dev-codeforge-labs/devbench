import { mkdir, writeFile } from 'node:fs/promises';
import ts from 'typescript';

const revision = '15245625a55babb955e4af601a71e96592d9792b';
const sourceUrl = `https://raw.githubusercontent.com/ChromeDevTools/devtools-frontend/${revision}/front_end/panels/network/NetworkLogView.ts`;
const response = await fetch(sourceUrl);
if (!response.ok) throw new Error(`DevTools source download failed: ${response.status}`);
const source = ts.createSourceFile('NetworkLogView.ts', await response.text(), ts.ScriptTarget.Latest, true);
const view = source.statements.find((node) => ts.isClassDeclaration(node) && node.name?.text === 'NetworkLogView');
const members = ['generateCurlCommand', '#getValidClipboardUrl'].map((name) => {
  const member = view?.members.find((node) => ts.isMethodDeclaration(node) && node.name.getText(source) === name);
  if (!member) throw new Error(`DevTools method missing: ${name}`);
  return member.getText(source);
});
const { outputText } = ts.transpileModule(`class NetworkLogView { ${members.join('\n')} }`, {
  compilerOptions: { target: ts.ScriptTarget.ESNext },
});
const Protocol = { Security: { SecurityState: { Insecure: 'insecure' } } };
const Common = {
  ParsedURL: {
    schemeIs: (url, scheme) => new URL(url).protocol === scheme + ':',
    hasWebSafeScheme: (url) => /^https?:/.test(url),
  },
};
const generate = new Function('Protocol', 'Common', outputText + '\nreturn NetworkLogView.generateCurlCommand.bind(NetworkLogView);')(Protocol, Common);
const request = {
  url: () => 'https://example.test/search?q=one%20two&tag=red',
  requestMethod: 'PATCH',
  requestFormData: async () => '{"label":"one two","path":"C:\\\\work"}',
  requestHeaders: () => [
    { name: 'Content-Type', value: 'application/json' },
    { name: 'X-Example', value: 'hello world' },
  ],
  securityState: () => 'secure',
};
const directory = new URL('../../curl/', import.meta.url);
await mkdir(directory, { recursive: true });
for (const [platform, file] of [['unix', 'chrome-posix.txt'], ['win', 'chrome-cmd.txt']]) {
  const command = await generate(request, platform);
  await writeFile(new URL(file, directory), command, 'utf8');
  const metadata = {
    command: 'node fixtures/generators/curl-compile/chrome.mjs',
    tool: 'Chrome DevTools frontend generateCurlCommand',
    toolVersion: revision,
    producedAt: new Date().toISOString(),
    synthetic: false,
    platform,
    source: sourceUrl,
  };
  await writeFile(new URL(file + '.meta.json', directory), JSON.stringify(metadata, null, 2) + '\n', 'utf8');
}
