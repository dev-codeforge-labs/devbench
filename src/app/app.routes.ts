import { inject, Injector, type Type } from '@angular/core';
import { RedirectCommand, Router, type ResolveFn, type Routes } from '@angular/router';
import { loadToolRegistry } from './core/registry/load-tool-registry';

const resolveTool: ResolveFn<Type<unknown>> = async (route) => {
  const router = inject(Router);
  const registry = await loadToolRegistry(inject(Injector));
  const tool = registry.get(route.paramMap.get('id')!);
  return tool ? tool.loadComponent() : new RedirectCommand(router.parseUrl('/not-found'));
};

// Keep the home page out of the initial bundle: the not-found page embeds it too.
const loadNotFound = () =>
  import('./pages/not-found/not-found.component').then((m) => m.NotFound);

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/home/home.component').then((m) => m.Home),
  },
  {
    path: 'tools/:id',
    loadComponent: () => import('./core/state/tool-route').then(m => m.ToolRoute),
    resolve: { tool: resolveTool },
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/settings/settings.component').then((m) => m.Settings),
  },
  {
    path: 'privacy',
    loadComponent: () => import('./pages/privacy/privacy.component').then((m) => m.Privacy),
  },
  { path: 'not-found', loadComponent: loadNotFound },
  { path: '**', loadComponent: loadNotFound },
];
