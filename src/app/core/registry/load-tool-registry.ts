import type { Injector } from '@angular/core';
import type { ToolRegistry } from './tool-registry.service';

/** Load the registry on demand: every tool definition and paste detector comes with it. */
export async function loadToolRegistry(injector: Injector): Promise<ToolRegistry> {
  const module = await import('./tool-registry.service');
  return injector.get(module.ToolRegistry);
}
