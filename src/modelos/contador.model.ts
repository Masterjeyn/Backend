import mongoose, { Schema, Document } from 'mongoose';

export interface IContador extends Document {
  _id: string; // nombre de la secuencia, ej: 'equipo.numeroActivo'
  seq: number;
}

const contadorSchema = new Schema<IContador>({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 }
});

const Contador = mongoose.model<IContador>('Contador', contadorSchema);
export default Contador;
