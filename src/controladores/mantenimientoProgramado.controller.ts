import { Request, Response } from 'express';
import MantenimientoProgramado from '../modelos/mantenimientoProgramado.model';
import { Socket } from 'socket.io';
import Historial from '../modelos/historial.model';
import { TokenPayload, UserRole } from '../types/usuario';

declare global {
  namespace Express {
    interface Request {
      io?: any;
    }
  }
}

// Listar mantenimientos programados
export const listar = async (req: Request, res: Response) => {
  try {
    const pagina = parseInt(req.query.pagina as string) || 1;
    const porPagina = parseInt(req.query.porPagina as string) || 10;
    const estado = req.query.estado as string;
    const fecha = req.query.fecha as string;
    const equipo = req.query.equipo as string;
    const usuarioAsignado = req.query.usuarioAsignado as string;

    // Construir filtros
  const filtros: any = {};
    if (estado) filtros.estado = estado;
    if (fecha) filtros.fechaProgramada = { $regex: fecha, $options: 'i' };
    if (equipo) filtros.equipo = equipo;
    if (usuarioAsignado) filtros.usuarioAsignado = usuarioAsignado;

    // Obtener total y mantenimientos paginados
    const total = await MantenimientoProgramado.countDocuments(filtros);
    const mantenimientos = await MantenimientoProgramado.find(filtros)
      .populate('equipo')
      .populate('usuarioAsignado')
      .sort({ fechaProgramada: 1 })
      .skip((pagina - 1) * porPagina)
      .limit(porPagina);

    res.json({
      mantenimientos,
      paginacion: {
        total,
        paginas: Math.ceil(total / porPagina),
        pagina,
        porPagina
      }
    });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener mantenimientos', error });
  }
};

// Crear mantenimiento programado
export const crear = async (req: Request, res: Response) => {
  try {
    const mantenimiento = new MantenimientoProgramado(req.body);
    await mantenimiento.save();

    // Historial: mantenimiento programado
    try {
      const actor = (req as any).usuario?.nombre || (req as any).usuario?.email || 'Sistema';
      await Historial.create({
        equipo: mantenimiento.equipo,
        descripcion: `Mantenimiento programado: ${mantenimiento.descripcion}`,
        fecha: new Date(),
        realizadoPor: actor,
      });
    } catch {}

    // Notificar al usuario asignado
    if (req.app.get('io')) {
      req.app.get('io').to(mantenimiento.usuarioAsignado.toString()).emit('notificacion', {
        id: mantenimiento._id,
        mensaje: `Se te ha asignado un nuevo mantenimiento para el equipo ${mantenimiento.equipo}`,
        tipo: 'info'
      });
    }

    res.status(201).json(mantenimiento);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al programar mantenimiento', error });
  }
};

