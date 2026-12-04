import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'workout' },
  { path: 'workout', loadComponent: () => import('./pages/workout/workout').then(m => m.Workout) },
  { path: 'nutrition', loadComponent: () => import('./pages/nutrition/nutrition').then(m => m.Nutrition) },
  { path: 'charts', loadComponent: () => import('./pages/charts/charts').then(m => m.Charts) },
  { path: 'settings', loadComponent: () => import('./pages/settings/settings').then(m => m.Settings) },
  { path: '**', redirectTo: 'workout' },
];