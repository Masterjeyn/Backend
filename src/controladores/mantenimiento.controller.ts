import Mantenimiento from '../modelos/mantenimiento.model';
import { Request, Response } from 'express';
import Historial from '../modelos/historial.model';

export const crearMantenimiento = async (req: Request, res: Response) => {
  try {
    const nuevoMantenimiento = new Mantenimiento(req.body);
    await nuevoMantenimiento.save();
    // Historial: mantenimiento creado/programado (según estado)
    try {
      const actor = (req as any).usuario?.nombre || (req as any).usuario?.email || 'Sistema';
      await Historial.create({
        equipo: nuevoMantenimiento.equipo,
        descripcion: `Mantenimiento ${nuevoMantenimiento.tipo} creado (${nuevoMantenimiento.estado})`,
        fecha: new Date(),
        realizadoPor: actor,
        tipoEvento: nuevoMantenimiento.estado === 'pendiente' ? 'pendiente' : 'creado',
      });
    } catch {}
    res.status(201).json(nuevoMantenimiento);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al crear mantenimiento', error });
  }
};

export const obtenerMantenimientos = async (req: Request, res: Response) => {
  try {
    const mantenimientos = await Mantenimiento.find().populate('equipo');
    res.json(mantenimientos);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener mantenimientos', error });
  }
};

export const obtenerMantenimientoPorId = async (req: Request, res: Response) => {
  try {
    const mantenimiento = await Mantenimiento.findById(req.params.id).populate('equipo');
    if (!mantenimiento) return res.status(404).json({ mensaje: 'Mantenimiento no encontrado' });
    res.json(mantenimiento);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener mantenimiento', error });
  }
};

export const actualizarMantenimiento = async (req: Request, res: Response) => {
  try {
    const anterior = await Mantenimiento.findById(req.params.id);
    const mantenimientoActualizado = await Mantenimiento.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!mantenimientoActualizado) return res.status(404).json({ mensaje: 'Mantenimiento no encontrado' });
    // Historial: si cambio de estado a realizado, registrar
    try {
      const prevEstado = anterior?.estado;
      const nuevoEstado = mantenimientoActualizado.estado as string;
      if (prevEstado !== nuevoEstado && nuevoEstado === 'realizado') {
        const actor = (req as any).usuario?.nombre || (req as any).usuario?.email || 'Sistema';
        await Historial.create({
          equipo: mantenimientoActualizado.equipo,
          descripcion: `Mantenimiento ${mantenimientoActualizado.tipo} realizado`,
          fecha: new Date(),
          realizadoPor: actor,
          tipoEvento: 'realizado',
        });
      }
    } catch {}
    res.json(mantenimientoActualizado);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al actualizar mantenimiento', error });
  }
};

export const eliminarMantenimiento = async (req: Request, res: Response) => {
  try {
    const mantenimientoEliminado = await Mantenimiento.findByIdAndDelete(req.params.id);
    if (!mantenimientoEliminado) return res.status(404).json({ mensaje: 'Mantenimiento no encontrado' });
    res.json({ mensaje: 'Mantenimiento eliminado' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al eliminar mantenimiento', error });
  }
};
