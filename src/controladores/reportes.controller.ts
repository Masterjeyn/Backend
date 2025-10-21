import { Request, Response } from 'express';
import { IEquipo } from '../types/models';
import { Parser } from 'json2csv';
import PDFDocument from 'pdfkit';
import Mantenimiento from '../modelos/mantenimiento.model';
import MantenimientoProgramado from '../modelos/mantenimientoProgramado.model';
import Equipo from '../modelos/equipo.model';
import Historial from '../modelos/historial.model';

export const reporteMantenimientosCSV = async (req: Request, res: Response) => {
  try {
    const { estado, desde, hasta } = req.query as { estado?: string; desde?: string; hasta?: string };
    const filtro: Record<string, unknown> = {};
    if (estado) filtro.estado = estado;
    if (desde || hasta) {
      filtro.proximaFecha = {} as { $gte?: Date; $lte?: Date };
      if (desde) (filtro.proximaFecha as { $gte?: Date }).$gte = new Date(desde as string);
      if (hasta) (filtro.proximaFecha as { $lte?: Date }).$lte = new Date(hasta as string);
    }
    const mantenimientos = await Mantenimiento.find(filtro).populate('equipo');
    const parser = new Parser();
    const csv = parser.parse(
      mantenimientos.map((m) => {
        let equipoNombre = '';
        if (m.equipo && typeof m.equipo === 'object' && 'nombre' in m.equipo) {
          equipoNombre = (m.equipo as { nombre?: string }).nombre || '';
        }
        return {
          equipo: equipoNombre,
          tipo: m.tipo,
          frecuencia: m.frecuencia,
          proximaFecha: m.proximaFecha,
          estado: m.estado,
          observaciones: m.observaciones,
        };
      })
    );
    res.header('Content-Type', 'text/csv');
    res.attachment('reporte_mantenimientos.csv');
    res.send(csv);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    res.status(500).json({ mensaje: 'Error al generar reporte CSV', error: errMsg });
  }
};

