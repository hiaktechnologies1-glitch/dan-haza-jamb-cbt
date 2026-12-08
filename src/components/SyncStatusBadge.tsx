import React, { useCallback, useEffect, useState } from "react";
import { flushSyncQueue, getPendingSyncCount } from "../utils/storage";

export const SyncStatusBadge: React.FC<{ className?: string }> = ({ className = "" }) => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const refreshQueueCount = useCallback(async () => {
    try {
      const count = await getPendingSyncCount();
      setPendingCount(count);
    } catch {
      // Ignore transient IndexedDB read errors
    }
  }, []);

  const handleManualSync = useCallback(async () => {
    if (!isOnline || isSyncing) return;
    setIsSyncing(true);
    try {
      await flushSyncQueue();
      await refreshQueueCount();
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, isSyncing, refreshQueueCount]);

  useEffect(() => {
    void refreshQueueCount();

    const onOnline = () => {
      setIsOnline(true);
      setIsSyncing(true);
      void flushSyncQueue()
        .catch(() => {})
        .finally(() => {
          setIsSyncing(false);
          void refreshQueueCount();
        });
    };

    const onOffline = () => {
      setIsOnline(false);
      void refreshQueueCount();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    const interval = window.setInterval(() => {
      void refreshQueueCount();
    }, 5000);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.clearInterval(interval);
    };
  }, [refreshQueueCount]);

  let label = "Online · Synced";
  let dotColor = "bg-emerald-500";
  let badgeStyle = "bg-emerald-50 text-emerald-800 border-emerald-200";

  if (!isOnline) {
    label = pendingCount > 0 ? `Offline · ${pendingCount} queued` : "Offline · Local DB";
    dotColor = "bg-amber-500";
    badgeStyle = "bg-amber-50 text-amber-800 border-amber-200";
  } else if (isSyncing) {
    label = "Syncing...";
    dotColor = "bg-sky-500 animate-pulse";
    badgeStyle = "bg-sky-50 text-sky-800 border-sky-200";
  } else if (pendingCount > 0) {
    label = `Pending sync (${pendingCount})`;
    dotColor = "bg-amber-500";
    badgeStyle = "bg-amber-50 text-amber-800 border-amber-200";
  }

  return (
    <button
      type="button"
      onClick={handleManualSync}
      disabled={!isOnline || pendingCount === 0 || isSyncing}
      title={
        pendingCount > 0 && isOnline
          ? "Click to retry syncing queued records"
          : "Storage & sync status"
      }
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition ${badgeStyle} ${
        isOnline && pendingCount > 0 && !isSyncing ? "cursor-pointer hover:opacity-90" : "cursor-default"
      } ${className}`}
    >
      <span className={`h-2 w-2 rounded-full ${dotColor}`} />
      <span>{label}</span>
    </button>
  );
};