import { NgComponentOutlet } from '@angular/common';
import { Component, input, type Type } from '@angular/core';
import { ChainBreadcrumb } from '../chaining/chain-breadcrumb.component';
import { ToolStateService } from './tool-state.service';

@Component({
  selector: 'app-tool-route',
  imports: [NgComponentOutlet, ChainBreadcrumb],
  providers: [ToolStateService],
  template: '<app-chain-breadcrumb /><ng-container *ngComponentOutlet="tool()" />',
})
export class ToolRoute {
  readonly tool = input.required<Type<unknown>>();
}