export const reporteMantenimientosProgramadosPDF = async (req: Request, res: Response) => {
  try {
    const { estado, tecnico, desde, hasta } = req.query as { estado?: string; tecnico?: string; desde?: string; hasta?: string };
    const filtro: any = {};
    if (estado) filtro.estado = estado;
    if (tecnico) filtro.usuarioAsignado = tecnico;
    if (desde || hasta) {
      filtro.fechaProgramada = {} as { $gte?: Date; $lte?: Date };
      if (desde) filtro.fechaProgramada.$gte = new Date(desde);
      if (hasta) filtro.fechaProgramada.$lte = new Date(hasta);
    }

    const data = await MantenimientoProgramado.find(filtro).populate('equipo').populate('usuarioAsignado');

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=mantenimientos_programados.pdf');
    doc.pipe(res);

    doc.fontSize(16).text('Reporte de Mantenimientos Programados', { align: 'center' });
    doc.moveDown();

    const headers = ['Fecha', 'Equipo', 'Técnico', 'Estado'];
    const widthsBase = [120, 170, 160, 80];
    const left = doc.page.margins.left;
    const available = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const target = Math.floor(available * 0.7);
    const startX = Math.round(left + (available - target) / 2) + 0.5;
    let y = Math.round(doc.y) + 0.5;
    let x = startX;
    doc.fontSize(10);
    // Ajustar anchos a ancho objetivo (70% del ancho imprimible)
    const baseTotal = widthsBase.reduce((a,b)=>a+b,0);
    const scale = target / baseTotal;
    const colW = widthsBase.map(w => Math.floor(w * scale));
    // corregir redondeo en última columna
    const currentSum = colW.reduce((a,b)=>a+b,0);
    colW[colW.length - 1] += (target - currentSum);
    const tableWidth = target;
    const colX: number[] = [startX];
    colW.forEach((w, i) => { colX[i+1] = (colX[i] || startX) + w; });
    const endX = colX[colX.length - 1];
    doc.lineWidth(1).lineJoin('miter').lineCap('butt');
    // Encabezado con fondo + líneas
    doc.save();
    doc.rect(startX, y, tableWidth, 22).fill('#eef3ff');
    doc.restore();
    doc.strokeColor('#000');
    // bordes del encabezado
    doc.moveTo(startX, y).lineTo(endX, y);
    doc.moveTo(startX, y + 22).lineTo(endX, y + 22);
    colX.forEach((cx) => { doc.moveTo(cx, y).lineTo(cx, y + 22); });
    doc.stroke();
    // texto del encabezado
    x = startX; doc.fillColor('#000'); doc.fontSize(10);
    headers.forEach((h, idx) => {
      doc.text(h, x + 6, y + 6, { width: colW[idx] - 12 });
      x += colW[idx];
    });
    y += 22;

    const bottomMargin = 40;
    let rowIndex = 0;
    data.forEach((m: any) => {
      const c0 = new Date(m.fechaProgramada).toLocaleString();
      const c1 = String(m?.equipo?.nombre || m?.equipo || '');
      const c2 = String(m?.usuarioAsignado?.nombre || m?.usuarioAsignado?.email || m?.usuarioAsignado || '');
      const c3 = String(m.estado || '');
      const h0 = doc.heightOfString(c0, { width: colW[0] - 12 });
      const h1 = doc.heightOfString(c1, { width: colW[1] - 12 });
      const h2 = doc.heightOfString(c2, { width: colW[2] - 12 });
      const h3 = doc.heightOfString(c3, { width: colW[3] - 12 });
      const rowHeight = Math.max(h0, h1, h2, h3) + 12;
      if (y + rowHeight > doc.page.height - bottomMargin) {
        doc.addPage();
        y = Math.round(doc.y) + 0.5; x = startX;
        // Redibujar encabezado (solo fill, las líneas se dibujan abajo)
        doc.rect(startX, y, tableWidth, 22).fill('#eef3ff');
        x = startX; doc.fillColor('#000');
        headers.forEach((h, idx) => {
          doc.text(h, x + 6, y + 6, { width: colW[idx] - 12 });
          x += colW[idx];
        });
        // bordes del encabezado (un solo stroke)
        doc.strokeColor('#000');
        doc.moveTo(startX, y).lineTo(endX, y);
        doc.moveTo(startX, y + 22).lineTo(endX, y + 22);
        colX.forEach((cx) => { doc.moveTo(cx, y).lineTo(cx, y + 22); });
        doc.stroke();
        y += 22;
      }
      // Fondo zebra
      if (rowIndex % 2 === 0) { doc.save().rect(startX, y, tableWidth, rowHeight).fill('#fafbff').restore(); }
      // Líneas de la fila (acumular y stroke una vez)
      doc.moveTo(startX, y).lineTo(endX, y);
      doc.moveTo(startX, y + rowHeight).lineTo(endX, y + rowHeight);
      colX.forEach((cx) => { doc.moveTo(cx, y).lineTo(cx, y + rowHeight); });
      doc.stroke();
      // Texto en celdas
      x = startX; doc.fillColor('#000'); doc.fontSize(9);
      doc.text(c0, x + 6, y + 6, { width: colW[0] - 12 }); x += colW[0];
      doc.text(c1, x + 6, y + 6, { width: colW[1] - 12 }); x += colW[1];
      doc.text(c2, x + 6, y + 6, { width: colW[2] - 12 }); x += colW[2];
      doc.text(c3, x + 6, y + 6, { width: colW[3] - 12 });
      y += rowHeight;
      rowIndex++;
    });

    doc.end();
  } catch (error) {
    const doc = new PDFDocument();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=mantenimientos_programados.pdf');
    doc.pipe(res);
    doc.fontSize(18).text('Error al generar el reporte', { align: 'center' });
    doc.moveDown();
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    doc.fontSize(12).text(errMsg);
    doc.end();
  }
};

export const reporteMantenimientosProgramadosCSV = async (req: Request, res: Response) => {
  try {
    const { estado, tecnico, desde, hasta } = req.query as { estado?: string; tecnico?: string; desde?: string; hasta?: string };
    const filtro: any = {};
    if (estado) filtro.estado = estado;
    if (tecnico) filtro.usuarioAsignado = tecnico;
    if (desde || hasta) {
      filtro.fechaProgramada = {} as { $gte?: Date; $lte?: Date };
      if (desde) filtro.fechaProgramada.$gte = new Date(desde);
      if (hasta) filtro.fechaProgramada.$lte = new Date(hasta);
    }
    const mantenimientos = await MantenimientoProgramado.find(filtro).populate('equipo').populate('usuarioAsignado');
    const parser = new Parser();
    const csv = parser.parse(
      (mantenimientos || []).map((m: any) => ({
        fechaProgramada: m.fechaProgramada,
        equipo: m?.equipo?.nombre || String(m.equipo || ''),
        tecnico: m?.usuarioAsignado?.nombre || m?.usuarioAsignado?.email || String(m.usuarioAsignado || ''),
        descripcion: m.descripcion || '',
        estado: m.estado || '',
      }))
    );
    res.header('Content-Type', 'text/csv');
    res.attachment('reporte_mantenimientos_programados.csv');
    res.send(csv);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    res.status(500).json({ mensaje: 'Error al generar reporte CSV de mantenimientos programados', error: errMsg });
  }
};

