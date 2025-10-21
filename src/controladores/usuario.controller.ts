import { Request, Response, NextFunction } from 'express';
import Usuario from '../modelos/usuario.model';
import RefreshToken from '../modelos/refreshToken.model';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { 
  UserRole, 
  TokenPayload, 
  LoginCredentials, 
  RegistroUsuario, 
  CambioPassword
} from '../types/usuario';

// Listar usuarios
export const listar = async (req: Request, res: Response) => {
  try {
    const pagina = parseInt(req.query.pagina as string) || 1;
    const porPagina = parseInt(req.query.porPagina as string) || 10;
    const busqueda = req.query.busqueda as string;
    const rol = req.query.rol as string;

  // Construir filtros
  const filtros: Record<string, unknown> = {};
    if (busqueda) {
      filtros.$or = [
        { nombre: { $regex: busqueda, $options: 'i' } },
        { email: { $regex: busqueda, $options: 'i' } },
      ];
    }
    if (rol) {
      const rolesBuscar = rol.includes(',') ? rol.split(',').map(r => r.trim()).filter(Boolean) : [rol];
      filtros.$or = [
        ...(filtros.$or as any[] ?? []),
        { rol: { $in: rolesBuscar } },
        { roles: { $in: rolesBuscar } },
      ];
    }

    // Obtener total y usuarios paginados
    const total = await Usuario.countDocuments(filtros);
    const usuarios = await Usuario.find(filtros, '-password')
      .skip((pagina - 1) * porPagina)
      .limit(porPagina)
      .lean();

    res.json({
      usuarios,
      paginacion: {
        total,
        paginas: Math.ceil(total / porPagina),
        pagina,
        porPagina,
      },
    });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener usuarios', error });
  }
};

// Actualizar perfil propio (usuario autenticado)
export const actualizarPropio = async (
  req: Request<Record<string, never>, Record<string, never>, Partial<RegistroUsuario>>, 
  res: Response
) => {
  try {
    const uid = req.usuario?.id;
    if (!uid) return res.status(401).json({ mensaje: 'No autorizado' });
    const { nombre, identificacion, fotoUrl } = req.body as any;
    const cambios: Record<string, unknown> = {};
    if (typeof nombre === 'string') cambios.nombre = nombre;
    if (typeof identificacion === 'string') cambios.identificacion = identificacion;
    if (typeof fotoUrl === 'string') cambios.fotoUrl = fotoUrl;
    // No permitir cambiar rol, roles, email, activo, sexo desde aquí
    const actualizado = await Usuario.findByIdAndUpdate(uid, cambios, { new: true, runValidators: true, select: '-password' });
    if (!actualizado) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json(actualizado);
  } catch (error) {
    const anyErr = error as any;
    res.status(400).json({ mensaje: anyErr?.message || 'Error al actualizar perfil' });
  }
};

