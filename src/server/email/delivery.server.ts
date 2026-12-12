// Server-only. Hands a finished email to Resend, or keeps it out of the real
// world in the test environment.
//
// EMAIL_MODE:
//   send      deliver through Resend as addressed (the default in production)
//   outbox    deliver nothing; write the email to .outbox/ (or the log on
//             Vercel) so it can be opened and checked (the default when
//             VITE_APP_ENV=test)
//   redirect  deliver through Resend, but only to EMAIL_REDIRECT_TO; the
//             intended recipient is put in the subject line

import { isTestEnv } from "@/lib/app-env";

export interface OutgoingAttachment {
  filename: string;
  /** base64-encoded file content */
  content: string;
  contentType?: string;
}

export interface OutgoingEmail {
  from: string;
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  attachments?: OutgoingAttachment[];
}

export type DeliveryResult = { sent: true; id?: string };

type EmailMode = "send" | "outbox" | "redirect";

export function emailMode(): EmailMode {
  const raw = process.env["EMAIL_MODE"]?.trim().toLowerCase();
  if (raw === "send" || raw === "outbox" || raw === "redirect") return raw;
  if (raw) throw new Error(`EMAIL_MODE must be send, outbox or redirect (got "${raw}")`);
  return isTestEnv() ? "outbox" : "send";
}

export async function deliverEmail(email: OutgoingEmail): Promise<DeliveryResult> {
  const mode = emailMode();
  if (mode === "outbox") return writeToOutbox(email);

  if (mode === "redirect") {
    const redirectTo = process.env["EMAIL_REDIRECT_TO"]?.trim();
    if (!redirectTo) throw new Error("EMAIL_MODE=redirect needs EMAIL_REDIRECT_TO");
    return sendThroughResend({
      ...email,
      to: redirectTo,
      subject: `[TEST → ${email.to}] ${email.subject}`,
    });
  }

  return sendThroughResend(email);
}

async function sendThroughResend(email: OutgoingEmail): Promise<DeliveryResult> {
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) throw new Error("RESEND_API_KEY is not configured");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: email.from,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      ...(email.text ? { text: email.text } : {}),
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      ...(email.attachments?.length
        ? {
            attachments: email.attachments.map((a) => ({
              filename: a.filename,
              content: a.content,
              ...(a.contentType ? { content_type: a.contentType } : {}),
            })),
          }
        : {}),
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`[resend] send failed [${response.status}]: ${errorBody}`);
    throw new Error(`Resend request failed [${response.status}]: ${errorBody}`);
  }

  const result = (await response.json().catch(() => ({}))) as { id?: string };
  return { sent: true, id: result.id };
}

/**
 * Writes the email to .outbox/<time>-<subject>/ (message.html, details.json
 * and the attachments). Where the file system is read-only, as on Vercel,
 * it logs a summary instead.
 */
async function writeToOutbox(email: OutgoingEmail): Promise<DeliveryResult> {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const slug = email.subject
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  const id = `outbox-${stamp}`;
  const details = {
    from: email.from,
    to: email.to,
    replyTo: email.replyTo,
    subject: email.subject,
    attachments: (email.attachments ?? []).map((a) => a.filename),
  };

  try {
    const { mkdir, writeFile } = await import("node:fs/promises");
    const path = await import("node:path");
    const dir = path.join(process.cwd(), ".outbox", `${stamp}-${slug}`);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "message.html"), email.html);
    await writeFile(path.join(dir, "details.json"), JSON.stringify(details, null, 2));
    if (email.text) await writeFile(path.join(dir, "message.txt"), email.text);
    for (const a of email.attachments ?? []) {
      const name = path.basename(a.filename) || "attachment";
      await writeFile(path.join(dir, name), Buffer.from(a.content, "base64"));
    }
    console.info(`[email] not sent (EMAIL_MODE=outbox); saved to ${dir}`);
  } catch {
    console.info("[email] not sent (EMAIL_MODE=outbox)", details);
  }

  return { sent: true, id };
}
