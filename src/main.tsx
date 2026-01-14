/**
 * main.tsx
 * 
 * Application entry point.
 * 
 * CRITICAL: initMock MUST be imported FIRST, before any other imports.
 * This ensures the Telegram mock environment is set up before the SDK
 * tries to read launch parameters.
 */

// ⚠️ CRITICAL: This import MUST be first - it sets up mock before SDK loads
import './initMock';

// Now we can safely import React and other modules
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { Toaster } from "sonner";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { TelegramProvider } from "./providers/TelegramProvider";
import { NativeLayout } from "./components/NativeLayout";

// Enable debug mode in development for SDK logging and mock indicator
const isDebug = import.meta.env.DEV;

createRoot(document.getElementById("root")!).render(
  <>
    <TelegramProvider debug={isDebug}>
      <NativeLayout debug={isDebug}>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
        <Toaster position="top-center" richColors />
      </NativeLayout>
    </TelegramProvider>
  </>
);