import React, { useEffect, useState } from "react";
import { Download, Wifi, WifiOff, Smartphone, X } from "lucide-react";

export const BrandLogo: React.FC<{ size?: number; className?: string }> = ({ size = 40, className = "" }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        style={{ width: size, height: size, backgroundColor: "#eab308", color: "#0f2342" }}
        className={`rounded-lg font-extrabold flex items-center justify-center shrink-0 ${className}`}
      >
        DH
      </div>
    );
  }

  return (
    <img
      src="/1000824650.jpg"
      onError={(e) => {
        const img = e.currentTarget;
        if (!img.dataset.triedAlt) {
          img.dataset.triedAlt = "1";
          img.src = "/danhaza.jpg";
        } else {
          setFailed(true);
        }
      }}
      alt="Dan Haza JAMB CBT Logo"
      style={{ width: size, height: size }}
      className={`rounded-lg object-cover border border-amber-400/60 shrink-0 bg-white ${className}`}
    />
  );
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export const PwaStatusBar: React.FC = () => {
  const [online, setOnline] = useState<boolean>(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const onInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
            online ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40" : "bg-amber-500/20 text-amber-200 border border-amber-400/40"
          }`}
        >
          {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {online ? "Online" : "Offline"}
        </span>

        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-[#eab308] text-[#0f2342] hover:bg-amber-400 transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Install App
        </button>
      </div>

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-xl max-w-md w-full p-5 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 font-bold text-[#0f2342]">
                <Smartphone className="w-5 h-5 text-[#1d4ed8]" />
                Install Dan Haza JAMB CBT
              </div>
              <button type="button" onClick={() => setShowGuide(false)} className="p-1 text-slate-500 hover:text-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 mb-3">
              Install this PWA on your device for offline exam practice and instant access:
            </p>
            <ul className="text-sm space-y-2 text-slate-700 list-disc pl-5 mb-4">
              <li><strong>Chrome / Edge (Android &amp; Desktop):</strong> Open the browser menu (⋮) and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
              <li><strong>Safari (iPhone / iPad):</strong> Tap <strong>Share</strong> (square with arrow) and choose <strong>Add to Home Screen</strong>.</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 rounded-lg bg-[#0f2342] text-white font-semibold text-sm hover:bg-[#1d4ed8] transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const AppFooter: React.FC = () => (
  <footer className="bg-[#0f2342] text-slate-200 border-t-2 border-[#eab308] mt-auto">
    <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm">
      <div className="font-semibold text-white">Dan Haza JAMB CBT</div>
      <div className="text-amber-300 font-medium">Developed by Hiak Technologies - 09153284938</div>
    </div>
  </footer>
);

export const ScientificCalculatorModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [expr, setExpr] = useState("");
  const [out, setOut] = useState("0");

  const append = (token: string) => setExpr((prev) => prev + token);

  const evaluate = () => {
    try {
      const sanitized = expr
        .replace(/sin\(/g, "Math.sin((Math.PI/180)*")
        .replace(/cos\(/g, "Math.cos((Math.PI/180)*")
        .replace(/tan\(/g, "Math.tan((Math.PI/180)*")
        .replace(/sqrt\(/g, "Math.sqrt(")
        .replace(/log\(/g, "Math.log10(")
        .replace(/\^/g, "**");
      const result = Function(`"use strict"; return (${sanitized})`)();
      setOut(Number.isFinite(result) ? String(Number(result.toFixed(6))) : "Error");
    } catch {
      setOut("Error");
    }
  };

  const keys = [
    "7", "8", "9", "/", "sin(",
    "4", "5", "6", "*", "cos(",
    "1", "2", "3", "-", "tan(",
    "0", ".", "^", "+", "sqrt(",
  ];

  return (
    <div className="fixed bottom-16 right-4 z-40 w-80 bg-white border-2 border-[#0f2342] rounded-xl shadow-2xl p-3 text-slate-900">
      <div className="flex items-center justify-between pb-2 mb-2 border-b">
        <span className="font-bold text-sm text-[#0f2342]">Scientific Calculator</span>
        <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-900">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="bg-slate-100 rounded-lg p-2 mb-2 text-right font-mono">
        <div className="text-xs text-slate-500 min-h-[16px] break-all">{expr || "0"}</div>
        <div className="text-lg font-bold text-[#0f2342]">{out}</div>
      </div>
      <div className="grid grid-cols-5 gap-1.5 text-xs font-semibold">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => append(k)}
            className="py-2 rounded bg-slate-100 hover:bg-blue-100 text-[#0f2342] font-mono"
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setExpr("");
            setOut("0");
          }}
          className="col-span-2 py-2 rounded bg-rose-100 text-rose-700 font-bold"
        >
          CLR
        </button>
        <button
          type="button"
          onClick={() => setExpr((p) => p.slice(0, -1))}
          className="py-2 rounded bg-amber-100 text-amber-900 font-bold"
        >
          DEL
        </button>
        <button
          type="button"
          onClick={evaluate}
          className="col-span-2 py-2 rounded bg-[#1d4ed8] text-white font-bold"
        >
          =
        </button>
      </div>
    </div>
  );
};