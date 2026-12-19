import { describe, expect, it } from 'vitest';
import { jakarta } from '../tool';
import { rewriteJakarta } from './rewrite';

describe('rewriteJakarta', () => {
  it('rewrites servlet and persistence imports', () => {
    const source =
      'import javax.servlet.http.HttpServlet;\r\nimport javax.persistence.*;\r\n' +
      'import static javax.persistence.FetchType.LAZY;\r\n' +
      'class Sample extends javax.servlet.http.HttpServlet {}';
    const result = rewriteJakarta(source);
    expect(result.text).toBe(source.replaceAll('javax.', 'jakarta.'));
    expect([...result.packages]).toEqual([
      ['javax.servlet', 2],
      ['javax.persistence', 2],
    ]);
  });

  it('never rewrites javax.sql, javax.crypto, javax.naming, javax.transaction.xa', () => {
    const source =
      'import javax.sql.DataSource;\nimport javax.crypto.Cipher;\n' +
      'import javax.naming.Context;\nimport javax.transaction.xa.XAResource;';
    const result = rewriteJakarta(source, '11', true);
    expect(result.text).toBe(source);
    expect([...result.kept.keys()]).toEqual([
      'javax.sql',
      'javax.crypto',
      'javax.naming',
      'javax.transaction.xa',
    ]);
  });

  it.each([
    'javax.sql.DataSource',
    'javax.crypto.Cipher',
    'javax.naming.Context',
    'javax.net.SocketFactory',
    'javax.security.auth.Subject',
    'javax.management.MBeanServer',
    'javax.xml.parsers.DocumentBuilder',
    'javax.xml.transform.Transformer',
    'javax.xml.stream.XMLStreamReader',
    'javax.xml.xpath.XPath',
    'javax.script.ScriptEngine',
    'javax.swing.JFrame',
    'javax.imageio.ImageIO',
    'javax.annotation.processing.Processor',
    'javax.lang.model.SourceVersion',
    'javax.tools.JavaCompiler',
    'javax.transaction.xa.XAResource',
  ])('preserves and reports the Java SE package in %s', (type) => {
    const source = 'import ' + type + ';';
    const result = rewriteJakarta(source, '11', true);
    expect(result.text).toBe(source);
    expect([...result.kept]).toEqual([[type.slice(0, type.lastIndexOf('.')), 1]]);
    expect(result.packages.size).toBe(0);
  });

  it('reports but does not rewrite string literals by default', () => {
    const source = 'String name = "javax.servlet.Servlet";';
    const result = rewriteJakarta(source);
    expect(result.text).toBe(source);
    expect(result.skipped.get('javax.servlet')).toBe(1);
    expect(rewriteJakarta(source, '10', true).text).toBe(
      'String name = "jakarta.servlet.Servlet";',
    );
  });

  it('also recognizes comments, text blocks, and Unicode-escaped comment delimiters', () => {
    const source = [
      '// javax.servlet.Servlet',
      'String block = """',
      '    javax.servlet.Servlet',
      '    """;',
      '\\u002f\\u002f javax.servlet.Servlet',
      'String quote = "\\"javax.servlet.Servlet";',
      '/* javax.servlet.Servlet */ @javax.annotation.Resource Object value;',
      'javax.transactio\\u006e.UserTransaction transaction;',
      'other.javax.servlet.Servlet value;',
      'javax.servletExtra.Other other;',
    ].join('\n');
    const result = rewriteJakarta(source);
    expect(result.text).toBe(
      source
        .replace('@javax.annotation', '@jakarta.annotation')
        .replace('javax.transactio', 'jakarta.transactio'),
    );
    expect([...result.skipped]).toEqual([['javax.servlet', 5]]);
  });

  it('detects migratable imports and the servlet Maven artifact', () => {
    expect(jakarta.detect?.('import javax.servlet.Servlet;')?.toolId).toBe('jakarta');
    expect(jakarta.detect?.('<artifactId>javax.servlet-api</artifactId>')?.toolId).toBe('jakarta');
    expect(jakarta.detect?.('import javax.annotation.processing.Processor;')).toBeNull();
    expect(jakarta.detect?.('import javax.servletExtra.Type;')).toBeNull();
  });
});
