"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

const steps = [
  { title: "Book online", text: "Pick a time that suits you in under a minute." },
  { title: "Visit the clinic", text: "Meet your friendly dentist and get a full checkup." },
  { title: "Smile with confidence", text: "Follow your care plan and keep your smile healthy." },
];

export default function HowItWorks() {
  const container = useRef<HTMLElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power2.out", duration: 0.5 } });

      tl.from(".hiw-title", { opacity: 0, y: 24 })
        .from(".hiw-step", { opacity: 0, y: 24, stagger: 0.2 })
        .from(".hiw-counter", { opacity: 0, y: 16 });

      const counter = { value: 0 };
      tl.to(counter, {
        value: 10000,
        duration: 1.5,
        ease: "power1.out",
        onUpdate: () => {
          if (countRef.current) {
            countRef.current.textContent = Math.round(counter.value).toLocaleString("en-AU");
          }
        },
      });
    },
    { scope: container }
  );

  return (
    <section ref={container} className="mx-auto max-w-5xl p-6 py-16 text-center">
      <h2 className="hiw-title text-2xl font-bold text-blue-900">How It Works</h2>

      <div className="mt-8 grid gap-6 sm:grid-cols-3">
        {steps.map((step, index) => (
          <div key={step.title} className="hiw-step rounded-xl bg-white p-6 shadow">
            <p className="text-sm font-bold text-blue-600">STEP {index + 1}</p>
            <h3 className="mt-2 text-lg font-bold text-blue-900">{step.title}</h3>
            <p className="mt-2 text-gray-600">{step.text}</p>
          </div>
        ))}
      </div>

      <p className="hiw-counter mt-10 text-lg text-gray-600">
        <span ref={countRef} className="text-3xl font-bold text-blue-900">0</span>
        <span className="text-3xl font-bold text-blue-900">+</span> happy patients
      </p>
    </section>
  );
}