// Registrar usuario
export const registrar = async (
  req: Request<Record<string, never>, Record<string, never>, RegistroUsuario>,
  res: Response
) => {
  try {
    const { nombre, email, password, rol, roles, identificacion, sexo, activo, fotoUrl } = req.body as any;
    
    // Validar roles
    const allowedRoles: UserRole[] = ['administrador','supervisor','tecnico','solicitante','inventario','auditor'];
    const rolesLimpios: UserRole[] | undefined = Array.isArray(roles) ? roles.filter((r: string) => allowedRoles.includes(r as UserRole)) : undefined;
    const rolPrimario: UserRole | undefined = rol && allowedRoles.includes(rol as UserRole) ? (rol as UserRole) : (rolesLimpios && rolesLimpios[0]);
    if (!rolPrimario) {
      return res.status(400).json({ mensaje: 'Rol no válido' });
    }

    const existe = await Usuario.findOne({ email });
    if (existe) return res.status(400).json({ mensaje: 'El correo ya está registrado' });

    const usuario = new Usuario({
      nombre,
      email,
      password,
      rol: rolPrimario,
      roles: rolesLimpios,
      identificacion: typeof identificacion === 'string' ? identificacion : '',
      sexo: typeof sexo === 'string' ? sexo : '',
      activo: typeof activo === 'boolean' ? activo : true,
      fotoUrl: typeof fotoUrl === 'string' ? fotoUrl : '',
    });

    await usuario.save();
    res.status(201).json({ mensaje: 'Usuario registrado correctamente' });
  } catch (error) {
    const anyErr = error as any;
    // Duplicado de clave (email único)
    if (anyErr?.code === 11000 || anyErr?.codeName === 'DuplicateKey') {
      return res.status(400).json({ mensaje: 'El correo ya está registrado' });
    }
    // Errores de validación de Mongoose
    if (anyErr?.name === 'ValidationError' && anyErr?.errors) {
      const mensajes = Object.values(anyErr.errors)
        .map((e: any) => e?.message)
        .filter(Boolean);
      return res.status(400).json({ mensaje: mensajes[0] || 'Datos inválidos' });
    }
    // Fallback
    res.status(400).json({ mensaje: anyErr?.message || 'Error al registrar usuario' });
  }
};

// Login usuario
export const login = async (
  req: Request<Record<string, never>, Record<string, never>, LoginCredentials>,
  res: Response
) => {
  try {
    const { email, password } = req.body;
    const usuario = await Usuario.findOne({ email }).lean();
    if (!usuario) return res.status(400).json({ mensaje: 'Usuario o contraseña incorrectos' });
    // Si se usa .lean(), compararPassword no está disponible, así que buscar sin lean
    const usuarioDoc = await Usuario.findOne({ email });
    if (!usuarioDoc) return res.status(400).json({ mensaje: 'Usuario o contraseña incorrectos' });
    const valido = await usuarioDoc.compararPassword(password);
    if (!valido) return res.status(400).json({ mensaje: 'Usuario o contraseña incorrectos' });
    if ((usuarioDoc as any)?.activo === false) {
      return res.status(403).json({ mensaje: 'Usuario inactivo. Contacta al administrador.' });
    }

    const payload: TokenPayload = {
      id: usuarioDoc._id.toString(),
      nombre: usuarioDoc.nombre,
      email: usuarioDoc.email,
      rol: usuarioDoc.rol as UserRole,
      roles: (usuario as any)?.roles || (usuarioDoc as any)?.roles,
      // @ts-ignore
      fotoUrl: (usuarioDoc as any)?.fotoUrl || ''
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET || 'secret', { expiresIn: '8h' });

    // Generar refresh token
    const refreshTokenValue = crypto.randomBytes(40).toString('hex');
    const expiracion = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 días
    await RefreshToken.deleteMany({ usuario: usuarioDoc._id }); // Opcional: solo un refresh token por usuario
    const refreshToken = new RefreshToken({
      usuario: usuarioDoc._id,
      token: refreshTokenValue,
      expiracion,
    });
    await refreshToken.save();

    res.json({
      token,
      refreshToken: refreshTokenValue,
      usuario: {
        nombre: usuarioDoc.nombre,
        email: usuarioDoc.email,
        rol: usuarioDoc.rol,
        roles: (usuarioDoc as any)?.roles,
        activo: (usuarioDoc as any)?.activo !== false,
        identificacion: (usuarioDoc as any)?.identificacion || '',
        sexo: (usuarioDoc as any)?.sexo || '',
        fotoUrl: (usuarioDoc as any)?.fotoUrl || ''
      }
    });
  } catch (error) {
    const anyErr = error as any;
    res.status(400).json({ mensaje: anyErr?.message || 'Error al iniciar sesión' });
  }
};

// Extiende el tipo Request para incluir usuario
// Extiende el tipo Request para incluir usuario
declare module 'express-serve-static-core' {
  interface Request {
    usuario?: TokenPayload;
  }
}

