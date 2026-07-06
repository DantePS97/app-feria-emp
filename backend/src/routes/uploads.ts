import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Directorio donde se guardarán las imágenes subidas por los usuarios
const DIRECTORIO_SUBIDAS = path.join(__dirname, '../../uploads');

// Si el directorio no existe, lo creamos automáticamente al iniciar el servidor.
// { recursive: true } evita el error si ya existe o si hay que crear carpetas intermedias.
if (!fs.existsSync(DIRECTORIO_SUBIDAS)) {
  fs.mkdirSync(DIRECTORIO_SUBIDAS, { recursive: true });
}

/**
 * Configuración de almacenamiento de multer.
 * Define dónde guardar los archivos y con qué nombre.
 * Usamos un nombre único basado en timestamp + número aleatorio para evitar colisiones.
 */
const almacenamiento = multer.diskStorage({
  destination: (_solicitud, _archivo, cb) => cb(null, DIRECTORIO_SUBIDAS),
  filename: (_solicitud, archivo, cb) => {
    // Generamos un nombre único: timestamp-numeroAleatorio.extension
    const unicoId = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${unicoId}${path.extname(archivo.originalname)}`);
  },
});

/**
 * Configuración de multer con límite de tamaño y filtro por tipo de archivo.
 * Solo acepta imágenes (JPEG, PNG, WebP, etc.) y rechaza otros tipos de archivo.
 */
const subirArchivo = multer({
  storage: almacenamiento,
  limits: { fileSize: 5 * 1024 * 1024 }, // Máximo 5 MB por imagen
  fileFilter: (_solicitud, archivo, cb) => {
    // mimetype es el tipo de contenido del archivo (ej: "image/jpeg", "image/png")
    if (archivo.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Solo se permiten imágenes'));
  },
});

const enrutador = Router();

/**
 * POST /api/uploads
 * Recibe una imagen (campo "image" en el formulario multipart),
 * la guarda en el servidor y devuelve la URL pública para acceder a ella.
 * La URL devuelta se puede guardar en el campo url_imagen de un producto.
 */
enrutador.post('/', subirArchivo.single('image'), (solicitud: Request, respuesta: Response) => {
  if (!solicitud.file) {
    respuesta.status(400).json({ error: 'No se recibió ninguna imagen' });
    return;
  }
  // Devolvemos la ruta relativa donde está disponible la imagen
  respuesta.json({ url: `/uploads/${solicitud.file.filename}` });
});

export default enrutador;
