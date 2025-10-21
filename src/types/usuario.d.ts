import { Types } from 'mongoose';

export type UserRole = 'administrador' | 'supervisor' | 'tecnico' | 'solicitante' | 'inventario' | 'auditor';

export interface TokenPayload {
  id: string;
  nombre: string;
  email: string;
  rol: UserRole;
  roles?: UserRole[];
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegistroUsuario {
  nombre: string;
  email: string;
  password: string;
  rol?: UserRole;
  roles?: UserRole[];
}

export interface CambioPassword {
  passwordActual: string;
  passwordNuevo: string;
}

export interface Usuario extends RegistroUsuario {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface RequestWithUser extends Request {
  usuario?: TokenPayload;
}