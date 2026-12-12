import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import './app/core/worker/trusted-worker-url';
import { App } from './app/app.component';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
