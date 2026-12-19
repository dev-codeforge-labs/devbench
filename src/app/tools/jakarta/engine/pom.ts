import { MAVEN_MAPPINGS, type MavenMapping } from './mappings';
import { applyEdits, localName, type Edit, type ElementRange } from './xml';

export function rewritePom(text: string, root: ElementRange) {
  const edits: Edit[] = [];
  const coordinates = new Map<MavenMapping, number>();
  const pending = [root];
  for (let index = 0; index < pending.length; index++) {
    const element = pending[index];
    for (const child of element.children) pending.push(child);
    if (localName(element.name) !== 'dependencies') continue;
    for (const dependency of element.children) {
      if (localName(dependency.name) !== 'dependency') continue;
      const group = dependency.children.find((child) => localName(child.name) === 'groupId');
      const artifact = dependency.children.find((child) => localName(child.name) === 'artifactId');
      if (!group || !artifact) continue;
      const groupText = text.slice(group.contentStart, group.contentEnd);
      const artifactText = text.slice(artifact.contentStart, artifact.contentEnd);
      const mapping = MAVEN_MAPPINGS.get(groupText.trim() + ':' + artifactText.trim());
      if (!mapping) continue;
      const [newGroup, newArtifact] = mapping.to.split(':');
      edits.push(
        {
          start: group.contentStart,
          end: group.contentEnd,
          value: groupText.replace(/\S+/, newGroup),
        },
        {
          start: artifact.contentStart,
          end: artifact.contentEnd,
          value: artifactText.replace(/\S+/, newArtifact),
        },
      );
      coordinates.set(mapping, (coordinates.get(mapping) ?? 0) + 1);
    }
  }
  return { text: applyEdits(text, edits), coordinates };
}
