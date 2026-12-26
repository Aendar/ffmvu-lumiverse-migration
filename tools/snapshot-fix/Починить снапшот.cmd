@echo off
chcp 65001 >nul
setlocal
set "RUN="
where node >nul 2>nul && set "RUN=node"
if not defined RUN (where bun >nul 2>nul && set "RUN=bun")
if not defined RUN if exist "%USERPROFILE%\.bun\bin\bun.exe" set "RUN=%USERPROFILE%\.bun\bin\bun.exe"
if not defined RUN (
  echo Не нашёл ни Node.js, ни Bun. Поставь Node.js с nodejs.org и запусти ещё раз.
  pause
  exit /b 1
)
"%RUN%" "%~dp0ffmvu-fix.mjs" %*
echo.
pause
