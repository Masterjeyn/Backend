import { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';

export const validarId = (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  if (!Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      mensaje: 'Id no válido'
    });
  }

  next();
};