import { Router } from 'express';
import {
  obtenerResumenEstados,
  obtenerMantenimientosPorMes,
  obtenerEquiposConMasMantenimientos,
  obtenerUsuariosMasActivos
} from '../controladores/estadisticas.controller';
import { proteger } from '../controladores/usuario.controller';

const router = Router();

// Rutas protegidas para estadísticas
router.get('/estados', proteger(['administrador', 'supervisor', 'tecnico']), obtenerResumenEstados);
router.get('/por-mes', proteger(['administrador', 'supervisor', 'tecnico']), obtenerMantenimientosPorMes);
router.get('/equipos', proteger(['administrador', 'supervisor', 'tecnico']), obtenerEquiposConMasMantenimientos);
router.get('/usuarios', proteger(['administrador', 'supervisor']), obtenerUsuariosMasActivos);

export default router;