import type { Routes } from '@angular/router';
import { authGuard, loginGuard } from './core/guards';

export const routes: Routes = [
  {
    path: 'entrar',
    canActivate: [loginGuard],
    title: 'Entrar · Manteiga',
    loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      {
        path: '',
        title: 'Manteiga',
        loadComponent: () => import('./pages/home/home').then((m) => m.HomePage),
      },
      {
        path: 'gastos',
        title: 'Gastos · Manteiga',
        loadComponent: () => import('./pages/expenses/expenses').then((m) => m.ExpensesPage),
      },
      {
        path: 'novo',
        title: 'Novo gasto · Manteiga',
        loadComponent: () => import('./pages/expense-form/expense-form').then((m) => m.ExpenseFormPage),
      },
      {
        path: 'gastos/:id',
        title: 'Editar gasto · Manteiga',
        loadComponent: () => import('./pages/expense-form/expense-form').then((m) => m.ExpenseFormPage),
      },
      {
        path: 'cartoes',
        title: 'Cartões · Manteiga',
        loadComponent: () => import('./pages/cards/cards').then((m) => m.CardsPage),
      },
      {
        path: 'relatorio',
        title: 'Relatório · Manteiga',
        loadComponent: () => import('./pages/report/report').then((m) => m.ReportPage),
      },
      {
        path: 'ajustes',
        title: 'Ajustes · Manteiga',
        loadComponent: () => import('./pages/settings/settings').then((m) => m.SettingsPage),
      },
      {
        path: 'ajustes/rendas',
        title: 'Rendas · Manteiga',
        loadComponent: () => import('./pages/settings/incomes').then((m) => m.IncomesPage),
      },
      {
        path: 'ajustes/cartoes',
        title: 'Meus cartões · Manteiga',
        loadComponent: () => import('./pages/settings/cards-settings').then((m) => m.CardsSettingsPage),
      },
      {
        path: 'ajustes/categorias',
        title: 'Categorias · Manteiga',
        loadComponent: () => import('./pages/settings/categories').then((m) => m.CategoriesPage),
      },
      {
        path: 'ajustes/metas',
        title: 'Metas · Manteiga',
        loadComponent: () => import('./pages/settings/goals').then((m) => m.GoalsPage),
      },
      {
        path: 'ajustes/backup',
        title: 'Backup · Manteiga',
        loadComponent: () => import('./pages/settings/backup').then((m) => m.BackupPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