// Actualizar mantenimiento programado
export const actualizar = async (req: Request, res: Response) => {
  try {
    // Preparar la actualización con fechas de seguimiento
    const actualizacion = { ...req.body };

    // Si el estado cambia a 'en proceso', registrar la fecha de inicio
    if (req.body.estado === 'en proceso') {
      actualizacion.fechaInicio = new Date();
    }
    // Si el estado cambia a 'realizado', registrar la fecha de realización
    else if (req.body.estado === 'realizado') {
      const anterior = await MantenimientoProgramado.findById(req.params.id);
      if (!anterior) return res.status(404).json({ mensaje: 'Mantenimiento no encontrado' });

      // Autorización: solo técnico asignado, admin o supervisor
      const actor = (req as any).usuario as TokenPayload | undefined;
      const rol = (actor?.rol || '').toString().toLowerCase();
      const esTecnicoAsignado = actor && String(anterior.usuarioAsignado) === String((actor as any).id);
      const esAdminOSuper = rol === 'administrador' || rol === 'supervisor';
      if (!(esTecnicoAsignado || esAdminOSuper)) {
        return res.status(403).json({ mensaje: 'No autorizado para cerrar este mantenimiento' });
      }

      // Transición válida solo desde 'en proceso'
      if ((anterior as any).estado !== 'en proceso') {
        return res.status(400).json({ mensaje: 'Solo se puede marcar como realizado desde estado "en proceso"' });
      }

      // Validar reporte mínimo
      const reporte = (req.body as any).reporte || {};
      const reqStr = (s: any) => typeof s === 'string' && s.trim().length > 1;
      const faltantes: string[] = [];
      if (!reqStr(reporte.fechaMantenimiento)) faltantes.push('fechaMantenimiento');
      if (!reqStr(reporte.horaInicio)) faltantes.push('horaInicio');
      if (!reqStr(reporte.horaFin)) faltantes.push('horaFin');
      if (!reqStr(reporte.tecnicoResponsable)) faltantes.push('tecnicoResponsable');
      if (!reqStr(reporte.equipoIntervenido)) faltantes.push('equipoIntervenido');
      if (!reqStr(reporte.firmaTecnico)) faltantes.push('firmaTecnico');
      const acts = reporte.actividades && typeof reporte.actividades === 'object' ? Object.values(reporte.actividades) : [];
      if (!acts.some(Boolean)) faltantes.push('actividades');
      if (faltantes.length) {
        return res.status(400).json({ mensaje: 'Reporte incompleto', campos: faltantes });
      }
      // fecha no futura
      const hoy = new Date();
      const fecha = new Date(`${reporte.fechaMantenimiento}T00:00:00`);
      const hoyYMD = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
      if (isNaN(fecha.getTime()) || fecha.getTime() > hoyYMD.getTime()) {
        return res.status(400).json({ mensaje: 'Fecha de mantenimiento inválida' });
      }
      // duración 5m-8h
      const start = new Date(`${reporte.fechaMantenimiento}T${reporte.horaInicio}:00`);
      const end = new Date(`${reporte.fechaMantenimiento}T${reporte.horaFin}:00`);
      const durMs = end.getTime() - start.getTime();
      if (!(durMs > 0)) return res.status(400).json({ mensaje: 'Hora fin debe ser mayor que hora inicio' });
      if (durMs < 5 * 60 * 1000) return res.status(400).json({ mensaje: 'Duración mínima 5 minutos' });
      if (durMs > 8 * 60 * 60 * 1000) return res.status(400).json({ mensaje: 'Duración máxima 8 horas' });

      // reglas condicionales
      const obsOk = (reporte.observaciones && reporte.observaciones.trim().length > 0) || false;
      const recOk = (reporte.recomendaciones && reporte.recomendaciones.trim().length > 0) || false;
      if (reporte.actividades && reporte.actividades.eliminarTemporales && !obsOk) {
        return res.status(400).json({ mensaje: 'Describa respaldo/acciones en observaciones' });
      }
      if ((reporte.actividades?.actualizacionSO || reporte.actividades?.actualizacionDrivers) && !(obsOk || recOk)) {
        return res.status(400).json({ mensaje: 'Indique versión/acciones en observaciones o recomendaciones' });
      }

      actualizacion.fechaRealizacion = new Date();
      (actualizacion as any).completedAt = new Date();
      (actualizacion as any).completedBy = (actor as any)?.id || null;
    }

    const anterior = await MantenimientoProgramado.findById(req.params.id);
    const mantenimiento = await MantenimientoProgramado.findByIdAndUpdate(
      req.params.id,
      actualizacion,
      { new: true }
    ).populate('equipo').populate('usuarioAsignado');

    if (!mantenimiento) return res.status(404).json({ mensaje: 'Mantenimiento no encontrado' });

    // Historial: registrar cambios relevantes (estado/fecha programada)
    try {
      const actor = (req as any).usuario?.nombre || (req as any).usuario?.email || 'Sistema';
      // Cambio de estado
      if (req.body.estado) {
        const estado = req.body.estado as string;
        const mapaMsg: Record<string, string> = {
          'en proceso': 'Mantenimiento en proceso',
          'realizado': 'Mantenimiento realizado',
          'cancelado': 'Mantenimiento cancelado',
          'pendiente': 'Mantenimiento marcado como pendiente',
        };
        const msg = mapaMsg[estado] || `Estado actualizado: ${estado}`;
        await Historial.create({
          equipo: (mantenimiento as any).equipo,
          descripcion: `${msg}: ${mantenimiento.descripcion}`,
          fecha: new Date(),
          realizadoPor: actor,
        });
      }
      // Si se cerró con reporte, registrar resumen extendido
      if ((req.body as any).estado === 'realizado' && (req.body as any).reporte) {
        const rep = (req.body as any).reporte;
        const start = new Date(`${rep.fechaMantenimiento}T${rep.horaInicio}:00`);
        const end = new Date(`${rep.fechaMantenimiento}T${rep.horaFin}:00`);
        const mins = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
        const acts = rep.actividades && typeof rep.actividades === 'object' ? Object.keys(rep.actividades).filter(k => !!rep.actividades[k]) : [];
        const resumen = `Duración: ${mins} min. Actividades: ${acts.join(', ') || 'N/A'}`;
        await Historial.create({
          equipo: (mantenimiento as any).equipo,
          descripcion: `Reporte de mantenimiento cerrado. ${resumen}`,
          fecha: new Date(),
          realizadoPor: actor,
        });
      }
      // Reprogramado: cambia la fecha programada
      if (
        anterior?.fechaProgramada &&
        mantenimiento?.fechaProgramada &&
        anterior.fechaProgramada.getTime() !== mantenimiento.fechaProgramada.getTime()
      ) {
        await Historial.create({
          equipo: (mantenimiento as any).equipo,
          descripcion: `Mantenimiento reprogramado: ${anterior.fechaProgramada.toLocaleDateString()} → ${mantenimiento.fechaProgramada.toLocaleDateString()}`,
          fecha: new Date(),
          realizadoPor: actor,
        });
      }
    } catch {}

    // Notificar cambios relevantes
    if (req.app.get('io')) {
      if (req.body.estado) {
        const equipoInfo = mantenimiento.equipo as any;
        req.app.get('io').to(mantenimiento.usuarioAsignado.toString()).emit('notificacion', {
          id: mantenimiento._id,
          mensaje: `El mantenimiento del equipo ${equipoInfo.nombre || equipoInfo._id} ha sido marcado como ${req.body.estado}`,
          tipo: req.body.estado === 'cancelado' ? 'error' : 'info'
        });
      }

      // Notificar a todos los interesados
      req.app.get('io').emit('mantenimiento_actualizado', mantenimiento);
    }

    res.json(mantenimiento);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al actualizar mantenimiento', error });
  }
};

