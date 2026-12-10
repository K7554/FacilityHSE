@echo off
title HSE Facility Manager — server locale
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  echo.
  echo  Avvio server locale HSE Facility Manager su http://localhost:8791
  echo  Il dataset autorevole e salvato su disco in runtime\tenants\demo\data
  echo  Chiudi questa finestra per arrestare il server.
  echo.
  start "" "http://localhost:8791/index.html"
  python server.py 8791
) else (
  echo.
  echo  Python non trovato: apertura diretta di index.html (modalita solo localStorage).
  echo  Installa Python 3 per il server locale con scrittura su disco e audit trail.
  echo.
  start "" "index.html"
)