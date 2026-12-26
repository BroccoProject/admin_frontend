import { Routes } from '@angular/router';
import { adminGuard } from './guards/admin.guard';
import { authGuard } from './guards/auth.guard';
import type { RecipeEditPage } from './pages/recipe-edit/recipe-edit';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'login', title: 'Sign in', loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage) },
  { path: 'register', title: 'Create account', loadComponent: () => import('./pages/register/register').then((m) => m.RegisterPage) },
  { path: 'auth/pending', title: 'Access', loadComponent: () => import('./pages/auth-pending/auth-pending').then((m) => m.AuthPendingPage) },
  { path: 'forbidden', title: 'No access', loadComponent: () => import('./pages/forbidden/forbidden').then((m) => m.ForbiddenPage) },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', title: 'Dashboard', loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.DashboardPage) },
      { path: 'recipes', title: 'All recipes', loadComponent: () => import('./pages/recipes/recipes').then((m) => m.RecipesPage) },
      {
        path: 'recipes/:id', title: 'Recipe', canDeactivate: [(page: RecipeEditPage) => page.canLeave()],
        loadComponent: () => import('./pages/recipe-edit/recipe-edit').then((m) => m.RecipeEditPage),
      },
      { path: 'ingredients', title: 'Ingredients', loadComponent: () => import('./pages/ingredients/ingredients').then((m) => m.IngredientsPage) },
      { path: 'techniques', title: 'Techniques', loadComponent: () => import('./pages/techniques/techniques').then((m) => m.TechniquesPage) },
      { path: 'connections', title: 'Connections and limits', loadComponent: () => import('./pages/connections/connections').then((m) => m.ConnectionsPage) },
      { path: 'team', title: 'Team', canActivate: [adminGuard], loadComponent: () => import('./pages/team/team').then((m) => m.TeamPage) },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
