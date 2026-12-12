export function checkTranslationFiles(
  languages: readonly string[],
  cwd?: string,
): { keyErrors: string[]; valueErrors: string[] };
