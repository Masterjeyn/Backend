
export interface MantenimientoDocument extends Document {
  equipo: Types.ObjectId;
  tipo: string;
  frecuencia: string;
  proximaFecha: Date;
  estado: 'pendiente' | 'realizado' | 'atrasado';
  observaciones?: string;
  createdAt?: Date;
  updatedAt?: Date;
}



import mongoose, { Document, Schema, Types } from 'mongoose';



const mantenimientoSchema = new Schema<MantenimientoDocument>({
  equipo: { type: Schema.Types.ObjectId, ref: 'Equipo', required: true },
  tipo: { type: String, required: true }, // preventivo, correctivo, etc.
  frecuencia: { type: String, required: true }, // mensual, trimestral, etc.
  proximaFecha: { type: Date, required: true },
  estado: { type: String, enum: ['pendiente', 'realizado', 'atrasado'], default: 'pendiente' },
  observaciones: { type: String },
}, {
  timestamps: true
});

const Mantenimiento = mongoose.model<MantenimientoDocument>('Mantenimiento', mantenimientoSchema);
export default Mantenimiento;
