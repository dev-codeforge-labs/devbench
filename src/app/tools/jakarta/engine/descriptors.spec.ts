import { describe, expect, it } from 'vitest';
import { rewriteJakarta } from './rewrite';

describe('XML descriptors', () => {
  it('updates web.xml namespace and schemaLocation', () => {
    const web = `<?xml version="1.0" encoding="UTF-8"?>
<web-app xmlns="http://xmlns.jcp.org/xml/ns/javaee"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://xmlns.jcp.org/xml/ns/javaee
    http://xmlns.jcp.org/xml/ns/javaee/web-app_4_0.xsd" version="4.0">
  <servlet><servlet-name>sample</servlet-name><servlet-class>javax.servlet.http.HttpServlet</servlet-class></servlet>
</web-app>`;
    const expected = web
      .replaceAll('http://xmlns.jcp.org/xml/ns/javaee', 'https://jakarta.ee/xml/ns/jakartaee')
      .replace('web-app_4_0.xsd', 'web-app_6_0.xsd')
      .replace('version="4.0"', 'version="6.0"')
      .replace('javax.servlet.http.HttpServlet', 'jakarta.servlet.http.HttpServlet');
    expect(rewriteJakarta(web).text).toBe(expected);
    expect(rewriteJakarta(web, '11').text).toBe(
      expected
        .replace('web-app_6_0.xsd', 'web-app_6_1.xsd')
        .replace('version="6.0"', 'version="6.1"'),
    );
    expect(rewriteJakarta(expected).text).toBe(expected);
  });

  it('updates prefixed beans.xml and keeps unrelated schema pairs', () => {
    const beans = `<j:beans xmlns:j='http://java.sun.com/xml/ns/javaee'
 xmlns:s='http://www.w3.org/2001/XMLSchema-instance'
 s:schemaLocation='urn:test test.xsd http://java.sun.com/xml/ns/javaee http://java.sun.com/xml/ns/javaee/beans_1_0.xsd'
 version='1.0'/>`;
    expect(rewriteJakarta(beans, '11').text).toBe(
      beans
        .replaceAll('http://java.sun.com/xml/ns/javaee', 'https://jakarta.ee/xml/ns/jakartaee')
        .replace("version='1.0'", "version='4.1'")
        .replace('beans_1_0', 'beans_4_1'),
    );
  });

  it('targets the applicable persistence schema and updates property names', () => {
    const persistence = `<persistence xmlns="http://xmlns.jcp.org/xml/ns/persistence"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://xmlns.jcp.org/xml/ns/persistence http://xmlns.jcp.org/xml/ns/persistence/persistence_2_2.xsd"
  version="2.2">
  <persistence-unit name="sample"><properties><property name="javax.persistence.jdbc.url" value="jdbc:h2:mem:sample"/></properties></persistence-unit>
</persistence>`;
    const result = rewriteJakarta(persistence);
    expect(result.text).toContain('https://jakarta.ee/xml/ns/persistence/persistence_3_0.xsd');
    expect(result.text).toContain('version="3.0"');
    expect(result.text).toContain('name="jakarta.persistence.jdbc.url"');
    expect(result.descriptor).toBe('persistence');
    expect(rewriteJakarta(persistence, '11').text).toContain('persistence_3_2.xsd');
  });
});
