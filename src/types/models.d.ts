import { Document, Model, Types } from 'mongoose';
import { UserRole } from './usuario';

// Interfaz base para todos los documentos
interface BaseDocument extends Document {
  createdAt: Date;
  updatedAt: Date;
}

// Interfaces para los modelos
export interface IEquipo extends BaseDocument {
  nombre: string;
  marca: string;
  modelo: string;
  numeroSerie: string;
  ubicacion: string;
  estado: 'Activo' | 'Inactivo';
  tipo: string;
  fechaAlta: Date;
}

export interface IMantenimientoProgramado extends BaseDocument {
  equipo: Types.ObjectId | IEquipo;
  usuarioAsignado: Types.ObjectId | IUsuario;
  fechaProgramada: Date;
  descripcion: string;
  estado: 'pendiente' | 'en proceso' | 'realizado' | 'cancelado' | 'por autorizar';
  creadoPor?: Types.ObjectId | IUsuario;
  fechaCreacion: Date;
  fechaInicio?: Date;
  fechaRealizacion?: Date;
  nuevaFechaPropuesta?: Date | null;
  motivoReprogramacion?: string | null;
  motivoCancelacion?: string | null;
  periodicidad?: {
    tipo: 'diario' | 'semanal' | 'mensual' | 'trimestral' | 'semestral' | 'anual';
    valor: number;
  };
}

export interface IHistorial extends BaseDocument {
  equipo: Types.ObjectId | IEquipo;
  mantenimiento: Types.ObjectId | IMantenimientoProgramado;
  fecha: Date;
  tareas: string[];
  tecnico: Types.ObjectId | IUsuario;
  observaciones?: string;
  fotos?: string[];
}

export interface IUsuario extends BaseDocument {
  nombre: string;
  email: string;
  password: string;
  rol: UserRole;
  compararPassword(password: string): Promise<boolean>;
}

// Métodos estáticos
export interface IUsuarioModel extends Model<IUsuario> {
  findByEmail(email: string): Promise<IUsuario | null>;
}