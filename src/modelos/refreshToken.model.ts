import { Schema, model, Document } from 'mongoose';

export interface IRefreshToken extends Document {
  usuario: Schema.Types.ObjectId;
  token: string;
  creado: Date;
  expiracion: Date;
}

const RefreshTokenSchema = new Schema<IRefreshToken>({
  usuario: { type: Schema.Types.ObjectId, ref: 'Usuario', required: true },
  token: { type: String, required: true, unique: true },
  creado: { type: Date, default: Date.now },
  expiracion: { type: Date, required: true }
});

export default model<IRefreshToken>('RefreshToken', RefreshTokenSchema);
