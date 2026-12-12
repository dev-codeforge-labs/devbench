import { Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Home } from '../home/home.component';

@Component({
  selector: 'app-not-found',
  imports: [Home, TranslocoPipe],
  template: `<h2>{{ 'notFound' | transloco }}</h2><app-home />`,
})
export class NotFound {}
