import { HttpInterceptorFn } from '@angular/common/http';
import { adminSession, staffSession } from '../services/auth';

/**
 * Agrega la autorización a las peticiones a la API:
 * - Administrador: su token (válido mientras la pestaña siga abierta).
 * - Staff: `Staff <token>` (solo sirve para la lista de ganadores).
 */
export const adminAuthInterceptor: HttpInterceptorFn = (req, next) => {
    if (req.url.includes('/api/')) {
        const adminToken = adminSession.token();
        const staffToken = adminToken ? null : staffSession.token();
        const authorization = adminToken || (staffToken ? `Staff ${staffToken}` : null);

        if (authorization) {
            return next(req.clone({ setHeaders: { Authorization: authorization } }));
        }
    }

    return next(req);
};
