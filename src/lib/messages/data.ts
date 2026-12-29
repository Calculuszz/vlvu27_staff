import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { listMessages } from "./list";
import { chat } from "./schema";

/** The chats of the visitor, open ones first. */
export async function listChats() {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_chats");
  if (error) throw new Error(`my_chats failed: ${error.code}`);
  const parsed = z.array(chat).safeParse(data);
  if (!parsed.success) throw new Error("my_chats returned unknown data");
  return parsed.data;
}

export const listLatestMessages = async (chat: string) =>
  listMessages(await createClient(), chat);
