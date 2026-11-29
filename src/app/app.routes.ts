import type { Routes } from '@angular/router';
import { authGuard, loginGuard } from './core/guards';
import { MASCOT_NAME } from './ui/mascot/mascot-art';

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
        path: 'vendas',
        title: 'Vendas · Contaí',
        loadComponent: () => import('./pages/sales/sales').then((m) => m.SalesPage),
      },
      {
        path: 'venda/:id',
        title: 'Venda · Contaí',
        loadComponent: () => import('./pages/sale-form/sale-form').then((m) => m.SaleFormPage),
      },
      {
        path: 'importar',
        title: 'Importar extrato · Contaí',
        loadComponent: () => import('./pages/import/import').then((m) => m.ImportPage),
      },
      {
        path: 'pendentes',
        title: 'Pendentes · Contaí',
        loadComponent: () => import('./pages/pending/pending').then((m) => m.PendingPage),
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
        path: 'ajustes/mascote',
        title: `${MASCOT_NAME} · Contaí`,
        loadComponent: () => import('./pages/settings/mascot-settings').then((m) => m.MascotSettingsPage),
      },
      // Endereço antigo, do tempo do Pipo.
      { path: 'ajustes/pipo', redirectTo: 'ajustes/mascote' },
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
        path: 'ajustes/fixos',
        title: 'Fixos · Contaí',
        loadComponent: () => import('./pages/settings/recurring').then((m) => m.RecurringPage),
      },
      {
        path: 'ajustes/nomes',
        title: 'Nomes do extrato · Contaí',
        loadComponent: () => import('./pages/settings/rules').then((m) => m.RulesPage),
      },
      {
        path: 'negocios',
        title: 'Visão geral dos negócios · Contaí',
        loadComponent: () => import('./pages/overview/overview').then((m) => m.OverviewPage),
      },
      {
        path: 'ajustes/negocios',
        title: 'Negócios · Contaí',
        loadComponent: () => import('./pages/settings/businesses').then((m) => m.BusinessesPage),
      },
      { path: 'ajustes/negocio', redirectTo: 'ajustes/negocios', pathMatch: 'full' },
      {
        path: 'ajustes/negocio/:id',
        title: 'Negócio · Contaí',
        loadComponent: () => import('./pages/settings/business').then((m) => m.BusinessPage),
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
