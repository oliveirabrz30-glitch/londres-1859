@echo off
title Londres 1859
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo Falta instalar o Node.js: https://nodejs.org
  echo Depois de instalar, abra este arquivo de novo.
  pause
  exit /b 1
)
if not exist node_modules\vite (
  echo Preparando o jogo pela primeira vez. Pode demorar alguns minutos.
  call npm ci
  if errorlevel 1 (
    echo Nao foi possivel baixar as bibliotecas. Verifique a internet e tente de novo.
    pause
    exit /b 1
  )
)
call npm run vozes
echo.
echo O jogo abre no navegador. Para sair, feche esta janela.
call npm run dev -- --open
pause
