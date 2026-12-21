import { useEffect, useState } from "react";
import { Mic, MicOff, PhoneOff, Users } from "lucide-react";
import type { GroupCall } from "@/hooks/useGroupChat";
import type { GroupPeer } from "@/hooks/useGroupCall";

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

function clock(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

type Props = {
  call: GroupCall;
  peers: GroupPeer[];
  muted: boolean;
  onToggleMute: () => void;
  onLeave: () => void;
};

/** The in-app room: everyone who joined the scheduled call, with a way out. */
export function GroupCallRoom({ call, peers, muted, onToggleMute, onLeave }: Props) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const people = [
    { id: "me", name: "You" },
    ...peers.map((peer) => ({ id: peer.id, name: peer.name })),
  ];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#070A0C]/97 backdrop-blur-sm">
      <header className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#00FF88]/15 text-[#00FF88]">
          <Users className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[15px] text-[#F2F5F7]">{call.title}</h2>
          <p className="text-[11.5px] text-[#9AA3AE]">
            In the call · {clock(seconds)} · {people.length}{" "}
            {people.length === 1 ? "person" : "people"}
          </p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {people.map((person) => (
            <div
              key={person.id}
              className="flex flex-col items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#12161B] px-3 py-5"
            >
              <span className="grid h-14 w-14 place-items-center rounded-full bg-[#00FF88]/15 text-[16px] font-semibold text-[#00FF88]">
                {initials(person.name)}
              </span>
              <p className="max-w-full truncate text-[12.5px] font-medium text-[#E9EDF0]">
                {person.name}
              </p>
              {person.id === "me" && (
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#00FF88]">
                  {muted ? "Muted" : "Live"}
                </span>
              )}
            </div>
          ))}
        </div>

        {peers.length === 0 && (
          <p className="mt-5 text-center text-[12.5px] text-[#9AA3AE]">
            Waiting for other members to join. You can leave at any time.
          </p>
        )}

        {call.note ? (
          <p className="mt-5 rounded-2xl border border-white/[0.06] bg-[#111318] p-3 text-[12.5px] text-white/70">
            {call.note}
          </p>
        ) : null}
      </div>

      <footer className="flex items-center justify-center gap-3 border-t border-white/[0.07] px-4 py-4">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? "Unmute microphone" : "Mute microphone"}
          className={`grid h-12 w-12 place-items-center rounded-full border transition ${
            muted
              ? "border-[#00FF88]/40 bg-[#00FF88]/15 text-[#00FF88]"
              : "border-white/10 bg-white/[0.06] text-[#E9EDF0]"
          }`}
        >
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-2 rounded-full bg-[#FF4D5E] px-6 py-3 text-[13px] font-semibold text-white"
        >
          <PhoneOff className="h-4 w-4" /> Leave call
        </button>
      </footer>
    </div>
  );
}
