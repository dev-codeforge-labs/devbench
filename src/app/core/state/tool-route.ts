import { NgComponentOutlet } from '@angular/common';
import { Component, inject, input, type Type } from '@angular/core';
import { ChainBreadcrumb } from '../chaining/chain-breadcrumb.component';
import { ChainService } from '../chaining/chain.service';
import { ToolStateService } from './tool-state.service';

@Component({
  selector: 'app-tool-route',
  imports: [NgComponentOutlet, ChainBreadcrumb],
  providers: [ToolStateService],
  template: `
    @if (chain.trail().length > 1) {
      <app-chain-breadcrumb />
    }
    <ng-container *ngComponentOutlet="tool()" />
  `,
})
export class ToolRoute {
  readonly tool = input.required<Type<unknown>>();
  protected readonly chain = inject(ChainService);
}
