import { Routes } from '@angular/router';
import { LoginComponent } from './login.component';
import { GamePlayerComponent } from './game-player.component';
import { GameSelectionComponent } from './game-selection.component';
import { AdminGuard, StaffGuard } from './guards/admin.guard';

/**
 * Las pantallas de jugador van en el paquete inicial. Las de administración y staff
 * se descargan solo al abrirlas (loadComponent): los celulares cargan menos código.
 */
export const routes: Routes = [
    { path: '', component: LoginComponent },
    { path: 'games', component: GameSelectionComponent },
    { path: 'game/:gameId', component: GamePlayerComponent },
    {
        path: 'admin/login',
        loadComponent: () => import('./admin-login.component').then(m => m.AdminLoginComponent)
    },
    {
        path: 'admin/games',
        loadComponent: () => import('./admin-games.component').then(m => m.AdminGamesComponent),
        canActivate: [AdminGuard]
    },
    {
        path: 'admin/create-game',
        loadComponent: () => import('./admin-create-game.component').then(m => m.AdminCreateGameComponent),
        canActivate: [AdminGuard]
    },
    {
        path: 'admin/host/:gameId',
        loadComponent: () => import('./host-screen.component').then(m => m.HostScreenComponent),
        canActivate: [AdminGuard]
    },
    {
        path: 'admin/game/:id/questions',
        loadComponent: () => import('./admin-questions.component').then(m => m.AdminQuestionsComponent),
        canActivate: [AdminGuard]
    },
    {
        path: 'admin/winners',
        loadComponent: () => import('./admin-winners.component').then(m => m.AdminWinnersComponent),
        canActivate: [AdminGuard]
    },
    {
        path: 'admin/settings',
        loadComponent: () => import('./admin-settings.component').then(m => m.AdminSettingsComponent),
        canActivate: [AdminGuard]
    },
    {
        path: 'admin/motivation',
        loadComponent: () => import('./admin-motivation.component').then(m => m.AdminMotivationComponent),
        canActivate: [AdminGuard]
    },
    {
        path: 'admin/staff',
        loadComponent: () => import('./admin-staff.component').then(m => m.AdminStaffComponent),
        canActivate: [AdminGuard]
    },
    // Panel de premios del staff (misma vista de ganadores)
    {
        path: 'staff/winners',
        loadComponent: () => import('./admin-winners.component').then(m => m.AdminWinnersComponent),
        canActivate: [StaffGuard]
    },
    { path: '**', redirectTo: '' }
];
