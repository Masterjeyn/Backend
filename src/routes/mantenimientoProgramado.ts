import { Router } from 'express';
import { listar, crear, actualizar, eliminar, reasignar, solicitarReprogramacion, autorizarReprogramacion, rechazarReprogramacion } from '../controladores/mantenimientoProgramado.controller';
import { proteger } from '../controladores/usuario.controller';

const router = Router();

router.post('/', proteger(['administrador', 'supervisor']), crear);
router.get('/', proteger(), listar);
router.put('/:id', proteger(['administrador', 'tecnico']), actualizar);
router.delete('/:id', proteger(['administrador']), eliminar);
// Supervisor/Admin: reasignar
router.patch('/:id/reasignar', proteger(['administrador', 'supervisor']), reasignar);
// Técnico asignado/Admin/Supervisor: solicitar reprogramación
router.patch('/:id/solicitar-reprogramacion', proteger(['administrador', 'supervisor', 'tecnico']), solicitarReprogramacion);
// Supervisor/Admin: autorizar/rechazar
router.patch('/:id/autorizar-reprogramacion', proteger(['administrador', 'supervisor']), autorizarReprogramacion);
router.patch('/:id/rechazar-reprogramacion', proteger(['administrador', 'supervisor']), rechazarReprogramacion);

export default router;
