import { NgComponentOutlet } from '@angular/common';
import { Component, input, type Type } from '@angular/core';
import { ToolStateService } from './tool-state.service';

@Component({
  selector: 'app-tool-route',
  imports: [NgComponentOutlet],
  providers: [ToolStateService],
  template: '<ng-container *ngComponentOutlet="tool()" />',
})
export class ToolRoute {
  readonly tool = input.required<Type<unknown>>();
}
