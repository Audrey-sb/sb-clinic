"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const captions = [
  { title: "Answers instantly", text: "Picks up every call, day or night, with no hold music." },
  { title: "Books your appointment", text: "Checks availability and collects your name and number." },
  { title: "Handles emergencies safely", text: "Spots urgent dental issues and gives clear next steps." },
];

export default function MeetReceptionist() {
  const wrapper = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const captionBox = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      // Debug lines: shown only in development, never in production.
      const markers = process.env.NODE_ENV === "development";
      const mm = gsap.matchMedia(wrapper.current ?? undefined);

      // Any screen, unless the user asked for reduced motion: progress bar
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(".mr-progress", {
          width: "100%",
          ease: "none",
          scrollTrigger: {
            trigger: document.documentElement,
            start: "top top",
            end: "bottom bottom",
            scrub: true,
            markers,
          },
        });
      });

      // Desktop: pin the section and scrub the 3 captions
      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        captionBox.current?.setAttribute("data-stacked", "true");
        gsap.set(".mr-caption:nth-child(n+2)", { opacity: 0, y: 30 });

        const tl = gsap.timeline({
          defaults: { duration: 0.5, ease: "none" },
          scrollTrigger: {
            trigger: section.current,
            start: "top top",
            end: "+=1500",
            pin: true,
            scrub: 1,
            markers,
          },
        });

        tl.to(".mr-caption:nth-child(1)", { opacity: 0, y: -30 }, 1)
          .to(".mr-caption:nth-child(2)", { opacity: 1, y: 0 }, 1)
          .to(".mr-caption:nth-child(2)", { opacity: 0, y: -30 }, 2)
          .to(".mr-caption:nth-child(3)", { opacity: 1, y: 0 }, 2);

        return () => captionBox.current?.removeAttribute("data-stacked");
      });

      // Mobile: no pin, just a simple fade-in
      mm.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => {
        gsap.from(".mr-caption", {
          opacity: 0,
          y: 24,
          stagger: 0.2,
          scrollTrigger: { trigger: section.current, start: "top 80%", markers },
        });
      });

      return () => mm.revert();
    },
    { scope: wrapper }
  );

  return (
    <div ref={wrapper}>
      <div className="mr-progress fixed left-0 top-0 z-50 h-1 w-0 bg-blue-600" />

      <section
        ref={section}
        className="mx-auto grid max-w-5xl items-center gap-10 bg-blue-50 p-6 py-16 md:h-screen md:grid-cols-2 md:py-6"
      >
        <div className="mx-auto h-80 w-44 rounded-3xl border-8 border-blue-900 bg-white p-3 shadow-xl">
          <p className="text-center text-xs font-bold text-blue-900">Parkside Dental</p>
          <div className="mt-3 rounded-lg bg-blue-100 p-2 text-xs text-blue-900">
            Hi! How can I help?
          </div>
          <div className="mt-2 rounded-lg bg-blue-600 p-2 text-xs text-white">
            I need a checkup.
          </div>
        </div>

        <div>
          <h2 className="text-2xl font-bold text-blue-900">Meet Your AI Receptionist</h2>
          <div
            ref={captionBox}
            className="group mt-6 space-y-4 data-[stacked=true]:relative data-[stacked=true]:h-28 data-[stacked=true]:space-y-0"
          >
            {captions.map((c) => (
              <div
                key={c.title}
                className="mr-caption group-data-[stacked=true]:absolute group-data-[stacked=true]:inset-0"
              >
                <h3 className="text-lg font-bold text-blue-900">{c.title}</h3>
                <p className="mt-1 text-gray-600">{c.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
