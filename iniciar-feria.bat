@echo off
title Sistema Feria Lacteos

echo.
echo  ==========================================
echo   SISTEMA POS - FERIA LACTEOS
echo  ==========================================
echo.

cd /d "%~dp0backend"

echo  [1/2] Compilando backend...
call npx tsc 2>nul
if errorlevel 1 (
  echo  [ERROR] Fallo la compilacion. Revisando con ts-node-dev...
  echo.
  echo  Iniciando servidor...
  start "Backend - Feria" cmd /k "npx ts-node-dev --transpile-only src/index.ts"
) else (
  echo  [OK] Compilacion exitosa.
  echo.
  echo  [2/2] Iniciando servidor...
  start "Backend - Feria" cmd /k "node dist/index.js"
)

echo.
timeout /t 3 /nobreak > nul

echo  ==========================================
echo.
echo   Servidor corriendo en:
echo.
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
  set IP=%%a
  set IP=!IP: =!
  echo     http://!IP!:3001
)
echo.
echo   Compartir esa URL con los vendedores.
echo   Admin PIN por defecto: 0000
echo.
echo  ==========================================
echo.
echo  Presiona cualquier tecla para abrir el navegador...
pause > nul

start http://localhost:3001

echo.
echo  Sistema iniciado. Esta ventana puede cerrarse.
echo  Para detener el servidor, cerrar la ventana "Backend - Feria".
echo.
pause
