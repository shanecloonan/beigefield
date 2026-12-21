import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  EMAIL_GOLD,
  EMAIL_HERO_BG,
  EMAIL_SITE_URL_FALLBACK,
  EMAIL_TEMPLATE_MARK,
  applyBrandedEmail,
  emailHeroUrl,
  emailSiteUrl,
  escapeHtml,
  renderBrandedEmailHtml,
  textToEmailHtml,
} from "./email-template";

describe("email template escaping", () => {
  it("escapes HTML in user text and keeps intentional line breaks", () => {
    const html = textToEmailHtml('Hello <script>alert("x")</script>\nSecond line\n\nNext paragraph');
    assert.equal(html.includes("<script>"), false);
    assert.match(html, /Hello &lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;<br>/);
    assert.match(html, /Second line/);
    assert.match(html, /Next paragraph/);
    assert.equal((html.match(/<p /g) ?? []).length, 2);
  });

  it("turns plain URLs into gold links after escaping", () => {
    const html = textToEmailHtml("See https://www.beigefield.com/email and www.moneyfund.com.");
    assert.match(
      html,
      /<a href="https:\/\/www\.beigefield\.com\/email" style="color:#b8984a;text-decoration:underline;">https:\/\/www\.beigefield\.com\/email<\/a>/,
    );
    assert.match(html, /<a href="https:\/\/www\.moneyfund\.com"/);
    assert.equal(html.includes("www.moneyfund.com.</a>"), false);
  });

  it("escapes attribute-sensitive characters", () => {
    assert.equal(escapeHtml(`&<>"'`), "&amp;&lt;&gt;&quot;&#39;");
  });
});

describe("email site URL", () => {
  it("falls back to the production origin", () => {
    assert.equal(emailSiteUrl({}), EMAIL_SITE_URL_FALLBACK);
    assert.equal(emailHeroUrl({}), "https://www.beigefield.com/moneyfund-email-header.jpg");
  });

  it("prefers SITE_URL, then NEXT_PUBLIC_SITE_URL, then EMAIL_SITE_URL", () => {
    assert.equal(emailSiteUrl({ SITE_URL: "https://mail.example.com/" }), "https://mail.example.com");
    assert.equal(
      emailSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://preview.example.com" }),
      "https://preview.example.com",
    );
    assert.equal(emailSiteUrl({ EMAIL_SITE_URL: "https://desk.example.com" }), "https://desk.example.com");
    assert.equal(emailSiteUrl({ SITE_URL: "not a url" }), EMAIL_SITE_URL_FALLBACK);
  });
});

describe("branded HTML layout", () => {
  it("wraps a text message in a table layout with the hosted banner", () => {
    const html = renderBrandedEmailHtml({
      subject: "Hello <Ada>",
      text: "First paragraph\n\nSecond paragraph",
      html: "",
    });
    assert.match(html, /<!DOCTYPE html>/);
    assert.match(html, new RegExp(EMAIL_TEMPLATE_MARK));
    assert.match(html, /<table role="presentation"/);
    assert.match(html, /alt="MoneyFund.com"/);
    assert.match(html, /width="600"/);
    assert.match(html, /height="600"/);
    assert.match(html, /https:\/\/www\.beigefield\.com\/moneyfund-email-header\.jpg/);
    assert.match(html, new RegExp(`background-color:${EMAIL_HERO_BG}`));
    assert.match(html, new RegExp(EMAIL_GOLD));
    assert.match(html, /Hello &lt;Ada&gt;/);
    assert.match(html, /First paragraph/);
    assert.match(html, /Second paragraph/);
    assert.match(html, />MoneyFund.com</);
    assert.equal(html.includes("<script>"), false);
  });

  it("keeps sender HTML structure inside the branded body", () => {
    const branded = applyBrandedEmail({
      subject: "Note",
      text: "",
      html: "<p>Hi <a href=\"https://example.com\">there</a></p>",
    });
    assert.equal(branded.text, "Hi there");
    assert.match(branded.html, /<p>Hi <a href="https:\/\/example.com">there<\/a><\/p>/);
    assert.match(branded.html, /alt="MoneyFund.com"/);
  });

  it("preserves a provided plain-text fallback", () => {
    const branded = applyBrandedEmail({
      subject: "Hello",
      text: "Hi",
      html: "<p>Hi</p>",
    });
    assert.equal(branded.text, "Hi");
    assert.match(branded.html, /<p>Hi<\/p>/);
    assert.match(branded.html, /moneyfund-email-header\.jpg/);
  });

  it("does not wrap an already branded document twice", () => {
    const first = applyBrandedEmail({ subject: "Hello", text: "Hi", html: "" });
    const second = applyBrandedEmail({ subject: "Hello", text: first.text, html: first.html });
    assert.equal(second.html, first.html);
    assert.equal((second.html.match(new RegExp(EMAIL_TEMPLATE_MARK, "g")) ?? []).length, 1);
  });
});
