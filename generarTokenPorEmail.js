const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Usuario = require('./src/modelos/usuario.model');
const MONGO_URI = 'mongodb://localhost:27017/zen_mantenimiento';
const JWT_SECRET = 'un_secreto_seguro';

const email = process.argv[2];
if (!email) {
  console.error('Debes proporcionar el email del usuario como argumento. Ejemplo: node generarTokenPorEmail.js usuario@email.com');
  process.exit(1);
}

mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(async () => {
    const usuario = await Usuario.findOne({ email });
    if (!usuario) {
      console.error('Usuario no encontrado');
      mongoose.disconnect();
      process.exit(1);
    }
    const payload = {
      id: usuario._id.toString(),
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol
    };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
    console.log('Token generado para', usuario.email, ':\n');
    console.log(token);
    if (token) {
      // Guardar el token en localStorage automáticamente
      const fs = require('fs');
      const script = `localStorage.setItem('token', '${token}');`;
      fs.writeFileSync('guardarTokenEnFrontend.js', script);
      console.log('\nScript generado: guardarTokenEnFrontend.js');
      console.log('Copia y pega el contenido en la consola del navegador para guardar el token automáticamente.');
    }
    mongoose.disconnect();
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
