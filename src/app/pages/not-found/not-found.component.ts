import { Component } from '@angular/core';
import labels from '../../../i18n/en.json';
import { Home } from '../home/home.component';

@Component({
  selector: 'app-not-found',
  imports: [Home],
  template: '<h2>{{ title }}</h2><app-home />',
})
export class NotFound {
  protected readonly title = labels.notFound;
}
