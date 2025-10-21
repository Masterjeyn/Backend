import { Router } from 'express';
import fs from 'fs';
import path from 'path';

const router = Router();

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

router.post('/avatar', async (req, res) => {
  try {
    const { dataUrl, filename } = req.body as { dataUrl?: string; filename?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ mensaje: 'Falta dataUrl' });
    }
    const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i);
    if (!match) {
      return res.status(400).json({ mensaje: 'Formato de imagen inválido' });
    }
    const mime = match[1];
    const ext = mime.split('/')[1] === 'jpeg' ? 'jpg' : mime.split('/')[1];
    const base64 = match[3];
    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length > 2 * 1024 * 1024) {
      return res.status(400).json({ mensaje: 'La imagen supera 2MB' });
    }
    const safeName = (filename && filename.replace(/[^a-zA-Z0-9-_\.]/g, '')) || `avatar_${Date.now()}.${ext}`;
    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    const avatarDir = path.join(uploadsRoot, 'avatars');
    ensureDir(avatarDir);
    const filePath = path.join(avatarDir, safeName);
    fs.writeFileSync(filePath, buffer);
    const url = `/uploads/avatars/${safeName}`;
    return res.json({ url });
  } catch (error: any) {
    return res.status(500).json({ mensaje: 'Error al subir imagen', error: error?.message });
  }
});

export default router;

// Subida de imágenes para reportes de mantenimiento
router.post('/reports', async (req, res) => {
  try {
    const { dataUrls, prefix } = req.body as { dataUrls?: string[]; prefix?: string };
    if (!Array.isArray(dataUrls) || dataUrls.length === 0) {
      return res.status(400).json({ mensaje: 'Falta dataUrls' });
    }
    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    const reportsDir = path.join(uploadsRoot, 'reports');
    ensureDir(reportsDir);
    const urls: string[] = [];
    for (let i = 0; i < Math.min(dataUrls.length, 10); i++) {
      const dataUrl = dataUrls[i];
      const match = typeof dataUrl === 'string' && dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i);
      if (!match) continue;
      const mime = match[1];
      const ext = mime.split('/')[1] === 'jpeg' ? 'jpg' : mime.split('/')[1];
      const base64 = match[3];
      const buffer = Buffer.from(base64, 'base64');
      if (buffer.length > 4 * 1024 * 1024) {
        return res.status(400).json({ mensaje: 'Una imagen supera 4MB' });
      }
      const safePrefix = (prefix || 'reporte').toString().replace(/[^a-zA-Z0-9-_]/g, '');
      const safeName = `${safePrefix}_${Date.now()}_${i}.${ext}`;
      const filePath = path.join(reportsDir, safeName);
      fs.writeFileSync(filePath, buffer);
      urls.push(`/uploads/reports/${safeName}`);
    }
    return res.json({ urls });
  } catch (error: any) {
    return res.status(500).json({ mensaje: 'Error al subir imágenes de reporte', error: error?.message });
  }
});