// Eliminar mantenimiento programado
export const eliminar = async (req: Request, res: Response) => {
  try {
    const mantenimiento = await MantenimientoProgramado.findByIdAndDelete(req.params.id)
      .populate('equipo').populate('usuarioAsignado');

    if (!mantenimiento) return res.status(404).json({ mensaje: 'Mantenimiento no encontrado' });

    // Historial: registrar eliminación (asumimos cancelación definitiva)
    try {
      const actor = (req as any).usuario?.nombre || (req as any).usuario?.email || 'Sistema';
      const equipoInfo = mantenimiento.equipo as any;
      await Historial.create({
        equipo: equipoInfo?._id || mantenimiento.equipo,
        descripcion: `Mantenimiento programado eliminado: ${mantenimiento.descripcion}`,
        fecha: new Date(),
        realizadoPor: actor,
      });
    } catch {}

    // Notificar eliminación
    if (req.app.get('io')) {
      const equipoInfo = mantenimiento.equipo as any;
      req.app.get('io').to(mantenimiento.usuarioAsignado.toString()).emit('notificacion', {
        id: mantenimiento._id,
        mensaje: `El mantenimiento programado para el equipo ${equipoInfo.nombre || equipoInfo._id} ha sido eliminado`,
        tipo: 'warning'
      });
    }

    res.json({ mensaje: 'Mantenimiento eliminado' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al eliminar mantenimiento', error });
  }
};

// Reasignar mantenimiento (admin/supervisor)
export const reasignar = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { usuarioAsignado } = req.body as { usuarioAsignado: string };
    if (!usuarioAsignado) return res.status(400).json({ mensaje: 'usuarioAsignado es requerido' });
    const mantenimiento = await MantenimientoProgramado.findByIdAndUpdate(
      id,
      { usuarioAsignado },
      { new: true }
    ).populate('equipo').populate('usuarioAsignado');
    if (!mantenimiento) return res.status(404).json({ mensaje: 'Mantenimiento no encontrado' });
    return res.json(mantenimiento);
  } catch (error) {
    return res.status(400).json({ mensaje: 'Error al reasignar mantenimiento', error });
  }
};

