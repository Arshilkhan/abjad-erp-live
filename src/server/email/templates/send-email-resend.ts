import * as React from "react";
import { render } from "@react-email/render";
import { TEMPLATES } from "./registry";

// Server-only. Never import from client components.

import { deliverEmail, type OutgoingAttachment } from "../delivery.server";
import { emailFrom } from "../sender.server";

export type ResendAttachment = OutgoingAttachment;

export interface SendResendEmailOptions {
  templateData?: Record<string, any>;
  attachments?: ResendAttachment[];
  replyTo?: string;
}

export type SendResendEmailResult = { sent: true; id?: string };

/**
 * Renders a registered React Email template and delivers it (through Resend,
 * or to the outbox in the test environment; see delivery.server.ts). Throws on
 * provider failure with the upstream status and body included.
 */
export async function sendResendEmail(
  templateName: string,
  to: string,
  options: SendResendEmailOptions = {},
): Promise<SendResendEmailResult> {
  const template = TEMPLATES[templateName];
  if (!template) {
    throw new Error(
      `Template '${templateName}' not found. Available: ${Object.keys(TEMPLATES).join(", ")}`,
    );
  }

  const recipient = template.to || to;
  if (!recipient) {
    throw new Error("Recipient is required (the template defines no fixed recipient)");
  }

  const templateData = options.templateData ?? {};
  const element = React.createElement(template.component, templateData);
  const html = await render(element);
  const text = await render(element, { plainText: true });
  const subject =
    typeof template.subject === "function" ? template.subject(templateData) : template.subject;

  return deliverEmail({
    from: await emailFrom(),
    to: recipient,
    subject,
    html,
    text,
    replyTo: options.replyTo,
    attachments: options.attachments,
  });
}

/** Delivers a ready-made HTML email (no template registry lookup). */
export async function sendResendHtmlEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  attachments?: ResendAttachment[];
}): Promise<SendResendEmailResult> {
  return deliverEmail({ from: await emailFrom(), ...opts });
}
