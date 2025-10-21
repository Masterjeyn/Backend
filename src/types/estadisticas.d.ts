import { Types } from 'mongoose';

export interface FiltroFechaQuery {
  fechaInicio?: string;
  fechaFin?: string;
}

export interface FiltroFechaAggregation {
  fechaProgramada?: {
    $gte?: Date;
    $lte?: Date;
  };
}

export interface ResumenEstado {
  estado: string;
  total: number;
  tiempoPromedioResolucion?: number;
  tiempoPromedioRespuesta?: number;
}

export interface ResumenMensual {
  fecha: Date;
  total: number;
  completados: number;
  pendientes: number;
}

export interface ResumenEquipo {
  equipo: Types.ObjectId;
  nombreEquipo: string;
  total: number;
  realizados: number;
  pendientes: number;
}

export interface ResumenUsuario {
  usuario: Types.ObjectId;
  nombreUsuario: string;
  total: number;
  completados: number;
  enProceso: number;
  porcentajeCompletado: number;
}