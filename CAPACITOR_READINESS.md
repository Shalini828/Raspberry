# Capacitor readiness

Capacitor 9 is configured around the existing React, Vite, and Zustand app. The Capacitor config (`frontend/capacitor.config.ts`) and the Android project (`frontend/android/`) live in `frontend/`, and all commands below are run from `frontend/`. The regular `npm run build` remains the web build. `npm run cap:sync` creates a relative-asset mobile build and synchronizes it into the native platforms.

## Platform setup

- Android project: generated in `frontend/android/` with app id `com.swiggy.campuspantry`.
- iOS project: not generated on Windows. Creating or building it requires macOS and Xcode; a cloud Mac build service is an alternative.
- Android builds require Android Studio 2026.1.4 or newer for Capacitor 9, plus Android SDK API 26 or newer. Capacitor 9 requires Node.js 24 or newer.
- iOS builds require macOS and Xcode 27 or newer for Capacitor 9.

## Native compatibility follow-up

- **QR camera:** student pantry scanning and attendant receipt scanning use `html5-qrcode` and browser `getUserMedia`. Verify camera permissions and secure WebView camera access on physical Android/iOS devices. If the browser API is unreliable, add a Capacitor camera/barcode plugin and request native permissions then.
- **Safe areas:** the viewport already opts into `viewport-fit=cover` and CSS uses `env(safe-area-inset-*)`. Verify status/navigation bars and edge-to-edge behavior on devices.
- **Keyboard:** inputs use mobile-friendly sizing and dynamic viewport units. Verify modal/form scrolling while the software keyboard is open. Consider Capacitor Keyboard resize settings only after testing native behavior.
- **Printing:** the pantry QR poster flow calls `window.print()`, which is not a dependable native print path. Replace it with a native share/export or print flow if QR poster printing is needed in the app.
- **Storage:** Zustand persistence uses synchronous `localStorage`; the API client also reads an auth token from `sessionStorage`. WebView storage is local to the app installation and is not shared with the website. Capacitor Preferences migration is deliberately deferred.
- **Android back:** React Router handles in-app navigation, but there is no native back-button handler. Add `@capacitor/app` later and route Android back events through browser history, with an exit behavior at the root route.
- **API host:** the API client defaults to `http://localhost:8000/api/v1`. On an emulator or phone, `localhost` means that device, not the development computer. If API mode is enabled, set `VITE_API_BASE_URL` to a host reachable from the device and configure HTTPS/CORS as needed.

## Safe Preferences migration plan

1. Add `@capacitor/preferences` only when storage migration is in scope.
2. Use an asynchronous Zustand storage adapter and `skipHydration: true`; await `useAppStore.persist.rehydrate()` before rendering protected routes or accepting state-changing actions.
3. Define a versioned migration and failure path. On first native launch, copy the current `swiggy-campus-pantry-storage` payload only after parsing and validating it, then mark migration complete. Keep the original until the new value has been read back successfully.
4. Test interrupted writes, app upgrades, web fallback, reset-demo behavior, and old localStorage payloads. Preferences is not a secure secret store; keep credentials and sensitive identity material out of it.

## Commands

```sh
cd frontend
npm run cap:sync
npm run cap:open:android
```

After sync, open `frontend/android/` in Android Studio (or run `npm run cap:open:android`), install the required SDK platform/build tools, then run the app on an emulator or device. On macOS, use `npm run cap:open:ios` after adding the iOS platform there.

Capacitor references: [environment setup](https://capacitorjs.com/docs/getting-started/environment-setup) and [version support policy](https://capacitorjs.com/docs/main/reference/support-policy).
