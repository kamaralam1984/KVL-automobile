"use client";

import { useEffect } from "react";
import { useGarageStore } from "@/store/garage-store";
import { useSettingsStore } from "@/store/settings-store";
import { useMaintenanceStore } from "@/store/maintenance-store";
import { useFinanceStore } from "@/store/finance-store";
import { useEvStore } from "@/store/ev-store";

/**
 * Loads browser-saved settings and garage data after the first render, so the
 * server-rendered HTML and the first client render match. Also applies the motion
 * preference to <html data-motion>, which globals.css reads.
 */
export function StoreHydration() {
  const motion = useSettingsStore((s) => s.motion);
  const contrast = useSettingsStore((s) => s.contrast);

  useEffect(() => {
    void useSettingsStore.persist.rehydrate();
    void useGarageStore.persist.rehydrate();
    void useMaintenanceStore.persist.rehydrate();
    void useFinanceStore.persist.rehydrate();
    void useEvStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.motion = motion;
  }, [motion]);

  useEffect(() => {
    document.documentElement.dataset.contrast = contrast;
  }, [contrast]);

  return null;
}
