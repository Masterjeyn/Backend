import { Request, Response } from 'express';
import Solicitud from '../modelos/solicitud.model';
import MantenimientoProgramado from '../modelos/mantenimientoProgramado.model';
import Usuario from '../modelos/usuario.model';
import { TokenPayload } from '../types/usuario';

export const crear = async (req: Request, res: Response) => {
  try {
    const usuario = (req as any).usuario as TokenPayload | undefined;
    if (!usuario) return res.status(401).json({ mensaje: 'No autorizado' });

    const { equipo, descripcion, prioridad } = req.body;
    if (!descripcion || typeof descripcion !== 'string' || descripcion.trim().length < 5) {
      return res.status(400).json({ mensaje: 'Descripción inválida' });
    }

    const solicitud = await Solicitud.create({
      solicitante: (usuario as any).id,
      equipo: equipo || undefined,
      descripcion: descripcion.trim(),
      prioridad: prioridad || 'media',
    });

    res.status(201).json(solicitud);
  } catch (error: any) {
    res.status(400).json({ mensaje: error?.message || 'Error al crear solicitud' });
  }
};

export const actualizarEstado = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { estado } = req.body as { estado: string };
    const permitidos = ['nueva', 'en revisión', 'aprobada', 'rechazada', 'programada', 'cerrada'];
    if (!estado || !permitidos.includes(estado)) {
      return res.status(400).json({ mensaje: 'Estado inválido' });
    }
    // Obtener solicitud previa para evaluar transición de estado
    const previa = await Solicitud.findById(id).populate('equipo').populate('solicitante', 'nombre email');
    if (!previa) return res.status(404).json({ mensaje: 'Solicitud no encontrada' });

    // Reglas: solo se puede aprobar una vez y no se puede volver a 'nueva' si ya está 'aprobada'
    if ((previa as any).estado === 'aprobada' && estado === 'nueva') {
      return res.status(400).json({ mensaje: 'No se puede revertir una solicitud aprobada a pendiente.' });
    }
    if (estado === 'aprobada' && ((previa as any).estado === 'aprobada' || (previa as any).mantenimiento)) {
      return res.status(400).json({ mensaje: 'La solicitud ya fue aprobada anteriormente.' });
    }

    const solicitud = await Solicitud.findByIdAndUpdate(
      id,
      { estado },
      { new: true }
    ).populate('equipo').populate('solicitante', 'nombre email');
    if (!solicitud) return res.status(404).json({ mensaje: 'Solicitud no encontrada' });

    // Si pasa de 'nueva' a 'aprobada' => crear mantenimiento programado automáticamente
    if ((previa as any).estado === 'nueva' && estado === 'aprobada') {
      try {
        // Buscar un técnico disponible (simple: primer técnico encontrado)
        const tecnico = await Usuario.findOne({
          $or: [
            { rol: 'tecnico' },
            { roles: { $in: ['tecnico'] } }
          ]
        });

        if (!tecnico) {
          // No técnico disponible: mantener solicitud aprobada pero avisar
          return res.json({
            solicitud,
            aviso: 'Solicitud aprobada, pero no hay técnico disponible para asignar.'
          });
        }

        const fechaProgramada = new Date(Date.now() + 48 * 60 * 60 * 1000); // +48h por defecto
        const mantenimiento = await MantenimientoProgramado.create({
          equipo: (solicitud as any).equipo?._id || (solicitud as any).equipo,
          usuarioAsignado: (tecnico as any)._id,
          fechaProgramada,
          descripcion: (solicitud as any).descripcion || 'Mantenimiento generado por solicitud aprobada',
          estado: 'pendiente'
        });
        // Enlazar mantenimiento a la solicitud para impedir múltiples creaciones
        await Solicitud.findByIdAndUpdate(id, { mantenimiento: (mantenimiento as any)._id });

        return res.json({ solicitud: await Solicitud.findById(id).populate('equipo').populate('solicitante', 'nombre email'), mantenimiento });
      } catch (e: any) {
        return res.json({ solicitud, aviso: 'Solicitud aprobada, pero ocurrió un error al crear el mantenimiento.' });
      }
    }
    res.json(solicitud);
  } catch (error: any) {
    res.status(400).json({ mensaje: error?.message || 'Error al actualizar estado' });
  }
};

export const listarTodas = async (req: Request, res: Response) => {
  try {
    const pagina = parseInt(req.query.pagina as string) || 1;
    const porPagina = parseInt(req.query.porPagina as string) || 10;
    const estado = (req.query.estado as string) || undefined;
    const solicitante = (req.query.solicitante as string) || undefined;

    const filtros: any = {};
    if (estado) filtros.estado = estado;
    if (solicitante) filtros.solicitante = solicitante;

    const total = await Solicitud.countDocuments(filtros);
    const solicitudes = await Solicitud.find(filtros)
      .populate('equipo')
      .populate('solicitante', 'nombre email')
      .sort({ createdAt: -1 })
      .skip((pagina - 1) * porPagina)
      .limit(porPagina);

    res.json({
      solicitudes,
      paginacion: { total, paginas: Math.ceil(total / porPagina), pagina, porPagina }
    });
  } catch (error: any) {
    res.status(400).json({ mensaje: error?.message || 'Error al listar solicitudes' });
  }
};

export const listarPropias = async (req: Request, res: Response) => {
  try {
    const usuario = (req as any).usuario as TokenPayload | undefined;
    if (!usuario) return res.status(401).json({ mensaje: 'No autorizado' });

    const pagina = parseInt(req.query.pagina as string) || 1;
    const porPagina = parseInt(req.query.porPagina as string) || 10;

    const filtros: any = { solicitante: (usuario as any).id };

    const total = await Solicitud.countDocuments(filtros);
    const solicitudes = await Solicitud.find(filtros)
      .populate('equipo')
      .populate('solicitante', 'nombre email')
      .sort({ createdAt: -1 })
      .skip((pagina - 1) * porPagina)
      .limit(porPagina);

    res.json({
      solicitudes,
      paginacion: { total, paginas: Math.ceil(total / porPagina), pagina, porPagina }
    });
  } catch (error: any) {
    res.status(400).json({ mensaje: error?.message || 'Error al listar solicitudes' });
  }
};
