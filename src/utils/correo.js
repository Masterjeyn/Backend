const nodemailer = require('nodemailer');

// Configuración del transportador (ajusta con tus credenciales reales)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Función para enviar correo de recordatorio
exports.enviarRecordatorio = async (destinatario, asunto, mensaje) => {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: destinatario,
    subject: asunto,
    text: mensaje
  };
  return transporter.sendMail(mailOptions);
};
