import type { Routes } from '@angular/router';
import { authGuard, loginGuard } from './core/guards';

export const routes: Routes = [
  {
    path: 'entrar',
    canActivate: [loginGuard],
    title: 'Entrar · Contaí',
    loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      {
        path: '',
        title: 'Contaí',
        loadComponent: () => import('./pages/home/home').then((m) => m.HomePage),
      },
      {
        path: 'gastos',
        title: 'Gastos · Contaí',
        loadComponent: () => import('./pages/expenses/expenses').then((m) => m.ExpensesPage),
      },
      {
        path: 'novo',
        title: 'Novo gasto · Contaí',
        loadComponent: () => import('./pages/expense-form/expense-form').then((m) => m.ExpenseFormPage),
      },
      {
        path: 'gastos/:id',
        title: 'Editar gasto · Contaí',
        loadComponent: () => import('./pages/expense-form/expense-form').then((m) => m.ExpenseFormPage),
      },
      {
        path: 'cartoes',
        title: 'Cartões · Contaí',
        loadComponent: () => import('./pages/cards/cards').then((m) => m.CardsPage),
      },
      {
        path: 'relatorio',
        title: 'Relatório · Contaí',
        loadComponent: () => import('./pages/report/report').then((m) => m.ReportPage),
      },
      {
        path: 'ajustes',
        title: 'Ajustes · Contaí',
        loadComponent: () => import('./pages/settings/settings').then((m) => m.SettingsPage),
      },
      {
        path: 'ajustes/pipo',
        title: 'Pipo · Contaí',
        loadComponent: () => import('./pages/settings/pipo-settings').then((m) => m.PipoSettingsPage),
      },
      {
        path: 'ajustes/rendas',
        title: 'Rendas · Contaí',
        loadComponent: () => import('./pages/settings/incomes').then((m) => m.IncomesPage),
      },
      {
        path: 'ajustes/cartoes',
        title: 'Meus cartões · Contaí',
        loadComponent: () => import('./pages/settings/cards-settings').then((m) => m.CardsSettingsPage),
      },
      {
        path: 'ajustes/categorias',
        title: 'Categorias · Contaí',
        loadComponent: () => import('./pages/settings/categories').then((m) => m.CategoriesPage),
      },
      {
        path: 'ajustes/metas',
        title: 'Metas · Contaí',
        loadComponent: () => import('./pages/settings/goals').then((m) => m.GoalsPage),
      },
      {
        path: 'ajustes/backup',
        title: 'Backup · Contaí',
        loadComponent: () => import('./pages/settings/backup').then((m) => m.BackupPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
