import { toJavaLiteral } from '../../java-escape/engine/java-escape';
import { headerIs, type Notice, type Part, type RequestModel } from './options';

export type JavaTarget = 'httpClient' | 'restTemplate' | 'webClient' | 'restClient';

function literal(text: string): string {
  if (text.length <= 8_000) return toJavaLiteral(text, { escapeNonAscii: true });
  const chunks: string[] = [];
  for (let position = 0; position < text.length; position += 8_000) {
    chunks.push(toJavaLiteral(text.slice(position, position + 8_000), { escapeNonAscii: true }));
  }
  return `String.join("", ${chunks.join(', ')})`;
}

const jdkManaged = /^(?:connection|content-length|expect|host|upgrade)$/i;

function multipartLines(parts: Part[]): string[] {
  const write = (value: string) => `multipart.write((${value}).getBytes(UTF_8));`;
  const escape = (name: string) => name.replace(/[\r\n"]/g, (char) => encodeURIComponent(char));
  const result = ['var boundary = UUID.randomUUID().toString();', 'var multipart = new ByteArrayOutputStream();'];
  for (const part of parts) {
    const file = part.file ? `; filename="${escape(part.file)}"` : '';
    const type = (part.type ?? (part.file ? 'application/octet-stream' : '')).replace(/[\r\n]/g, '');
    const typeHeader = type ? `Content-Type: ${type}\r\n` : '';
    result.push(write('"--" + boundary + ' + literal(`\r\nContent-Disposition: form-data; name="${escape(part.name)}"${file}\r\n${typeHeader}\r\n`)));
    result.push(part.file === undefined ? write(literal(part.value))
      : 'multipart.write(Files.readAllBytes(Path.of("REPLACE_WITH_FILE")));');
    result.push(write('"\\r\\n"'));
  }
  result.push(write('"--" + boundary + "--\\r\\n"'));
  result.push('var body = multipart.toByteArray();');
  return result;
}

export function generateJava(
  request: RequestModel,
  target: JavaTarget,
  className = 'CurlRequest',
): { code: string; notices: Notice[] } {
  const imports = new Set(['java.net.URI', 'java.net.http.HttpClient']);
  const notices: Notice[] = [];
  const lines: string[] = [
    `var uri = URI.create(${literal(request.url)});`,
    'var client = HttpClient.newBuilder()',
    `    .followRedirects(HttpClient.Redirect.${request.follow ? 'NORMAL' : 'NEVER'})`,
    '    .build();',
  ];
  const headers = request.headers.filter(([name]) => !jdkManaged.test(name));
  if (headers.length !== request.headers.length) notices.push('javaHeaders');
  if (request.compressed && !headers.some(([name]) => headerIs(name, 'accept-encoding'))) {
    headers.push(['Accept-Encoding', 'gzip']);
  } else if (headers.some(([name, value]) => headerIs(name, 'accept-encoding') && !/^gzip$/i.test(value))) {
    notices.push('compression');
  }
  const headerArgs = headers.filter(([name]) =>
    !(request.body?.kind === 'multipart' && headerIs(name, 'content-type')))
    .map(([name, value]) => `${literal(name)}, ${literal(value)}`);

  if (request.body?.kind === 'multipart') {
    imports.add('java.io.ByteArrayOutputStream');
    imports.add('java.util.UUID');
    if (request.body.parts.some((part) => part.file !== undefined)) {
      imports.add('java.nio.file.Files');
      imports.add('java.nio.file.Path');
    }
    lines.push(...multipartLines(request.body.parts));
    headerArgs.push('"Content-Type", "multipart/form-data; boundary=" + boundary');
  } else if (request.body?.kind === 'text') {
    lines.push(`var body = ${literal(request.body.text)}.getBytes(UTF_8);`);
  }

  if (request.timeoutMs !== undefined) {
    imports.add('java.time.Duration');
    lines.push(`var timeout = Duration.ofMillis(${request.timeoutMs}L);`);
  }

  const method = literal(request.method);
  const timeout = request.timeoutMs !== undefined;
  if (target === 'httpClient') {
    imports.add('java.net.http.HttpRequest');
    imports.add('java.net.http.HttpResponse');
    lines.push(
      'var request = HttpRequest.newBuilder(uri)',
      `    .method(${method}, HttpRequest.BodyPublishers.${request.body ? 'ofByteArray(body)' : 'noBody()'})`,
      ...headerArgs.map((args) => `    .header(${args})`),
      ...(timeout ? ['    .timeout(timeout)'] : []),
      '    .build();',
      'var response = client.send(request, HttpResponse.BodyHandlers.ofByteArray());',
      'var bytes = response.body();',
    );
  } else {
    imports.add('org.springframework.http.HttpMethod');
    lines.push(`var method = HttpMethod.valueOf(${method});`);
    if (target === 'restTemplate') {
      imports.add('org.springframework.http.HttpHeaders');
      imports.add('org.springframework.http.HttpEntity');
      imports.add('org.springframework.web.client.RestTemplate');
      lines.push(
        'var headers = new HttpHeaders();',
        ...headerArgs.map((args) => `headers.add(${args});`),
        'var template = new RestTemplate(factory);',
        `var response = template.exchange(uri, method, new HttpEntity<>(${request.body ? 'body, ' : ''}headers), byte[].class);`,
      );
    } else {
      const reactive = target === 'webClient';
      const clientType = reactive ? 'WebClient' : 'RestClient';
      imports.add(reactive ? 'org.springframework.web.reactive.function.client.WebClient' : 'org.springframework.web.client.RestClient');
      lines.push(
        `var request = ${clientType}.builder().${reactive ? 'clientConnector(connector)' : 'requestFactory(factory)'}`,
        '    .build().method(method).uri(uri);',
        ...headerArgs.map((args) => `request.header(${args});`),
        ...(request.body ? [reactive ? 'request.bodyValue(body);' : 'request.body(body);'] : []),
        reactive
          ? `var response = request.exchangeToMono(result -> result.toEntity(byte[].class)).block(${timeout ? 'timeout' : ''});`
          : 'var response = request.retrieve().toEntity(byte[].class);',
      );
    }
    const factory = target === 'webClient'
      ? 'var connector = new JdkClientHttpConnector(client);'
      : 'var factory = new JdkClientHttpRequestFactory(client);';
    imports.add(target === 'webClient'
      ? 'org.springframework.http.client.reactive.JdkClientHttpConnector'
      : 'org.springframework.http.client.JdkClientHttpRequestFactory');
    const beforeMethod = lines.findIndex((line) => line.startsWith('var method'));
    lines.splice(beforeMethod, 0, factory,
      ...(timeout && target !== 'webClient' ? ['factory.setReadTimeout(timeout);'] : []));
    lines.push('var bytes = response.getBody();', 'if (bytes == null) return new byte[0];');
  }
  if (request.compressed || headers.some(([name, value]) => headerIs(name, 'accept-encoding') && /\bgzip\b/i.test(value))) {
    imports.add('java.io.ByteArrayInputStream');
    imports.add('java.util.zip.GZIPInputStream');
    const encoding = target === 'httpClient'
      ? 'response.headers().firstValue("Content-Encoding").orElse("")'
      : 'response.getHeaders().getFirst("Content-Encoding")';
    lines.push(
      `if (bytes.length > 0 && "gzip".equalsIgnoreCase(${encoding})) {`,
      '    try (var gzip = new GZIPInputStream(new ByteArrayInputStream(bytes))) {',
      '        return gzip.readAllBytes();',
      '    }',
      '}',
    );
  }
  lines.push('return bytes;');
  const code = [
    ...(request.body ? ['import static java.nio.charset.StandardCharsets.UTF_8;', ''] : []),
    ...[...imports].sort().map((entry) => `import ${entry};`),
    '',
    `public class ${className} {`,
    '    public static byte[] send() throws Exception {',
    ...lines.map((line) => '        ' + line),
    '    }',
    '}',
  ].join('\n');

  return { code, notices };
}
