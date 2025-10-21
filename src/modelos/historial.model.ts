import mongoose, { Schema } from 'mongoose';

const historialSchema = new Schema(
  {
    equipo: { type: Schema.Types.ObjectId, ref: 'Equipo', required: true },
    descripcion: { type: String, required: [true, 'La descripción es requerida'] },
    fecha: { type: Date, required: [true, 'La fecha es requerida'], default: Date.now },
    realizadoPor: { type: String, required: [true, 'El responsable es requerido'] },
    tipoEvento: {
      type: String,
      enum: {
        values: ['programado','en_proceso','realizado','cancelado','reprogramado','eliminado','creado','pendiente'],
        message: '{VALUE} no es un tipo de evento válido'
      },
      required: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

historialSchema.index({ equipo: 1, fecha: -1 });
historialSchema.index({ tipoEvento: 1 });

const Historial = mongoose.model('Historial', historialSchema);
export default Historial;