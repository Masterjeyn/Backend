import express, { Request, Response } from 'express';
import { reporteMantenimientosCSV, reporteEquiposPDF, reporteHistorialPorEquipoCSV, reporteHistorialPorEquipoPDF, reporteMantenimientosProgramadosCSV, reporteMantenimientosProgramadosPDF, reporteEquiposCSV } from '../controladores/reportes.controller';
import { validarJWT } from '../middlewares/validar-jwt';

const router = express.Router();

router.use(validarJWT);

// Reporte de equipos (PDF)
router.get('/equipos/pdf', (req: Request, res: Response) => {
  reporteEquiposPDF(req, res);
});
// Reporte de equipos (CSV)
router.get('/equipos/csv', (req: Request, res: Response) => {
  reporteEquiposCSV(req, res);
});

// Reporte de mantenimientos (CSV)
router.get('/mantenimientos/csv', (req: Request, res: Response) => {
  reporteMantenimientosCSV(req, res);
});

// Reporte de mantenimientos programados (CSV) con filtros estado/tecnico/fechas
router.get('/mantenimientos-programados/csv', (req: Request, res: Response) => {
  reporteMantenimientosProgramadosCSV(req, res);
});
router.get('/mantenimientos-programados/pdf', (req: Request, res: Response) => {
  reporteMantenimientosProgramadosPDF(req, res);
});

// Reporte de historial por equipo (CSV)
router.get('/historial/:equipoId/csv', (req: Request, res: Response) => {
  reporteHistorialPorEquipoCSV(req, res);
});

// Reporte de historial por equipo (PDF)
router.get('/historial/:equipoId/pdf', (req: Request, res: Response) => {
  reporteHistorialPorEquipoPDF(req, res);
});

export default router;
