import { z } from "zod";

/**
 * A letter that was not sent yet, kept in this browser. It takes long to write,
 * so it survives closing the tab. Gone once it is sent, thrown away, or its
 * account signs out.
 */
const draft = z.object({
  /** The ID to send it with. A new one after every change. */
  id: z.uuid(),
  body: z.string(),
  /** Empty to sign with the alias. */
  name: z.string().nullable(),
  showRealName: z.boolean(),
});

export type Draft = z.infer<typeof draft>;

const prefix = "vlvu27-letter-";
// By account, so the next person to sign in here does not see it.
const slot = (account: string, chat: string) => `${prefix}${account}-${chat}`;

export function readDraft(account: string, chat: string) {
  try {
    return draft.parse(
      JSON.parse(localStorage.getItem(slot(account, chat)) ?? ""),
    );
  } catch {
    // Nothing there, or a browser that does not allow it.
    return undefined;
  }
}

/** Leave out the draft, or what it says, to forget it. */
export function keepDraft(account: string, chat: string, value?: Draft) {
  try {
    if (value?.body.trim())
      localStorage.setItem(slot(account, chat), JSON.stringify(value));
    else localStorage.removeItem(slot(account, chat));
  } catch {
    // Then it lasts as long as the page.
  }
}

/** For when this account signs out. */
export function forgetDrafts(account: string) {
  try {
    for (const name of Object.keys(localStorage)) {
      if (name.startsWith(slot(account, ""))) localStorage.removeItem(name);
    }
  } catch {
    // Then nothing was kept there either.
  }
}
