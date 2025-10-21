import { Request, Response } from 'express';
import Equipo from '../modelos/equipo.model';
import * as XLSX from 'xlsx';

/**
 * Funciones del controlador de equipos
 */

// Interfaz para opciones de búsqueda
interface BusquedaOpciones {
  nombre?: RegExp;
  marca?: RegExp;
  modelo?: RegExp;
  numeroSerie?: RegExp;
  estado?: string;
  tipo?: string;
  $or?: Array<{[key: string]: RegExp}>;
}

// Listar equipos con paginación y filtros
export const listar = async (req: Request, res: Response) => {
  try {
    const pagina = parseInt(req.query.pagina as string) || 1;
    const porPagina = parseInt(req.query.porPagina as string) || 10;
    const busqueda = req.query.busqueda as string;
    const estado = req.query.estado as string;
    const tipo = req.query.tipo as string;

    // Construir opciones de búsqueda
    const opciones: BusquedaOpciones = {};
    if (busqueda) {
      const regex = new RegExp(busqueda, 'i');
      opciones.$or = [
        { nombre: regex },
        { marca: regex },
        { modelo: regex },
        { numeroSerie: regex }
      ];
    }
    if (estado) opciones.estado = estado;
    if (tipo) opciones.tipo = tipo;

    // Ejecutar consulta con paginación
    const total = await Equipo.countDocuments(opciones);
    const skip = (pagina - 1) * porPagina;
    // Usar agregación para que los que no tengan numeroActivo queden al final
    const equipos = await Equipo.aggregate([
      { $match: opciones as any },
      { $addFields: { __naFlag: { $cond: [{ $or: [ { $eq: ['$numeroActivo', null] }, { $not: ['$numeroActivo'] } ] }, 1, 0] } } },
      { $sort: { __naFlag: 1, numeroActivo: 1, fechaAlta: 1 } },
      { $skip: skip },
      { $limit: porPagina }
    ]);

    // Enviar respuesta paginada
    res.json({
      data: equipos,
      paginacion: {
        total,
        paginas: Math.ceil(total / porPagina),
        pagina,
        porPagina
      }
    });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener equipos', error });
  }
};

// Obtener un equipo por ID
export const obtenerEquipo = async (req: Request, res: Response) => {
  try {
    const equipo = await Equipo.findById(req.params.id);
    if (!equipo) return res.status(404).json({ mensaje: 'Equipo no encontrado' });
    res.json(equipo);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener equipo', error });
  }
};

// Crear equipo
export const crear = async (req: Request, res: Response) => {
  try {
    const { numeroActivo, ...resto } = req.body as any;
    if (numeroActivo === undefined || numeroActivo === null || numeroActivo === '') {
      return res.status(400).json({ mensaje: 'El N° Activo es requerido' });
    }
    // Validar duplicado explícitamente para dar un mensaje claro
    const duplicado = await Equipo.findOne({ numeroActivo: Number(numeroActivo) });
    if (duplicado) {
      return res.status(400).json({ mensaje: 'El N° Activo ya existe' });
    }
    const equipo = new Equipo({ ...resto, numeroActivo: Number(numeroActivo) });
    await equipo.save();
    res.status(201).json(equipo);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al crear equipo', error });
  }
};

// Actualizar equipo
export const actualizar = async (req: Request, res: Response) => {
  try {
    const { numeroActivo, ...resto } = req.body as any;
    // Si viene numeroActivo, validar duplicado y convertir a número
    if (numeroActivo !== undefined && numeroActivo !== null && numeroActivo !== '') {
      const valor = Number(numeroActivo);
      if (Number.isNaN(valor)) {
        return res.status(400).json({ mensaje: 'N° Activo inválido' });
      }
      const existeOtro = await Equipo.findOne({ numeroActivo: valor, _id: { $ne: req.params.id } });
      if (existeOtro) {
        return res.status(400).json({ mensaje: 'El N° Activo ya existe' });
      }
      (resto as any).numeroActivo = valor;
    }
    const equipo = await Equipo.findByIdAndUpdate(req.params.id, resto, { new: true });
    if (!equipo) return res.status(404).json({ mensaje: 'Equipo no encontrado' });
    res.json(equipo);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al actualizar equipo', error });
  }
};

