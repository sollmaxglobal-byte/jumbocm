import { useEffect, useState } from "react";
import { BellRing, Play, Volume2 } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import {
  getSoundVolume,
  playNotificationSound,
  previewRingtone,
  setSoundVolume,
} from "@/lib/sounds";

/**
 * Alert volume for the app's built-in sounds — the message chime and the call
 * ringtone. The choice is kept on the device, so the phone and the browser can
 * differ.
 */
export function NotificationSoundControl() {
  const { t } = useI18n();
  const [volume, setVolume] = useState(0.8);

  useEffect(() => setVolume(getSoundVolume()), []);

  const percent = Math.round(volume * 100);

  function change(next: number) {
    const value = Math.min(1, Math.max(0, next / 100));
    setVolume(value);
    setSoundVolume(value);
  }

  return (
    <div className="border-b border-white/5 px-4 py-3.5 last:border-b-0">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.04] text-[#00FF88]">
          <Volume2 className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{t("Notification sound")}</p>
          <p className="text-xs text-white/40">
            {volume === 0 ? t("Muted") : t("Volume {percent}%", { percent })}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => playNotificationSound()}
            aria-label={t("Play notification sound")}
            className="grid h-9 w-9 place-items-center rounded-full bg-[#00FF88]/10 text-[#00FF88] transition active:scale-95"
          >
            <Play className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => previewRingtone()}
            aria-label={t("Play ringtone")}
            className="grid h-9 w-9 place-items-center rounded-full bg-[#00FF88]/10 text-[#00FF88] transition active:scale-95"
          >
            <BellRing className="h-4 w-4" />
          </button>
        </div>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={percent}
        aria-label={t("Notification volume")}
        onChange={(event) => change(Number(event.target.value))}
        onPointerUp={() => {
          // Preview the level the moment the thumb is released.
          if (volume > 0) playNotificationSound();
        }}
        className="mt-3 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-[#00FF88]"
      />
    </div>
  );
}
