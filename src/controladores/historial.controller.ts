import { Request, Response } from 'express';
import Historial from '../modelos/historial.model';

// Listar historial por equipo
export const listarPorEquipo = async (req: Request, res: Response) => {
  try {
    const { equipoId } = req.params as { equipoId: string };
    const pagina = parseInt((req.query.pagina as string) || '') || 0;
    const porPagina = parseInt((req.query.porPagina as string) || '') || 0;
    const desde = req.query.desde as string | undefined;
    const hasta = req.query.hasta as string | undefined;
    const tipoEvento = req.query.tipoEvento as string | undefined;

    const filtro: Record<string, unknown> = { equipo: equipoId };
    if (desde || hasta) {
      filtro.fecha = {} as Record<string, unknown>;
      if (desde) (filtro.fecha as any).$gte = new Date(desde);
      if (hasta) (filtro.fecha as any).$lte = new Date(hasta);
    }
    if (tipoEvento) {
      filtro.tipoEvento = tipoEvento;
    }

    // Si se solicita paginación, devolver con metadatos
    if (pagina > 0 && porPagina > 0) {
      const total = await Historial.countDocuments(filtro);
      const data = await Historial.find(filtro)
        .sort({ fecha: -1 })
        .skip((pagina - 1) * porPagina)
        .limit(porPagina)
        .lean();
      return res.json({
        data,
        paginacion: {
          total,
          paginas: Math.ceil(total / porPagina),
          pagina,
          porPagina,
        },
      });
    }

    // Sin paginación: devolver arreglo simple (compatibilidad hacia atrás)
    const registros = await Historial.find(filtro).sort({ fecha: -1 }).lean();
    res.json(registros);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener historial', error });
  }
};

// Crear registro de historial
export const crear = async (req: Request, res: Response) => {
  try {
    const { equipo, descripcion, fecha, realizadoPor } = req.body;
    const registro = new Historial({ equipo, descripcion, fecha, realizadoPor });
    await registro.save();
    res.status(201).json(registro);
  } catch (error: any) {
    if (error?.name === 'ValidationError' && error?.errors) {
      const mensajes = Object.values(error.errors)
        .map((e: any) => e?.message)
        .filter(Boolean);
      return res.status(400).json({ mensaje: mensajes[0] || 'Datos inválidos' });
    }
    res.status(400).json({ mensaje: error?.message || 'Error al crear historial' });
  }
};

// Actualizar registro de historial
export const actualizar = async (req: Request, res: Response) => {
  try {
    const { id } = req.params as { id: string };
    const { descripcion, fecha, realizadoPor } = req.body as {
      descripcion?: string;
      fecha?: string | Date;
      realizadoPor?: string;
    };
    const cambios: any = {};
    if (descripcion !== undefined) cambios.descripcion = descripcion;
    if (fecha !== undefined) cambios.fecha = fecha;
    if (realizadoPor !== undefined) cambios.realizadoPor = realizadoPor;

    const actualizado = await Historial.findByIdAndUpdate(id, cambios, { new: true });
    if (!actualizado) return res.status(404).json({ mensaje: 'Registro no encontrado' });
    res.json(actualizado);
  } catch (error: any) {
    if (error?.name === 'ValidationError' && error?.errors) {
      const mensajes = Object.values(error.errors)
        .map((e: any) => e?.message)
        .filter(Boolean);
      return res.status(400).json({ mensaje: mensajes[0] || 'Datos inválidos' });
    }
    res.status(400).json({ mensaje: error?.message || 'Error al actualizar historial' });
  }
};

// Eliminar registro de historial
export const eliminar = async (req: Request, res: Response) => {
  try {
    const { id } = req.params as { id: string };
    const borrado = await Historial.findByIdAndDelete(id);
    if (!borrado) return res.status(404).json({ mensaje: 'Registro no encontrado' });
    res.json({ mensaje: 'Registro eliminado' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al eliminar historial', error });
  }
};