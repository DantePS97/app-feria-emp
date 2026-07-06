import axios from 'axios';

// En producción el frontend se sirve desde el mismo servidor que la API,
// por eso usamos una ruta relativa '/api'.
// En desarrollo Vite corre en un puerto diferente, así que apuntamos al backend directamente.
const urlBase = import.meta.env.PROD
  ? '/api'
  : 'http://localhost:3001/api';

// Creamos una instancia de axios preconfigurada con la URL base y un timeout.
// Todas las llamadas a la API del proyecto deben usar este cliente, no axios directamente.
const clienteApi = axios.create({
  baseURL: urlBase,
  timeout: 5000,
});

export default clienteApi;
