import { Request, Response } from 'express';
import MantenimientoProgramado from '../modelos/mantenimientoProgramado.model';
import {
  FiltroFechaQuery,
  FiltroFechaAggregation,
  ResumenEstado,
  ResumenMensual,
  ResumenEquipo,
  ResumenUsuario
} from '../types/estadisticas';

// Obtener resumen de mantenimientos por estado
export const obtenerResumenEstados = async (req: Request<{}, {}, {}, FiltroFechaQuery>, res: Response) => {
  try {
    const { fechaInicio, fechaFin } = req.query;
    const filtroFecha: FiltroFechaAggregation = {};
    
    if (fechaInicio || fechaFin) {
      filtroFecha.fechaProgramada = {};
      if (fechaInicio) filtroFecha.fechaProgramada.$gte = new Date(fechaInicio as string);
      if (fechaFin) filtroFecha.fechaProgramada.$lte = new Date(fechaFin as string);
    }

    const resumen: ResumenEstado[] = await MantenimientoProgramado.aggregate([
      {
        $match: filtroFecha
      },
      {
        $group: {
          _id: '$estado',
          total: { $sum: 1 },
          // Calcular tiempo promedio de resolución para mantenimientos realizados
          tiempoPromedioResolucion: {
            $avg: {
              $cond: [
                { $eq: ['$estado', 'realizado'] },
                {
                  $divide: [
                    { $subtract: ['$fechaRealizacion', '$fechaCreacion'] },
                    3600000 // Convertir de milisegundos a horas
                  ]
                },
                null
              ]
            }
          },
          // Calcular tiempo promedio de respuesta para mantenimientos en proceso o realizados
          tiempoPromedioRespuesta: {
            $avg: {
              $cond: [
                { $or: [
                  { $eq: ['$estado', 'en proceso'] },
                  { $eq: ['$estado', 'realizado'] }
                ]},
                {
                  $divide: [
                    { $subtract: ['$fechaInicio', '$fechaCreacion'] },
                    3600000 // Convertir de milisegundos a horas
                  ]
                },
                null
              ]
            }
          }
        }
      },
      {
        $project: {
          estado: '$_id',
          total: 1,
          tiempoPromedioResolucion: { $round: ['$tiempoPromedioResolucion', 2] },
          tiempoPromedioRespuesta: { $round: ['$tiempoPromedioRespuesta', 2] },
          _id: 0
        }
      }
    ]);
    
    res.json(resumen);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener estadísticas de estados', error });
  }
};

// Obtener mantenimientos por mes
export const obtenerMantenimientosPorMes = async (req: Request<{}, {}, {}, FiltroFechaQuery>, res: Response) => {
  try {
    const { fechaInicio, fechaFin } = req.query;
    const filtroFecha: FiltroFechaAggregation = {};
    
    if (fechaInicio || fechaFin) {
      filtroFecha.fechaProgramada = {};
      if (fechaInicio) filtroFecha.fechaProgramada.$gte = new Date(fechaInicio as string);
      if (fechaFin) filtroFecha.fechaProgramada.$lte = new Date(fechaFin as string);
    }

    const resumen: ResumenMensual[] = await MantenimientoProgramado.aggregate([
      {
        $match: filtroFecha
      },
      {
        $group: {
          _id: {
            year: { $year: '$fechaProgramada' },
            month: { $month: '$fechaProgramada' }
          },
          total: { $sum: 1 },
          completados: {
            $sum: { $cond: [{ $eq: ['$estado', 'realizado'] }, 1, 0] }
          },
          pendientes: {
            $sum: { $cond: [{ $eq: ['$estado', 'pendiente'] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          fecha: {
            $dateFromParts: {
              year: '$_id.year',
              month: '$_id.month',
              day: 1
            }
          },
          total: 1,
          completados: 1,
          pendientes: 1,
          _id: 0
        }
      },
      { $sort: { fecha: 1 } }
    ]);
    
    res.json(resumen);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener estadísticas por mes', error });
  }
};

// Obtener equipos con más mantenimientos
export const obtenerEquiposConMasMantenimientos = async (_req: Request<{}, {}, {}, FiltroFechaQuery>, res: Response) => {
  try {
    const resumen: ResumenEquipo[] = await MantenimientoProgramado.aggregate([
      {
        $lookup: {
          from: 'equipos',
          localField: 'equipo',
          foreignField: '_id',
          as: 'equipoInfo'
        }
      },
      {
        $unwind: '$equipoInfo'
      },
      {
        $group: {
          _id: '$equipo',
          nombreEquipo: { $first: '$equipoInfo.nombre' },
          total: { $sum: 1 },
          realizados: {
            $sum: { $cond: [{ $eq: ['$estado', 'realizado'] }, 1, 0] }
          },
          pendientes: {
            $sum: { $cond: [{ $eq: ['$estado', 'pendiente'] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          equipo: '$_id',
          nombreEquipo: 1,
          total: 1,
          realizados: 1,
          pendientes: 1,
          _id: 0
        }
      },
      { $sort: { total: -1 } },
      { $limit: 10 }
    ]);
    
    res.json(resumen);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener estadísticas de equipos', error });
  }
};

// Obtener usuarios más activos (con más mantenimientos asignados)
export const obtenerUsuariosMasActivos = async (_req: Request<{}, {}, {}, FiltroFechaQuery>, res: Response) => {
  try {
    const resumen: ResumenUsuario[] = await MantenimientoProgramado.aggregate([
      {
        $lookup: {
          from: 'usuarios',
          localField: 'usuarioAsignado',
          foreignField: '_id',
          as: 'usuarioInfo'
        }
      },
      {
        $unwind: '$usuarioInfo'
      },
      {
        $group: {
          _id: '$usuarioAsignado',
          nombreUsuario: { $first: '$usuarioInfo.nombre' },
          total: { $sum: 1 },
          completados: {
            $sum: { $cond: [{ $eq: ['$estado', 'realizado'] }, 1, 0] }
          },
          enProceso: {
            $sum: { $cond: [{ $eq: ['$estado', 'en proceso'] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          usuario: '$_id',
          nombreUsuario: 1,
          total: 1,
          completados: 1,
          enProceso: 1,
          porcentajeCompletado: {
            $multiply: [
              { $divide: ['$completados', { $max: ['$total', 1] }] },
              100
            ]
          },
          _id: 0
        }
      },
      { $sort: { total: -1 } },
      { $limit: 10 }
    ]);
    
    res.json(resumen);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener estadísticas de usuarios', error });
  }
};