import { Router } from 'express';
import { listar, registrar, login, proteger, actualizar, eliminar, actualizarPropio } from '../controladores/usuario.controller';

const router = Router();

router.get('/', listar);
router.post('/registro', registrar);
router.post('/login', login);
router.put('/me', proteger(), actualizarPropio);
router.put('/:id', proteger(['administrador']), actualizar);
router.delete('/:id', proteger(['administrador']), eliminar);

export default router;
