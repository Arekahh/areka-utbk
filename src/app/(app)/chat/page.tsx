import { chatProviders } from "@/lib/ai/chat";
import { createClient } from "@/lib/supabase/server";
import { Chat } from "./chat";

export const metadata = { title: "Chat Stella · Areka UTBK Intelligence" };

export default async function ChatPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return <Chat userId={user!.id} providers={chatProviders()} />;
}