export const reporteHistorialPorEquipoPDF = async (req: Request, res: Response) => {
  try {
    const { equipoId } = req.params as { equipoId: string };
    const { desde, hasta, tipoEvento } = req.query as { desde?: string; hasta?: string; tipoEvento?: string };

    const filtro: any = { equipo: equipoId };
    if (tipoEvento) filtro.tipoEvento = tipoEvento;
    if (desde || hasta) {
      filtro.fecha = {} as { $gte?: Date; $lte?: Date };
      if (desde) filtro.fecha.$gte = new Date(desde);
      if (hasta) filtro.fecha.$lte = new Date(hasta);
    }

    const registros = await Historial.find(filtro).sort({ fecha: -1 }).populate('equipo');

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=historial_equipo.pdf');
    doc.pipe(res);

    const equipoNombre = (registros[0]?.equipo && typeof registros[0].equipo === 'object' && 'nombre' in (registros[0].equipo as any))
      ? ((registros[0].equipo as any).nombre || '')
      : '';
    doc.fontSize(18).text(`Historial de Mantenimientos - ${equipoNombre || equipoId}`, { align: 'center' });
    doc.moveDown();

    const headers = ['Fecha', 'Descripción', 'Realizado por', 'Tipo'];
    const widths = [100, 260, 120, 80];
    const startX = doc.x;
    const startY = doc.y;
    let y = startY;

    // Encabezados
    doc.fontSize(12).fillColor('#000');
    let x = startX;
    headers.forEach((h, idx) => {
      doc.text(h, x, y, { width: widths[idx], underline: false });
      x += widths[idx];
    });
    y += 16;
    doc.moveTo(startX, y - 4).lineTo(startX + widths.reduce((a, b) => a + b, 0), y - 4).stroke();

    // Filas
    const bottomMargin = 40;
    registros.forEach(r => {
      const c0 = new Date(r.fecha).toLocaleDateString();
      const c1 = String(r.descripcion || '');
      const c2 = String(r.realizadoPor || '');
      const c3 = String(r.tipoEvento || '');

      // Calcular alto de fila basado en el contenido de cada celda
      const h0 = doc.heightOfString(c0, { width: widths[0] });
      const h1 = doc.heightOfString(c1, { width: widths[1] });
      const h2 = doc.heightOfString(c2, { width: widths[2] });
      const h3 = doc.heightOfString(c3, { width: widths[3] });
      const rowHeight = Math.max(h0, h1, h2, h3) + 6; // padding vertical

      // Salto de página si no cabe la siguiente fila
      if (y + rowHeight > doc.page.height - bottomMargin) {
        doc.addPage();
        y = doc.y; // nuevo y tras addPage
        // Redibujar encabezados en nueva página
        x = startX;
        headers.forEach((h, idx) => {
          doc.text(h, x, y, { width: widths[idx] });
          x += widths[idx];
        });
        y += 16;
        doc.moveTo(startX, y - 4).lineTo(startX + widths.reduce((a, b) => a + b, 0), y - 4).stroke();
      }

      // Dibujar celdas de la fila
      x = startX;
      doc.text(c0, x, y, { width: widths[0] }); x += widths[0];
      doc.text(c1, x, y, { width: widths[1] }); x += widths[1];
      doc.text(c2, x, y, { width: widths[2] }); x += widths[2];
      doc.text(c3, x, y, { width: widths[3] });

      y += rowHeight;
    });

    doc.end();
  } catch (error) {
    const doc = new PDFDocument();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=historial_equipo.pdf');
    doc.pipe(res);
    doc.fontSize(18).text('Error al generar el reporte de historial', { align: 'center' });
    doc.moveDown();
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    doc.fontSize(12).text(errMsg);
    doc.end();
  }
};

