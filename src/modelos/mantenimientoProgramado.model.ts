import mongoose, { Schema } from 'mongoose';
import { IMantenimientoProgramado } from '../types/models';

const periodicidadSchema = new Schema({
  tipo: {
    type: String,
    enum: {
      values: ['diario', 'semanal', 'mensual', 'trimestral', 'semestral', 'anual'],
      message: '{VALUE} no es un tipo de periodicidad válido'
    },
    required: [true, 'El tipo de periodicidad es requerido']
  },
  valor: {
    type: Number,
    required: [true, 'El valor de periodicidad es requerido'],
    min: [1, 'El valor debe ser mayor a 0']
  }
}, { _id: false });

const mantenimientoProgramadoSchema = new Schema({
  equipo: { 
    type: Schema.Types.ObjectId, 
    ref: 'Equipo', 
    required: [true, 'El equipo es requerido'] 
  },
  usuarioAsignado: { 
    type: Schema.Types.ObjectId, 
    ref: 'Usuario', 
    required: [true, 'El usuario asignado es requerido'] 
  },
  fechaProgramada: { 
    type: Date, 
    required: [true, 'La fecha programada es requerida'] 
  },
  descripcion: { 
    type: String, 
    required: [true, 'La descripción es requerida'],
    trim: true 
  },
  estado: { 
    type: String, 
    enum: {
      values: ['pendiente', 'en proceso', 'realizado', 'cancelado', 'por autorizar'],
      message: '{VALUE} no es un estado válido'
    },
    default: 'pendiente' 
  },
  creadoPor: { 
    type: Schema.Types.ObjectId, 
    ref: 'Usuario' 
  },
  fechaCreacion: { 
    type: Date, 
    default: Date.now 
  },
  fechaInicio: { 
    type: Date 
  },
  fechaRealizacion: { 
    type: Date 
  },
  completedAt: {
    type: Date,
    default: null
  },
  completedBy: {
    type: Schema.Types.ObjectId,
    ref: 'Usuario',
    default: null
  },
  nuevaFechaPropuesta: {
    type: Date,
    default: null
  },
  motivoReprogramacion: {
    type: String,
    default: null
  },
  motivoCancelacion: {
    type: String,
    default: null
  },
  reporte: {
    type: new Schema({
      fechaMantenimiento: { type: String },
      horaInicio: { type: String },
      horaFin: { type: String },
      tecnicoResponsable: { type: String },
      equipoIntervenido: { type: String },
      ubicacionEquipo: { type: String },
      actividades: { type: Schema.Types.Mixed },
      observaciones: { type: String },
      recomendaciones: { type: String },
      firmaTecnico: { type: String },
      firmaResponsable: { type: String },
      adjuntos: { type: [String], default: [] }
    }, { _id: false }),
    default: null
  },
  periodicidad: {
      type: periodicidadSchema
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
mantenimientoProgramadoSchema.index({ equipo: 1, fechaProgramada: 1 });
mantenimientoProgramadoSchema.index({ usuarioAsignado: 1, estado: 1 });
mantenimientoProgramadoSchema.index({ estado: 1, fechaProgramada: 1 });

// Middleware para validar fechas
mantenimientoProgramadoSchema.pre('save', function(next) {
  if (this.estado === 'realizado' && !this.fechaRealizacion) {
    this.fechaRealizacion = new Date();
  }
  if (this.estado === 'en proceso' && !this.fechaInicio) {
    this.fechaInicio = new Date();
  }
  if (this.isModified('estado') && this.estado === 'pendiente') {
    this.fechaInicio = undefined;
    this.fechaRealizacion = undefined;
  }
  next();
});

const MantenimientoProgramado = mongoose.model<IMantenimientoProgramado>('MantenimientoProgramado', mantenimientoProgramadoSchema);
export default MantenimientoProgramado;