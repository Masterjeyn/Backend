import mongoose, { Schema } from 'mongoose';
import bcrypt from 'bcryptjs';
import { IUsuario, IUsuarioModel } from '../types/models';
import { UserRole } from '../types/usuario';

const usuarioSchema = new Schema({
  nombre: { 
    type: String, 
    required: [true, 'El nombre es requerido'],
    trim: true
  },
  email: { 
    type: String, 
    required: [true, 'El email es requerido'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Por favor ingrese un email válido']
  },
  password: { 
    type: String, 
    required: [true, 'La contraseña es requerida'],
    minlength: [6, 'La contraseña debe tener al menos 6 caracteres']
  },
  rol: { 
    type: String, 
    enum: {
      values: ['administrador', 'supervisor', 'tecnico', 'solicitante', 'inventario', 'auditor'] as UserRole[],
      message: '{VALUE} no es un rol válido'
    },
    default: 'tecnico'
  },
  roles: {
    type: [String],
    enum: {
      values: ['administrador', 'supervisor', 'tecnico', 'solicitante', 'inventario', 'auditor'] as UserRole[],
      message: '{VALUE} no es un rol válido'
    },
    default: undefined
  },
  identificacion: {
    type: String,
    trim: true,
    default: ''
  },
  sexo: {
    type: String,
    enum: ['masculino', 'femenino', 'otro', 'prefiero_no_decir', ''],
    default: ''
  },
  activo: {
    type: Boolean,
    default: true
  },
  fotoUrl: {
    type: String,
    trim: true,
    default: ''
  }
}, {
  timestamps: true,
  toJSON: {
    transform: (doc, ret) => {
      delete ret.password;
      delete ret.__v;
      return ret;
    }
  }
});

// Middleware para hashear la contraseña antes de guardar
usuarioSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  try {
    this.password = await bcrypt.hash(this.password, 10);
    next();
  } catch (error) {
    next(error as Error);
  }
});

// Método para comparar contraseñas
usuarioSchema.methods.compararPassword = async function(password: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, this.password);
  } catch (error) {
    throw new Error('Error al comparar contraseñas');
  }
};

// Método estático para buscar por email
usuarioSchema.statics.findByEmail = function(email: string) {
  return this.findOne({ email: email.toLowerCase() });
};

const Usuario = mongoose.model<IUsuario, IUsuarioModel>('Usuario', usuarioSchema);
export default Usuario;