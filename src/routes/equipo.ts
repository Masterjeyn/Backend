import express from 'express';
import multer from 'multer';
import {
  listar as listarEquipos,
  obtenerEquipo,
  crear,
  actualizar,
  eliminar,
  importar,
  plantilla
} from '../controladores/equipo.controller';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// Rutas protegidas - requieren autenticación
router.post('/', crear);
router.get('/', listarEquipos);
// Rutas específicas deben ir antes de rutas paramétricas
router.post('/importar', upload.single('file'), importar);
router.get('/plantilla', plantilla);
router.get('/:id', obtenerEquipo);
router.put('/:id', actualizar);
router.delete('/:id', eliminar);


export default router;
