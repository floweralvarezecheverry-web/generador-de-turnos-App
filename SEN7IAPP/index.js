const express = require(`express`);
const mongoose = require(`mongoose`);
require(`dotenv`).config();

const app = express();

// Middleware para leer cuerpos JSON en las peticiones
app.use(express.json());

// Ruta de prueba para verificar que la API responde
app.get(`/health`, (req, res) => {
    res.json({
        ok: true,
        service: `ápi-llaves-video`,
        dbState: mongoose.connection.readyState // 1 = conectado
    });
});
        
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI  || `mongodb://localhost:27017/mydatabase`;

async function startServer() {
    try {
        await mongoose.connect(MONGO_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log(`Connected to MongoDB`);
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    } catch (error) {
        console.error(`Error connecting to MongoDB:`, error);
        process.exit(1);
    }
}

startServer();