export const reporteEquiposPDF = async (req: Request, res: Response) => {
  try {
    const equipos = await Equipo.find();
    const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=reporte_inventario_equipos.pdf');
    doc.pipe(res);

    // Cabecera del reporte
    doc.fontSize(18).text('Inventario de Equipos', { align: 'center' });
    doc.fontSize(9).fillColor('#555').text(`Generado: ${new Date().toLocaleString()}  |  Total: ${equipos?.length || 0}` , { align: 'center' });
    doc.moveDown(0.5); doc.fillColor('#000');

    // Columnas estilo inventario (incluye índice, estado y tipo)
    const headers = ['#', 'Nombre', 'Marca', 'Modelo', 'N° Serial', 'Ubicación', 'Estado', 'Tipo', 'Alta', 'SO', 'Alm.', 'Disco', 'RAM', 'Tipo RAM'];
    const widthsBaseEq = [20, 190, 90, 140, 120, 110, 70, 130, 110, 120, 75, 70, 70, 130];

    const leftEq = doc.page.margins.left;
    const availableEq = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const targetEq = Math.floor(availableEq * 0.95);
    const startX = Math.round(leftEq + (availableEq - targetEq) / 2) + 0.5;
    let y = Math.round(doc.y) + 0.5;

    const baseTotalEq = widthsBaseEq.reduce((a,b)=>a+b,0);
    const scaleEq = targetEq / baseTotalEq;
    const colW = widthsBaseEq.map(w => Math.max(30, Math.floor(w * scaleEq)));
    const sumEq = colW.reduce((a,b)=>a+b,0);
    colW[colW.length - 1] += (targetEq - sumEq);
    const tableWidth = targetEq;
    const colX: number[] = [startX];
    colW.forEach((w, i) => { colX[i+1] = (colX[i] || startX) + w; });
    const endX = colX[colX.length - 1];
    doc.lineWidth(0.8).lineJoin('miter').lineCap('butt');

    // Encabezado tabla inventario
    doc.save();
    doc.rect(startX, y, tableWidth, 20).fill('#e6eef9');
    doc.restore();
    doc.strokeColor('#888');
    doc.moveTo(startX, y).lineTo(endX, y);
    doc.moveTo(startX, y + 20).lineTo(endX, y + 20);
    colX.forEach((cx) => { doc.moveTo(cx, y).lineTo(cx, y + 20); });
    doc.stroke();

    let x = startX; doc.fontSize(9).fillColor('#000');
    headers.forEach((h, idx) => { doc.text(h, x + 4, y + 5, { width: colW[idx] - 8 }); x += colW[idx]; });
    y += 20;

    const bottom = 36;
    let rowIdx = 0;
    (equipos || []).forEach((eq: any, i: number) => {
      const c0 = String(i + 1);
      const c1 = String(eq.nombre || '');
      const c2 = String(eq.marca || '');
      const c3 = String(eq.modelo || '');
      const c4 = String(eq.numeroSerie || '');
      const c5 = String(eq.ubicacion || '');
      const c6 = String(eq.estado || '');
      const c7 = String(eq.tipo || '');
      const c8 = eq.fechaAlta ? new Date(eq.fechaAlta).toLocaleDateString() : '';
      const c9 = String(eq.sistemaOperativo || '');
      const c10 = String(eq.almacenamiento || '');
      const c11 = String(eq.tipoDisco || '');
      const c12 = String(eq.ram || '');
      const c13 = String(eq.tipoRam || '');

      doc.fontSize(8);
      const vals = [c0,c1,c2,c3,c4,c5,c6,c7,c8,c9,c10,c11,c12,c13];
      const hs = vals.map((text, idx)=>doc.heightOfString(text, { width: colW[idx] - 8 }));
      const rh = Math.max(...hs) + 8;

      if (y + rh > doc.page.height - bottom) {
        doc.addPage();
        y = Math.round(doc.y) + 0.5;
        // Redibujar encabezado
        doc.rect(startX, y, tableWidth, 20).fill('#e6eef9');
        doc.fillColor('#000');
        x = startX; doc.fontSize(9);
        headers.forEach((h, idx) => { doc.text(h, x + 4, y + 5, { width: colW[idx] - 8 }); x += colW[idx]; });
        doc.strokeColor('#888');
        doc.moveTo(startX, y).lineTo(endX, y);
        doc.moveTo(startX, y + 20).lineTo(endX, y + 20);
        colX.forEach((cx) => { doc.moveTo(cx, y).lineTo(cx, y + 20); });
        doc.stroke();
        y += 20;
      }

      // Zebra + cuadrícula
      if (rowIdx % 2 === 0) { doc.save().rect(startX, y, tableWidth, rh).fill('#fbfcff').restore(); }
      doc.strokeColor('#ddd');
      doc.moveTo(startX, y).lineTo(endX, y);
      doc.moveTo(startX, y + rh).lineTo(endX, y + rh);
      colX.forEach((cx) => { doc.moveTo(cx, y).lineTo(cx, y + rh); });
      doc.stroke();

      // Celdas
      x = startX; doc.fillColor('#000');
      vals.forEach((text, idx) => { doc.text(text, x + 4, y + 4, { width: colW[idx] - 8 }); x += colW[idx]; });
      y += rh; rowIdx++;
    });

    if (!equipos || equipos.length === 0) {
      doc.fontSize(12).text('No hay equipos registrados.');
    }

    doc.end();
  } catch (error) {
    const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=reporte_inventario_equipos.pdf');
    doc.pipe(res);
    doc.fontSize(18).text('Error al generar el reporte de equipos', { align: 'center' });
    doc.moveDown();
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    doc.fontSize(12).text(errMsg);
    doc.end();
  }
};

