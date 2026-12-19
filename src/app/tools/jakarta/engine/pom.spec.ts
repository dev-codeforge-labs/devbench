import { describe, expect, it } from 'vitest';
import { rewriteJakarta } from './rewrite';

describe('Maven coordinates', () => {
  it('maps servlet-api coordinates and suggests the EE 10 version', () => {
    const pom = `<project xmlns="http://maven.apache.org/POM/4.0.0">
  <modelVersion>4.0.0</modelVersion>
  <groupId>example</groupId>
  <artifactId>sample</artifactId>
  <version>1.0</version>
  <dependencies>
    <dependency>
      <groupId> javax.servlet </groupId>
      <artifactId>javax.servlet-api</artifactId>
      <version>4.0.1</version>
      <scope>provided</scope>
    </dependency>
  </dependencies>
</project>`;
    const result = rewriteJakarta(pom);
    expect(result.text).toBe(
      pom
        .replace(' javax.servlet ', ' jakarta.servlet ')
        .replace('>javax.servlet-api<', '>jakarta.servlet-api<'),
    );
    expect([...result.coordinates]).toEqual([
      [
        {
          from: 'javax.servlet:javax.servlet-api',
          to: 'jakarta.servlet:jakarta.servlet-api',
          versions: { '10': '6.0', '11': '6.1' },
        },
        1,
      ],
    ]);
  });

  it('keeps comments and dependency coordinates in unrelated elements unchanged', () => {
    const dependency =
      '<dependency><groupId>javax.servlet</groupId><artifactId>javax.servlet-api</artifactId></dependency>';
    const pom =
      '<project><!--' +
      dependency +
      '--><configuration>' +
      dependency +
      '</configuration></project>';
    expect(rewriteJakarta(pom).text).toBe(pom);
  });
});
