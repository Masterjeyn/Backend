import { Request, Response, NextFunction } from 'express';
import { TokenPayload } from '../types/usuario';

interface AuthenticatedRequest extends Request {
  usuario?: TokenPayload;
}
import jwt from 'jsonwebtoken';

export function validarJWT(req: Request, res: Response, next: NextFunction) {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ mensaje: 'No se proporcionó token de autenticación.' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as TokenPayload;
    (req as AuthenticatedRequest).usuario = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ mensaje: 'Token inválido o expirado.' });
  }
}