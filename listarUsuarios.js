import { connect, disconnect } from 'mongoose';
import { find } from './src/modelos/usuario.model';
const MONGO_URI = 'mongodb://localhost:27017/zen_mantenimiento';

connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(async () => {
    const usuarios = await find({}, '_id nombre email rol');
    console.log(usuarios);
    disconnect();
  })
  .catch((err) => console.error(err));