export const reporteEquiposCSV = async (_req: Request, res: Response) => {
  try {
    const equipos = await Equipo.find().lean();
    const fields = [
      { label: 'N° Activo', value: (row: any) => (row.numeroActivo != null ? String(row.numeroActivo) : '') },
      { label: 'Nombre', value: 'nombre' },
      { label: 'Marca', value: 'marca' },
      { label: 'Modelo', value: 'modelo' },
      { label: 'N° Serial', value: 'numeroSerie' },
      { label: 'Ubicación', value: 'ubicacion' },
      { label: 'Estado', value: 'estado' },
      { label: 'Tipo', value: 'tipo' },
      { label: 'Fecha Alta', value: (row: any) => (row.fechaAlta ? new Date(row.fechaAlta).toISOString() : '') },
      { label: 'SO', value: 'sistemaOperativo' },
      { label: 'Almacenamiento', value: 'almacenamiento' },
      { label: 'Disco', value: 'tipoDisco' },
      { label: 'RAM', value: 'ram' },
      { label: 'Tipo RAM', value: 'tipoRam' },
    ];
    const parser = new Parser({ fields });
    const csv = parser.parse(equipos || []);
    res.header('Content-Type', 'text/csv');
    res.attachment('reporte_equipos.csv');
    res.send(csv);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    res.status(500).json({ mensaje: 'Error al generar reporte CSV de equipos', error: errMsg });
  }
};

export const reporteHistorialPorEquipoCSV = async (req: Request, res: Response) => {
  try {
    const { equipoId } = req.params as { equipoId: string };
    const { desde, hasta, tipoEvento } = req.query as { desde?: string; hasta?: string; tipoEvento?: string };

    const filtro: any = { equipo: equipoId };
    if (tipoEvento) filtro.tipoEvento = tipoEvento;
    if (desde || hasta) {
      filtro.fecha = {} as { $gte?: Date; $lte?: Date };
      if (desde) filtro.fecha.$gte = new Date(desde);
      if (hasta) filtro.fecha.$lte = new Date(hasta);
    }

    const registros = await Historial.find(filtro).sort({ fecha: -1 }).populate('equipo');
    const parser = new Parser();
    const csv = parser.parse(
      registros.map((r: any) => {
        let equipoNombre = '';
        if (r.equipo && typeof r.equipo === 'object' && 'nombre' in r.equipo) {
          equipoNombre = (r.equipo as { nombre?: string }).nombre || '';
        }
        return {
          equipo: equipoNombre,
          fecha: r.fecha,
          descripcion: r.descripcion,
          realizadoPor: r.realizadoPor,
          tipoEvento: r.tipoEvento || '',
        };
      })
    );
    res.header('Content-Type', 'text/csv');
    res.attachment('historial_equipo.csv');
    res.send(csv);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    res.status(500).json({ mensaje: 'Error al generar reporte CSV de historial', error: errMsg });
  }
};
