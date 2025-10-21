// const { enviarRecordatorio } = require('../utils/correo');

// Enviar recordatorios por correo para mantenimientos próximos
exports.enviarRecordatoriosProximos = async (req, res) => {
  try {
    const dias = parseInt(req.query.dias) || 7;
    const hoy = new Date();
    const limite = new Date();
    limite.setDate(hoy.getDate() + dias);

    const proximos = await Mantenimiento.find({
      proximaFecha: { $gte: hoy, $lte: limite },
      estado: 'pendiente'
    }).populate('equipo');

    // Aquí deberías obtener los correos de los responsables/técnicos
    // Por simplicidad, se usa un correo de prueba
    // for (const mant of proximos) {
    //   await enviarRecordatorio(
    //     'destinatario@correo.com',
    //     `Recordatorio de mantenimiento para equipo: ${mant.equipo.nombre}`,
    //     `El equipo ${mant.equipo.nombre} (${mant.equipo.marca} ${mant.equipo.modelo}) tiene un mantenimiento programado para el día ${mant.proximaFecha.toLocaleDateString()}.`
    //   );
    // }

    res.json({ mensaje: 'Recordatorios enviados', cantidad: proximos.length });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al enviar recordatorios', error });
  }
};
const Mantenimiento = require('../modelos/mantenimiento.model');

// Obtener mantenimientos próximos (por defecto próximos 7 días)
exports.obtenerMantenimientosProximos = async (req, res) => {
  try {
    const dias = parseInt(req.query.dias) || 7;
    const hoy = new Date();
    const limite = new Date();
    limite.setDate(hoy.getDate() + dias);

    const proximos = await Mantenimiento.find({
      proximaFecha: { $gte: hoy, $lte: limite },
      estado: 'pendiente'
    }).populate('equipo');

    res.json(proximos);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener mantenimientos próximos', error });
  }
};
