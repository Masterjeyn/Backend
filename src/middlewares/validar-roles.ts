import { Request, Response, NextFunction } from 'express';

import { UserRole } from '../types/usuario';

export const validarRoles = (roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.usuario) {
      return res.status(500).json({
        mensaje: 'Se quiere verificar el rol sin validar el token primero'
      });
    }

    if (!roles.includes(req.usuario.rol)) {
      return res.status(403).json({
        mensaje: `El servicio requiere uno de estos roles: ${roles.join(', ')}`
      });
    }

    next();
  };
};