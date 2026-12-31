@echo off
rem Local run: http://localhost:8785/
cd /d "%~dp0"
python -m http.server 8785