// Middleware para proteger rutas
export const proteger = (roles: UserRole[] = []) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers['authorization'] || req.headers['Authorization'];
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ mensaje: 'No autorizado' });
    }

    try {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as TokenPayload;
      req.usuario = decoded;

      if (roles.length) {
        const decodedRoles: UserRole[] = (decoded as any)?.roles || [];
        const permitido = roles.includes(decoded.rol) || decodedRoles.some(r => roles.includes(r));
        if (!permitido) {
          return res.status(403).json({ mensaje: 'No tienes permisos para esta acción' });
        }
      }

      next();
    } catch (error) {
      res.status(401).json({ mensaje: 'Token inválido' });
    }
  };
};

export const renovarToken = async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(400).json({ mensaje: 'No se proporcionó refresh token' });
  }
  try {
    const tokenDoc = await RefreshToken.findOne({ token: refreshToken }).populate('usuario');
    if (!tokenDoc || !tokenDoc.usuario) {
      return res.status(401).json({ mensaje: 'Refresh token inválido' });
    }
    if (tokenDoc.expiracion < new Date()) {
      return res.status(401).json({ mensaje: 'Refresh token expirado' });
    }
    const usuario: any = tokenDoc.usuario;
    const payload: TokenPayload = {
      id: usuario._id.toString(),
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol as UserRole,
      roles: usuario.roles,
    };
    const nuevoToken = jwt.sign(payload, process.env.JWT_SECRET || 'secret', { expiresIn: '8h' });
    res.json({ token: nuevoToken });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al renovar token', error });
  }
};

// Actualizar usuario (solo admin vía middleware en ruta)
export const actualizar = async (
  req: Request<{ id: string }, Record<string, never>, Partial<RegistroUsuario>>, 
  res: Response
) => {
  try {
    const { id } = req.params;
    const { nombre, email, rol, roles, identificacion, sexo, activo, fotoUrl } = req.body as any;

    const cambios: Record<string, unknown> = {};
    if (typeof nombre === 'string') cambios.nombre = nombre;
    if (typeof email === 'string') cambios.email = email;
    if (typeof identificacion === 'string') cambios.identificacion = identificacion;
    if (typeof sexo === 'string') cambios.sexo = sexo;
    if (typeof activo === 'boolean') cambios.activo = activo;
    if (typeof fotoUrl === 'string') cambios.fotoUrl = fotoUrl;
    const allowedRolesUpd: UserRole[] = ['administrador','supervisor','tecnico','solicitante','inventario','auditor'];
    if (typeof rol === 'string') {
      if (!allowedRolesUpd.includes(rol as UserRole)) {
        return res.status(400).json({ mensaje: 'Rol no válido' });
      }
      cambios.rol = rol as UserRole;
    }
    if (Array.isArray(roles)) {
      const filtrados = roles.filter((r: string) => allowedRolesUpd.includes(r as UserRole));
      cambios.roles = filtrados;
      if (!cambios.rol && filtrados.length) {
        cambios.rol = filtrados[0];
      }
    }

    const actualizado = await Usuario.findByIdAndUpdate(id, cambios, { new: true, runValidators: true, select: '-password' });
    if (!actualizado) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json(actualizado);
  } catch (error) {
    const anyErr = error as any;
    if (anyErr?.code === 11000 || anyErr?.codeName === 'DuplicateKey') {
      return res.status(400).json({ mensaje: 'El correo ya está registrado' });
    }
    res.status(400).json({ mensaje: anyErr?.message || 'Error al actualizar usuario' });
  }
};

// Eliminar usuario (solo admin vía middleware en ruta)
export const eliminar = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  try {
    const { id } = req.params;
    const eliminado = await Usuario.findByIdAndDelete(id);
    if (!eliminado) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json({ mensaje: 'Usuario eliminado correctamente' });
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al eliminar usuario' });
  }
};