export const weights = { high: 18, medium: 7, low: 2, info: 0 } as const;

const severities = {
  malformedHeaders: 'low',
  missingHsts: 'medium',
  invalidHsts: 'medium',
  shortHsts: 'medium',
  hstsSubDomains: 'low',
  preloadRequirements: 'medium',
  preloadDeployment: 'info',
  missingCsp: 'high',
  reportOnly: 'high',
  cspSyntax: 'medium',
  cspDuplicate: 'low',
  noScriptPolicy: 'high',
  unsafeInlineScript: 'high',
  unsafeInlineStyle: 'low',
  ignoredInline: 'info',
  unsafeEval: 'high',
  broadScript: 'high',
  broadSource: 'medium',
  objectSource: 'medium',
  objectFallback: 'info',
  baseUri: 'medium',
  frameAncestors: 'medium',
  formAction: 'medium',
  strictDynamic: 'info',
  strictDynamicAnchor: 'medium',
  nonceOrHash: 'info',
  deprecated: 'low',
  reportUri: 'low',
  metaLimits: 'info',
  frameOptions: 'medium',
  frameOptionsPrecedence: 'info',
  contentTypeOptions: 'medium',
  referrerPolicy: 'low',
  permissionsMissing: 'low',
  permissionsSyntax: 'low',
  coop: 'low',
  coep: 'low',
  corp: 'low',
  isolation: 'info',
  corsCredentials: 'medium',
  sensitiveCache: 'high',
  serverVersion: 'low',
  poweredBy: 'low',
  invalidCookie: 'medium',
  cookieSecure: 'medium',
  cookieHttpOnly: 'medium',
  cookieSameSite: 'medium',
  cookieNoneSecure: 'medium',
  cookieHost: 'medium',
} as const satisfies Record<string, keyof typeof weights>;

export type FindingId = keyof typeof severities;
export interface Finding {
  id: FindingId;
  severity: keyof typeof weights;
  subject: string;
}

export function finding(id: FindingId, subject = ''): Finding {
  return { id, severity: severities[id], subject };
}

export const gradeBands = [
  { grade: 'A', min: 90 },
  { grade: 'B', min: 80 },
  { grade: 'C', min: 70 },
  { grade: 'D', min: 60 },
  { grade: 'E', min: 50 },
  { grade: 'F', min: 0 },
] as const;

export function gradeFindings(findings: readonly Finding[]) {
  const distinct = new Map(findings.map(({ id, severity }) => [id, weights[severity]]));
  const penalty = [...distinct.values()].reduce<number>((sum, points) => sum + points, 0);
  const score = Math.max(0, 100 - penalty);
  const { grade } = gradeBands.find(({ min }) => score >= min)!;
  return { score, grade };
}

export function sortFindings(findings: Finding[]) {
  return findings.sort((a, b) => weights[b.severity] - weights[a.severity]);
}
