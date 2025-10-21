import { Router } from 'express';
import { listarPorEquipo, crear, eliminar, actualizar } from '../controladores/historial.controller';
import { validarJWT } from '../middlewares/validar-jwt';

const router = Router();

// Proteger todas las rutas de historial con JWT
router.use(validarJWT);

// Listar historial por equipo
router.get('/equipo/:equipoId', listarPorEquipo);

// Crear registro de historial
router.post('/', crear);

// Actualizar registro de historial
router.put('/:id', actualizar);

// Eliminar registro de historial
router.delete('/:id', eliminar);

export default router;