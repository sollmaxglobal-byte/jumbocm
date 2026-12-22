import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Headphones, MessageCircle } from "lucide-react";
import { SupportChat } from "@/components/support/SupportChat";
import { useSupportUnread } from "@/hooks/useSupportChat";

export const Route = createFileRoute("/dashboard/support")({
  head: () => ({
    meta: [
      { title: "Support — Glovex Express" },
      {
        name: "description",
        content:
          "Chat with the Glovex Express support team, send files or voice notes and call us.",
      },
    ],
  }),
  component: SupportPage,
});

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Back to dashboard"
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#E9EDEF] transition hover:bg-white/10 active:bg-white/15"
    >
      <ArrowLeft className="h-5 w-5" />
    </button>
  );
}

function SupportPage() {
  const { conversationId, unavailable } = useSupportUnread();
  const nav = useNavigate();
  const back = () => nav({ to: "/dashboard" });

  if (unavailable && !conversationId) {
    return (
      <div className="flex h-[100dvh] flex-col bg-[#0B141A] px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
        <BackButton onClick={back} />
        <div className="flex flex-1 items-center justify-center pb-16">
          <div className="mx-auto max-w-md rounded-3xl border border-white/[0.07] bg-[#111B21] p-6 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#00A884]/15 text-[#25D366]">
              <Headphones className="h-5 w-5" />
            </span>
            <h1 className="mt-4 font-display text-2xl text-[#E9EDEF]">
              Support chat is being set up
            </h1>
            <p className="mt-2 text-sm text-[#8696A0]">
              Our team is finishing the in-app chat. In the meantime you can reach us on WhatsApp or
              Telegram.
            </p>
            <Link
              to="/contact"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00A884] px-4 py-2.5 text-sm font-semibold text-white"
            >
              <MessageCircle className="h-4 w-4" /> Contact support
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!conversationId) {
    return (
      <div className="flex h-[100dvh] flex-col bg-[#0B141A] px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
        <BackButton onClick={back} />
        <div className="grid flex-1 place-items-center text-sm text-[#8696A0]">
          <span className="flex items-center gap-2">
            <Headphones className="h-4 w-4" /> Opening your conversation…
          </span>
        </div>
      </div>
    );
  }

  return (
    <SupportChat
      role="user"
      conversationId={conversationId}
      peerName="Glovex Express Support"
      fullScreen
      onBack={back}
    />
  );
}
