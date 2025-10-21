import mongoose, { Schema } from 'mongoose';

const solicitudSchema = new Schema({
  solicitante: {
    type: Schema.Types.ObjectId,
    ref: 'Usuario',
    required: [true, 'El solicitante es requerido']
  },
  equipo: {
    type: Schema.Types.ObjectId,
    ref: 'Equipo',
    required: false,
  },
  mantenimiento: {
    type: Schema.Types.ObjectId,
    ref: 'MantenimientoProgramado',
    default: null,
  },
  descripcion: {
    type: String,
    required: [true, 'La descripción es requerida'],
    trim: true,
    minlength: [5, 'La descripción debe tener al menos 5 caracteres']
  },
  prioridad: {
    type: String,
    enum: {
      values: ['baja', 'media', 'alta'],
      message: '{VALUE} no es una prioridad válida'
    },
    default: 'media'
  },
  estado: {
    type: String,
    enum: {
      values: ['nueva', 'en revisión', 'aprobada', 'rechazada', 'programada', 'cerrada'],
      message: '{VALUE} no es un estado válido'
    },
    default: 'nueva'
  },
  observaciones: {
    type: String,
    default: null,
  },
  fechaCreacion: {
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

solicitudSchema.index({ solicitante: 1, estado: 1, createdAt: -1 });

const Solicitud = mongoose.model('Solicitud', solicitudSchema);
export default Solicitud;
