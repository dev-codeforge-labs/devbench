import { NgComponentOutlet } from '@angular/common';
import { Component, inject, input, type Type } from '@angular/core';
import { RedirectCommand, Router, type ResolveFn, type Routes } from '@angular/router';
import { ToolRegistry } from './core/registry/tool-registry.service';
import { ToolStateService } from './core/state/tool-state.service';
import { Home } from './pages/home/home.component';
import { NotFound } from './pages/not-found/not-found.component';

const resolveTool: ResolveFn<Type<unknown>> = (route) => {
  const tool = inject(ToolRegistry).get(route.paramMap.get('id')!);
  return tool ? tool.loadComponent() : new RedirectCommand(inject(Router).parseUrl('/not-found'));
};

@Component({
  selector: 'app-tool-route',
  imports: [NgComponentOutlet],
  providers: [ToolStateService],
  template: '<ng-container *ngComponentOutlet="tool()" />',
})
class ToolRoute {
  readonly tool = input.required<Type<unknown>>();
}

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Home },
  { path: 'tools/:id', component: ToolRoute, resolve: { tool: resolveTool } },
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