// Eliminar equipo
export const eliminar = async (req: Request, res: Response) => {
  try {
    const equipo = await Equipo.findByIdAndDelete(req.params.id);
    if (!equipo) return res.status(404).json({ mensaje: 'Equipo no encontrado' });
    res.json({ mensaje: 'Equipo eliminado' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al eliminar equipo', error });
  }
};

export const importar = async (req: Request, res: Response) => {
  try {
    const file = (req as any).file;
    if (!file || !file.buffer) {
      return res.status(400).json({ mensaje: 'Archivo no proporcionado' });
    }

    const workbook = XLSX.read(file.buffer, { type: 'buffer', cellDates: true });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });

    let insertados = 0;
    let duplicados = 0;
    const errores: { fila: number; motivo: string }[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      // normalización de campos y limpieza de espacios
      const nombre = (r.nombre || r.Nombre || '').toString().trim();
      const marca = (r.marca || r.Marca || '').toString().trim();
      const modelo = (r.modelo || r.Modelo || '').toString().trim();
      const numeroSerieRaw = (
        r.numeroSerie ||
        r['numero de serie'] || r['Numero de serie'] || r['Número de serie'] ||
        r['N° Serial'] || r['Nº Serial'] ||
        r.NumeroSerie || r.NúmeroSerie ||
        ''
      ).toString();
      const numeroSerie = numeroSerieRaw.trim();
      // N° Activo manual desde archivo
      const numeroActivoRaw = (r.numeroActivo || r['numeroActivo'] || r['N° Activo'] || r['Nº Activo'] || r['No Activo'] || r['No. Activo'] || r['Numero Activo'] || r['Número Activo'] || '').toString().trim();
      const ubicacion = (r.ubicacion || r.Ubicacion || r.Ubicación || '').toString().trim();
      const estado = ((r.estado || r.Estado || 'Activo').toString().trim()) as string;
      const tipo = (r.tipo || r.Tipo || '').toString().trim();
      // especificaciones técnicas opcionales
      const sistemaOperativo = (r.sistemaOperativo || r['sistema operativo'] || r['Sistema Operativo'] || r.SO || '').toString().trim() || undefined;
      const almacenamiento = (r.almacenamiento || r.Almacenamiento || '').toString().trim() || undefined;
      const tipoDisco = (r.tipoDisco || r['tipo de disco'] || r.TipoDisco || '').toString().trim() || undefined;
      const ram = (r.ram || r.RAM || '').toString().trim() || undefined;
      const tipoRam = (r.tipoRam || r['tipo de ram'] || r.TipoRam || '').toString().trim() || undefined;

      // parseo robusto de fechaAlta
      let fechaAlta: Date | undefined = undefined;
      const fa = (r.fechaAlta ?? r['fecha alta'] ?? r['FechaAlta'] ?? r['Fecha Alta']) as any;
      if (fa !== undefined && fa !== '') {
        if (fa instanceof Date && !isNaN(fa.getTime())) {
          fechaAlta = fa;
        } else if (typeof fa === 'number') {
          // número serial de Excel -> convertir a Date (serial días desde 1899-12-30)
          const excelEpoch = new Date(Date.UTC(1899, 11, 30));
          fechaAlta = new Date(excelEpoch.getTime() + fa * 24 * 60 * 60 * 1000);
        } else if (typeof fa === 'string') {
          const parsed = new Date(fa);
          if (!isNaN(parsed.getTime())) {
            fechaAlta = parsed;
          }
        }
      }

      const numeroActivo = numeroActivoRaw ? Number(numeroActivoRaw) : NaN;

      const data = { nombre, marca, modelo, numeroSerie, ubicacion, estado, tipo, fechaAlta, sistemaOperativo, almacenamiento, tipoDisco, ram, tipoRam, numeroActivo } as any;

      if (!data.nombre || !data.marca || !data.modelo || !data.numeroSerie || !data.ubicacion || !data.tipo) {
        errores.push({ fila: i + 2, motivo: 'Campos requeridos faltantes' });
        continue;
      }
      if (!numeroActivoRaw || Number.isNaN(numeroActivo)) {
        errores.push({ fila: i + 2, motivo: 'N° Activo inválido o faltante' });
        continue;
      }

      const existenteSerie = await Equipo.findOne({ numeroSerie: data.numeroSerie });
      if (existenteSerie) {
        duplicados++;
        continue;
      }
      const existenteActivo = await Equipo.findOne({ numeroActivo: numeroActivo });
      if (existenteActivo) {
        duplicados++;
        continue;
      }

      try {
        const e = new Equipo({ ...data, numeroActivo });
        await e.save();
        insertados++;
      } catch (err: any) {
        if (err && err.code === 11000) {
          duplicados++;
          continue;
        }
        if (err && err.name === 'ValidationError') {
          const firstKey = err.errors ? Object.keys(err.errors)[0] : '';
          const reason = firstKey ? err.errors[firstKey]?.message || 'Datos inválidos' : 'Datos inválidos';
          errores.push({ fila: i + 2, motivo: reason });
        } else {
          errores.push({ fila: i + 2, motivo: err?.message || 'Error al guardar' });
        }
      }
    }

    return res.json({ insertados, duplicados, errores });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al importar equipos', error });
  }
};

export const plantilla = async (_req: Request, res: Response) => {
  try {
    const headers = [
      ['numeroActivo', 'nombre', 'marca', 'modelo', 'N° Serial', 'ubicacion', 'estado', 'tipo', 'fechaAlta', 'sistemaOperativo', 'almacenamiento', 'tipoDisco', 'ram', 'tipoRam']
    ];
    const ws = XLSX.utils.aoa_to_sheet(headers);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Equipos');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="plantilla_equipos.xlsx"');
    return res.send(buf);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al generar plantilla', error });
  }
};