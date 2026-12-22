"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { site } from "@/content/site";

/** Jobber's form page posts its height to this window as text, such as "842px". */
const HEIGHT_MESSAGE = /^\d+(\.\d+)?px$/;

/** Smaller values are sent while the form is still loading. */
const MIN_HEIGHT = 100;

/**
 * Room reserved until the real height arrives. The same figure Jobber's own
 * WordPress plugin uses for a request form.
 */
const INITIAL_HEIGHT = 1630;

const { embedUrl, pageUrl } = site.jobberForm;
const JOBBER_ORIGIN = new URL(embedUrl).origin;

/**
 * Eco-Tick's request form in Jobber. Sending it creates a request in Jobber.
 *
 * The form is a page on Jobber's domain shown in a frame, so this site cannot
 * see inside it. Its questions and confirmation message are edited in Jobber,
 * and Jobber does not tell the page when a request has been sent. That is why
 * there is no `quote_submitted` event here (GTM-SETUP.md, section 4).
 */
export function JobberRequestForm({ lazy = false }: { lazy?: boolean }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const started = useRef(false);
  const [listening, setListening] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== JOBBER_ORIGIN) return;
      if (event.source !== frameRef.current?.contentWindow) return;
      if (typeof event.data !== "string" || !HEIGHT_MESSAGE.test(event.data)) return;
      const next = Math.ceil(parseFloat(event.data));
      if (next >= MIN_HEIGHT) setHeight(next);
    }

    // Focus moving into the frame is the only sign of use that a form on
    // another domain gives. Some browsers move focus just after `blur`, so the
    // check waits a tick.
    function onBlur() {
      setTimeout(() => {
        if (started.current || !frameRef.current) return;
        if (document.activeElement !== frameRef.current) return;
        started.current = true;
        track("quote_started");
      }, 0);
    }

    window.addEventListener("message", onMessage);
    window.addEventListener("blur", onBlur);
    // The frame is added only now, so its first height message is never missed.
    setListening(true);

    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // The confirmation is much shorter than the form. Without this, someone who
  // pressed the button at the bottom is left looking at the footer, unsure
  // whether the request was sent.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || height === null || !started.current) return;
    if (frame.getBoundingClientRect().bottom < window.innerHeight / 2) {
      frame.scrollIntoView({ block: "start" });
    }
  }, [height]);

  return (
    <div className="rounded-card border border-border bg-white p-3 shadow-card sm:p-6">
      <p className="px-2 pt-1 text-sm text-ink-700 sm:px-0 sm:pt-0">
        Form not showing?{" "}
        <a
          href={pageUrl}
          target="_blank"
          rel="noopener"
          className="font-semibold text-brand underline underline-offset-2"
        >
          Open it in a new tab
        </a>
      </p>

      <div className="mt-3" style={{ minHeight: height ?? INITIAL_HEIGHT }}>
        {!loaded && height === null && (
          <p role="status" className="px-2 py-4 text-sm text-ink-500 sm:px-0">
            Loading the form…
          </p>
        )}
        {listening && (
          <iframe
            ref={frameRef}
            src={embedUrl}
            title="Quote request form"
            loading={lazy ? "lazy" : "eager"}
            onLoad={() => setLoaded(true)}
            className="block w-full scroll-mt-28 border-0"
            style={{ height: height ?? INITIAL_HEIGHT }}
          />
        )}
      </div>
    </div>
  );
}
