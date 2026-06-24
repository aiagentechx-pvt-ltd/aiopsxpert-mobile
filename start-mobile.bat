@echo off
echo Setting up ADB reverse port forwarding...
adb reverse tcp:8081 tcp:8081
adb reverse tcp:3333 tcp:3333
echo ADB reverse done (Metro: 8081, API: 3333)
echo.
echo Starting Metro bundler...
node node_modules\react-native\cli.js start --port 8081
