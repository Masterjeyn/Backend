import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import mongoose from 'mongoose';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import swaggerDocument from './swagger.json';
import { proteger, renovarToken } from './controladores/usuario.controller';
import { seedAdmin } from './utils/seedAdmin';

// Configuración de logging mejorado
// eslint-disable-next-line @typescript-eslint/no-var-requires
const debug = require('debug')('zen:server');

// Tipos personalizados para errores del sistema
interface SystemError extends Error {
  code?: string;
  syscall?: string;
}

// Manejadores globales de errores para diagnóstico
process.on('uncaughtException', (err: SystemError) => {
  console.error('🔥 Excepción no capturada:', err);
  console.error('Stack trace:', err.stack);
  if (err.code === 'EADDRINUSE') {
    console.error(
      '⚠️ El puerto ya está en uso. Intenta con otro puerto o cierra la aplicación que lo está usando.'
    );
  }
  debug('Detalles adicionales del error:', {
    name: err.name,
    message: err.message,
    code: err.code,
    syscall: err.syscall,
  });
  process.exit(1);
});

process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
  console.error('🔥 Rechazo no manejado en promesa:', promise);
  console.error('Razón:', reason);
  if (reason instanceof Error) {
    console.error('Stack trace:', reason.stack);
    debug('Detalles adicionales del rechazo:', {
      name: reason.name,
      message: reason.message,
      stack: reason.stack,
    });
  } else {
    debug('Detalles adicionales del rechazo:', { reason });
  }
  process.exit(1);
});

// Logging de inicio y cierre
process.on('SIGTERM', () => {
  console.log('🛑 Señal SIGTERM recibida. Cerrando servidor...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 Señal SIGINT recibida. Cerrando servidor...');
  process.exit(0);
});

dotenv.config();

const PORT = process.env.PORT || 5000;

// Inicializar la aplicación
const app = express();

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(cors());
// Servir archivos estáticos de uploads
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

// Swagger
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

import { ConnectOptions } from 'mongoose';

// Configuración de MongoDB
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/zen_mantenimiento';
const MONGO_OPTIONS: ConnectOptions = {
  serverSelectionTimeoutMS: 5000,
  heartbeatFrequencyMS: 2000,
};

// Función para conectar a MongoDB con reintentos
async function connectToMongoDB(retries = 5) {
  try {
    debug('Intentando conectar a MongoDB:', MONGO_URI);
    await mongoose.connect(MONGO_URI, MONGO_OPTIONS);
    console.log('✅ Conectado a MongoDB exitosamente');

    // Crear usuario administrador por defecto si no existe
    await seedAdmin();

    // Manejadores de eventos de MongoDB
    mongoose.connection.on('error', (err) => {
      console.error('❌ Error en la conexión de MongoDB:', err);
      debug('Detalles del error de MongoDB:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️ Desconectado de MongoDB');
      // Intenta reconectar si la desconexión no fue intencional
      if (mongoose.connection.readyState === 0) {
        console.log('🔄 Intentando reconectar a MongoDB...');
        setTimeout(() => connectToMongoDB(1), 5000);
      }
    });

    mongoose.connection.on('reconnected', () => {
      console.log('✅ Reconectado a MongoDB');
    });
  } catch (error) {
    console.error('❌ Error al conectar a MongoDB:', error);
    debug('Detalles del error de conexión:', error);

    if (retries > 0) {
      const nextRetry = 6 - retries; // 1, 2, 3, 4, 5
      const delayMs = Math.min(1000 * Math.pow(2, nextRetry), 30000); // Exponential backoff with max 30s
      console.log(
        `🔄 Reintentando conexión en ${delayMs / 1000} segundos... (${retries} intentos restantes)`
      );
      setTimeout(() => connectToMongoDB(retries - 1), delayMs);
    } else {
      console.error('❌ No se pudo conectar a MongoDB después de múltiples intentos');
      process.exit(1);
    }
  }
}

// Iniciar conexión a MongoDB
connectToMongoDB();

// Rutas
import equipoRoutes from './routes/equipo';
import mantenimientoRoutes from './routes/mantenimiento';
// import historialRoutes from './routes/historial';
import usuarioRoutes from './routes/usuario';
import estadisticasRoutes from './routes/estadisticas';
import mantenimientoProgramadoRoutes from './routes/mantenimientoProgramado';
import reportesRoutes from './routes/reportes';
import historialRoutes from './routes/historial';
import solicitudRoutes from './routes/solicitud';
import uploadsRoutes from './routes/uploads';

import { validarJWT } from './middlewares/validar-jwt';

app.use('/api/equipos', equipoRoutes);
app.use('/api/mantenimientos', mantenimientoRoutes);
// app.use('/api/historial', historialRoutes);
app.use('/api/usuarios', usuarioRoutes);
app.use('/api/estadisticas', estadisticasRoutes);
app.use('/api/mantenimientos-programados', mantenimientoProgramadoRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/historial', historialRoutes);
app.use('/api/solicitudes', solicitudRoutes);
app.use('/api/uploads', uploadsRoutes);

// Ejemplo: Ruta solo para administradores
app.get('/api/solo-admin', proteger(['administrador']), (req: Request, res: Response) => {
  res.json({ mensaje: '¡Solo los administradores pueden ver esto!' });
});

// Ruta para validar token y devolver usuario autenticado
app.get('/api/validar-token', validarJWT, (req: Request, res: Response) => {
  res.json({ usuario: req.usuario });
});

// Ruta para renovar el access token usando el refresh token
app.post('/api/refresh-token', renovarToken);

app.get('/', (_req: Request, res: Response) => {
  res.json({ mensaje: 'Servidor de mantenimiento preventivo funcionando' });
});

// Manejador de rutas no encontradas (404)
app.use((_req: Request, res: Response) => {
  res.status(404).json({ mensaje: 'Ruta no encontrada' });
});

// Manejador global de errores
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ mensaje: 'Error interno del servidor', error: err.message });
});

// Inicializar servidor HTTP y Socket.IO
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: [/^http:\/\/localhost:3000$/],
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

app.set('io', io);

io.on('connection', (socket) => {
  // Se puede validar token desde socket.handshake.auth.token si se requiere
  console.log('🔌 Cliente conectado a notificaciones');
  socket.on('disconnect', () => {
    console.log('🔌 Cliente desconectado de notificaciones');
  });
});

httpServer.listen(PORT, () => {
  console.log(`Servidor escuchando en el puerto ${PORT}`);
});
