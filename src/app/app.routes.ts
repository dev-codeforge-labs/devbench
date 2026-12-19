import { inject, type Type } from '@angular/core';
import { RedirectCommand, Router, type ResolveFn, type Routes } from '@angular/router';
import { ToolRegistry } from './core/registry/tool-registry.service';
import { Home } from './pages/home/home.component';
import { NotFound } from './pages/not-found/not-found.component';

const resolveTool: ResolveFn<Type<unknown>> = (route) => {
  const tool = inject(ToolRegistry).get(route.paramMap.get('id')!);
  return tool ? tool.loadComponent() : new RedirectCommand(inject(Router).parseUrl('/not-found'));
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Home },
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
  { path: 'not-found', component: NotFound },
  { path: '**', component: NotFound },
];
