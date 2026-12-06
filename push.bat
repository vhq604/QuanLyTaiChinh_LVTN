@echo off
chcp 65001 >nul
setlocal

REM Chuyen ve dung thu muc chua file .bat nay
cd /d "%~dp0"

echo ============================================
echo   TU DONG PUSH CODE LEN GIT
echo ============================================
echo.

REM Lay thong bao commit: dung tham so truyen vao, neu khong co thi tao tu dong
set "MSG=%~1"
if "%MSG%"=="" set "MSG=update: auto commit %date% %time%"

echo [1/3] Dang them file...
git add -A

echo [2/3] Dang commit...
git commit -m "%MSG%"
if errorlevel 1 (
    echo.
    echo Khong co thay doi nao de commit, bo qua buoc nay.
)

echo [3/3] Dang push len remote...
git push

echo.
if errorlevel 1 (
    echo ============================================
    echo   PUSH THAT BAI! Kiem tra loi phia tren.
    echo ============================================
) else (
    echo ============================================
    echo   PUSH THANH CONG!
    echo ============================================
)

echo.
pause
endlocal
