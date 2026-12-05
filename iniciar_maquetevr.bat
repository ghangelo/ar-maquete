@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ==================================================
echo   MaqueteVR - Servidor Local + Tunel Cloudflare
echo ==================================================
echo.

where python >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Python nao encontrado no PATH.
  pause
  exit /b 1
)

echo [1/2] Iniciando servidor HTTP local na porta 3000...
start "MaqueteVR - Servidor (porta 3000)" cmd /k python -m http.server 3000

timeout /t 2 /nobreak >nul

echo [2/2] Abrindo tunel HTTPS via Cloudflare...
echo.
echo - Preview no PC:     http://localhost:3000/?preview=1
echo - WebAR no celular:  copie o link https://....trycloudflare.com abaixo
echo - Para encerrar:     pressione Ctrl+C aqui e feche a janela do servidor
echo.

where cloudflared >nul 2>nul
if %errorlevel%==0 (
  cloudflared tunnel --url http://localhost:3000
) else (
  npx.cmd -y cloudflared tunnel --url http://localhost:3000
)

echo.
pause
