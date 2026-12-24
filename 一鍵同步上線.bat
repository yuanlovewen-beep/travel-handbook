@echo off
chcp 65001 >nul
title 旅途手帳 - 一鍵同步到 GitHub Pages
cd /d "%~dp0"
set "PATH=%PATH%;C:\Program Files\Git\cmd;C:\Program Files\GitHub CLI"

echo ==================================================
echo   🚀 正在檢查變更並同步至 GitHub Pages...
echo ==================================================
git status -s
git add .
git diff --cached --quiet
if %errorlevel%==0 (
  echo.
  echo ✨ 目前沒有新的檔案修改，線上已經是最新版囉！
  pause
  exit /b 0
)

for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH:mm"') do set NOW=%%i
git commit -m "更新旅途手帳 (%NOW%)"
git push

if %errorlevel%==0 (
  echo.
  echo ==================================================
  echo   ✅ 同步成功！GitHub Pages 約 30 秒後就會自動更新上線！
  echo   網址：https://yuanlovewen-beep.github.io/travel-handbook/
  echo ==================================================
) else (
  echo.
  echo ❌ 推送失敗，請確認網路連線或 GitHub 登入狀態。
)
pause
