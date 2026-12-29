import { Routes } from '@angular/router';
import { adminGuard } from './guards/admin.guard';
import { authGuard, signedInGuard } from './guards/auth.guard';
import type { RecipeEditPage } from './pages/recipe-edit/recipe-edit';
import type { RoadmapEditPage } from './pages/roadmap-edit/roadmap-edit';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'login', title: 'Sign in', loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage) },
  { path: 'register', title: 'Create account', loadComponent: () => import('./pages/register/register').then((m) => m.RegisterPage) },
  { path: 'auth/pending', title: 'Access', loadComponent: () => import('./pages/auth-pending/auth-pending').then((m) => m.AuthPendingPage) },
  {
    path: 'auth/confirm', title: 'Confirm your address', canActivate: [signedInGuard],
    loadComponent: () => import('./pages/confirm-email/confirm-email').then((m) => m.ConfirmEmailPage),
  },
  { path: 'forbidden', title: 'No access', loadComponent: () => import('./pages/forbidden/forbidden').then((m) => m.ForbiddenPage) },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', title: 'Dashboard', loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.DashboardPage) },
      { path: 'add', title: 'Add recipes', loadComponent: () => import('./pages/add/add').then((m) => m.AddPage) },
      { path: 'review', title: 'Review', loadComponent: () => import('./pages/review/review').then((m) => m.ReviewPage) },
      { path: 'review/quick', title: 'Quick check', data: { quick: true }, loadComponent: () => import('./pages/review/review').then((m) => m.ReviewPage) },
      { path: 'recipes', title: 'All recipes', loadComponent: () => import('./pages/recipes/recipes').then((m) => m.RecipesPage) },
      {
        path: 'recipes/:id', title: 'Recipe', canDeactivate: [(page: RecipeEditPage) => page.canLeave()],
        loadComponent: () => import('./pages/recipe-edit/recipe-edit').then((m) => m.RecipeEditPage),
      },
      { path: 'recipes/:id/photos', title: 'Step photos', loadComponent: () => import('./pages/step-photos/step-photos').then((m) => m.StepPhotosPage) },
      { path: 'roadmaps', title: 'Roadmaps', loadComponent: () => import('./pages/roadmaps/roadmaps').then((m) => m.RoadmapsPage) },
      {
        path: 'roadmaps/:id', title: 'Roadmap', canDeactivate: [(page: RoadmapEditPage) => page.canLeave()],
        loadComponent: () => import('./pages/roadmap-edit/roadmap-edit').then((m) => m.RoadmapEditPage),
      },
      { path: 'ingredients', title: 'Ingredients', loadComponent: () => import('./pages/ingredients/ingredients').then((m) => m.IngredientsPage) },
      { path: 'techniques', title: 'Techniques', loadComponent: () => import('./pages/techniques/techniques').then((m) => m.TechniquesPage) },
      { path: 'connections', title: 'Connections and limits', loadComponent: () => import('./pages/connections/connections').then((m) => m.ConnectionsPage) },
      { path: 'team', title: 'Team', canActivate: [adminGuard], loadComponent: () => import('./pages/team/team').then((m) => m.TeamPage) },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
