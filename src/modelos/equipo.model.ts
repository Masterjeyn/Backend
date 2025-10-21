import mongoose, { Schema } from 'mongoose';
import { IEquipo } from '../types/models';

const equipoSchema = new Schema({
  nombre: { 
    type: String, 
    required: [true, 'El nombre es requerido'],
    trim: true
  },
  numeroActivo: {
    type: Number,
    unique: true,
    sparse: true
  },
  marca: { 
    type: String, 
    required: [true, 'La marca es requerida'],
    trim: true
  },
  modelo: { 
    type: String, 
    required: [true, 'El modelo es requerido'],
    trim: true
  },
  numeroSerie: { 
    type: String, 
    required: [true, 'El número de serie es requerido'],
    unique: true,
    trim: true
  },
  ubicacion: { 
    type: String, 
    required: [true, 'La ubicación es requerida'],
    trim: true
  },
  estado: { 
    type: String, 
    enum: {
      values: ['Activo', 'Inactivo'],
      message: '{VALUE} no es un estado válido'
    },
    default: 'Activo'
  },
  tipo: {
    type: String,
    required: [true, 'El tipo de equipo es requerido'],
    trim: true
  },
  // Especificaciones técnicas opcionales
  sistemaOperativo: {
    type: String,
    trim: true
  },
  almacenamiento: {
    type: String,
    trim: true
  },
  tipoDisco: {
    type: String,
    trim: true
  },
  ram: {
    type: String,
    trim: true
  },
  tipoRam: {
    type: String,
    trim: true
  },
  fechaAlta: { 
    type: Date, 
    default: Date.now 
  }
}, {
  timestamps: true,
  toJSON: {
    transform: (doc, ret) => {
      delete ret.__v;
      return ret;
    }
  }
});

// Índices para búsquedas eficientes
equipoSchema.index({ numeroSerie: 1 }, { unique: true });
equipoSchema.index({ numeroActivo: 1 }, { unique: true, sparse: true });
equipoSchema.index({ nombre: 'text', marca: 'text', modelo: 'text' });
equipoSchema.index({ estado: 1 });
equipoSchema.index({ tipo: 1 });

const Equipo = mongoose.model<IEquipo>('Equipo', equipoSchema);
export default Equipo;