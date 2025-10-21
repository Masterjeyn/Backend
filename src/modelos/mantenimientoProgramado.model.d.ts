import { Document, Model } from 'mongoose';

export interface IMantenimientoProgramado extends Document {
  equipo: string;
  usuarioAsignado: string;
  fechaProgramada: Date;
  descripcion: string;
  estado: 'pendiente' | 'en proceso' | 'realizado' | 'cancelado';
  creadoPor: string;
  fechaCreacion: Date;
  fechaInicio?: Date;
  fechaRealizacion?: Date;
}

declare const MantenimientoProgramado: Model<IMantenimientoProgramado>;
export default MantenimientoProgramado;