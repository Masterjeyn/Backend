const jwt = require('jsonwebtoken');

const payload = {
  id: '68cabb76b61487cd749bd4a5', // Ejemplo: '65123456789abcdef01234567'
  nombre: 'Jeiner ruiz',
  email: 'jeiner.ruizc@gmail.com',
  rol: 'administrador' // o 'administrador'
};

const token = jwt.sign(payload, 'un_secreto_seguro', { expiresIn: '8h' });
console.log(token);

