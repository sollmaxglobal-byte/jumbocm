import { createFileRoute, Link } from "@tanstack/react-router";
import { Headphones, MessageCircle } from "lucide-react";
import { SupportChat } from "@/components/support/SupportChat";
import { useSupportUnread } from "@/hooks/useSupportChat";

export const Route = createFileRoute("/dashboard/support")({
  head: () => ({
    meta: [
      { title: "Support — JumboCM" },
      {
        name: "description",
        content: "Chat with the JumboCM support team, send files or voice notes and call us.",
      },
    ],
  }),
  component: SupportPage,
});

function SupportPage() {
  const { conversationId, unavailable } = useSupportUnread();

  if (unavailable && !conversationId) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-white/[0.07] bg-[#111318] p-6 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#00FF88]/12 text-[#00FF88]">
          <Headphones className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-2xl text-[#F2F5F7]">Support chat is being set up</h1>
        <p className="mt-2 text-sm text-[#9AA3AE]">
          Our team is finishing the in-app chat. In the meantime you can reach us on WhatsApp or
          Telegram.
        </p>
        <Link
          to="/contact"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00FF88] px-4 py-2.5 text-sm font-semibold text-[#04120B]"
        >
          <MessageCircle className="h-4 w-4" /> Contact support
        </Link>
      </div>
    );
  }

  if (!conversationId) {
    return (
      <div className="grid h-[50vh] place-items-center text-sm text-[#9AA3AE]">
        <span className="flex items-center gap-2">
          <Headphones className="h-4 w-4" /> Opening your conversation…
        </span>
      </div>
    );
  }

  return (
    <div className="-mx-4 md:mx-0">
      <SupportChat
        role="user"
        conversationId={conversationId}
        peerName="JumboCM Support"
        className="support-chat-frame rounded-none border-x-0 md:rounded-3xl md:border-x"
      />
    </div>
  );
}
