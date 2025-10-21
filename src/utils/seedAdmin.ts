import Usuario from '../modelos/usuario.model';

export async function seedAdmin() {
  try {
    const email = process.env.ADMIN_EMAIL || 'admin@zen.local';
    const password = process.env.ADMIN_PASSWORD || 'Admin123!';
    const nombre = process.env.ADMIN_NAME || 'Administrador';

    const existe = await Usuario.findOne({ email });
    if (existe) return;

    const hayUsuarios = await Usuario.countDocuments();
    if (hayUsuarios > 0) return;

    const admin = new Usuario({ nombre, email, password, rol: 'administrador' });
    await admin.save();
    // opcionalmente, podríamos loguear la creación; evitando logs ruidosos
  } catch (_) {
    // silencioso para no interrumpir arranque
  }
}
