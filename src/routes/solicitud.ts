import { Router } from 'express';
import { crear, listarPropias, listarTodas, actualizarEstado } from '../controladores/solicitud.controller';
import { proteger } from '../controladores/usuario.controller';

const router = Router();

// Crear: solicitante, supervisor y admin pueden crear
router.post('/', proteger(['solicitante', 'supervisor', 'administrador']), crear);
// Listar propias: cualquier rol autenticado
router.get('/mias', proteger(), listarPropias);
// Listar todas: supervisor y admin
router.get('/', proteger(['supervisor', 'administrador']), listarTodas);
// Actualizar estado: supervisor y admin
router.patch('/:id/estado', proteger(['supervisor', 'administrador']), actualizarEstado);

export default router;