// Solicitar reprogramación (técnico asignado/admin/supervisor)
export const solicitarReprogramacion = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { nuevaFechaPropuesta, motivoReprogramacion } = req.body as { nuevaFechaPropuesta: string; motivoReprogramacion: string };
    if (!nuevaFechaPropuesta || !motivoReprogramacion) return res.status(400).json({ mensaje: 'Datos incompletos' });

    const mantenimiento = await MantenimientoProgramado.findById(id).populate('equipo').populate('usuarioAsignado');
    if (!mantenimiento) return res.status(404).json({ mensaje: 'Mantenimiento no encontrado' });

    const actor = (req as any).usuario as TokenPayload | undefined;
    const rol = actor?.rol as UserRole | undefined;
    const esTecnico = rol === 'tecnico';
    if (esTecnico && String(mantenimiento.usuarioAsignado) !== String(actor?.id)) {
      return res.status(403).json({ mensaje: 'Solo el técnico asignado puede solicitar reprogramación' });
    }

    (mantenimiento as any).estado = 'por autorizar';
    (mantenimiento as any).nuevaFechaPropuesta = new Date(nuevaFechaPropuesta);
    (mantenimiento as any).motivoReprogramacion = motivoReprogramacion?.trim();
    await mantenimiento.save();

    try {
      const actorNombre = (actor as any)?.nombre || (actor as any)?.email || 'Sistema';
      await Historial.create({
        equipo: (mantenimiento as any).equipo,
        descripcion: `Solicitud de reprogramación: ${mantenimiento.descripcion}`,
        fecha: new Date(),
        realizadoPor: actorNombre,
      });
    } catch {}

    return res.json(mantenimiento);
  } catch (error) {
    return res.status(400).json({ mensaje: 'Error al solicitar reprogramación', error });
  }
};

// Autorizar reprogramación (admin/supervisor)
export const autorizarReprogramacion = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const mantenimiento = await MantenimientoProgramado.findById(id).populate('equipo').populate('usuarioAsignado');
    if (!mantenimiento) return res.status(404).json({ mensaje: 'Mantenimiento no encontrado' });
    if (!(mantenimiento as any).nuevaFechaPropuesta) return res.status(400).json({ mensaje: 'No hay solicitud de reprogramación' });

    (mantenimiento as any).fechaProgramada = (mantenimiento as any).nuevaFechaPropuesta;
    (mantenimiento as any).nuevaFechaPropuesta = null;
    (mantenimiento as any).motivoReprogramacion = null;
    (mantenimiento as any).estado = 'pendiente';
    await mantenimiento.save();

    try {
      const actor = (req as any).usuario as TokenPayload | undefined;
      const actorNombre = (actor as any)?.nombre || (actor as any)?.email || 'Sistema';
      await Historial.create({
        equipo: (mantenimiento as any).equipo,
        descripcion: `Reprogramación autorizada: ${mantenimiento.descripcion}`,
        fecha: new Date(),
        realizadoPor: actorNombre,
      });
    } catch {}

    return res.json(mantenimiento);
  } catch (error) {
    return res.status(400).json({ mensaje: 'Error al autorizar reprogramación', error });
  }
};

// Rechazar reprogramación (admin/supervisor)
export const rechazarReprogramacion = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const mantenimiento = await MantenimientoProgramado.findById(id).populate('equipo').populate('usuarioAsignado');
    if (!mantenimiento) return res.status(404).json({ mensaje: 'Mantenimiento no encontrado' });

    (mantenimiento as any).nuevaFechaPropuesta = null;
    (mantenimiento as any).motivoReprogramacion = null;
    (mantenimiento as any).estado = 'pendiente';
    await mantenimiento.save();

    try {
      const actor = (req as any).usuario as TokenPayload | undefined;
      const actorNombre = (actor as any)?.nombre || (actor as any)?.email || 'Sistema';
      await Historial.create({
        equipo: (mantenimiento as any).equipo,
        descripcion: `Reprogramación rechazada: ${mantenimiento.descripcion}`,
        fecha: new Date(),
        realizadoPor: actorNombre,
      });
    } catch {}

    return res.json(mantenimiento);
  } catch (error) {
    return res.status(400).json({ mensaje: 'Error al rechazar reprogramación', error });
  }
};