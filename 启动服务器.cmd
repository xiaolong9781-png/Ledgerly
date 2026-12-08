@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================
echo   记账开发服务器
echo   端口 8080，手机和电脑要在同一个 Wi-Fi
echo   关掉这个黑窗口就停止
echo ==========================================
echo.
echo 本机地址：
ipconfig | findstr /i "IPv4"
echo.
node tools\dev-server.mjs --port 8080
echo.
echo 服务器已退出，按任意键关闭窗口
pause >nul