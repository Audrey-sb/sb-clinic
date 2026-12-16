"use client";

import { useState } from "react";
import FadeSection from "./FadeSection";

// Answers repeat facts from app/page.tsx (hours), app/services/page.tsx
// (services and prices) and app/contact/page.tsx (contact details). Update
// them together.
const FAQS = [
  {
    question: "What are your opening hours?",
    answer:
      "We are open Monday to Friday from 9:00 AM to 6:00 PM and on Saturday from 10:00 AM to 4:00 PM. We are closed on Sunday.",
  },
  {
    question: "What services do you offer?",
    answer:
      "We offer General Dentistry (checkups, cleaning and prevention), Cosmetic Dentistry (whitening and smile makeovers) and Restorative Dentistry (fillings, crowns and repairs).",
  },
  {
    question: "How much do things cost?",
    answer:
      "The prices on our website are $90 for General Dentistry, $350 for Cosmetic Dentistry and $180 for Restorative Dentistry. For a price that fits your situation, please contact the clinic.",
  },
  {
    question: "How do I book an appointment?",
    answer:
      "Call us on +1 555 123 4567, email hello@parksidedental.com, or use the Book appointment button on this page, and our team will find a time that suits you.",
  },
  {
    question: "What if I have a dental emergency?",
    answer:
      "If you have severe pain, heavy bleeding, swelling of the face, mouth or neck, trouble breathing or swallowing, or a serious injury, call 000 right now.",
  },
  {
    question: "Can you give dental advice online?",
    answer:
      "No. We can't diagnose or advise on symptoms or treatment online. Book an appointment and our team can help you in person.",
  },
];

export default function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <FadeSection className="mx-auto max-w-3xl p-6 py-32">
      <h2 className="text-center text-2xl font-bold text-brand-navy">
        Frequently Asked Questions
      </h2>
      <div className="mt-8 divide-y divide-gray-200 rounded-xl bg-white shadow">
        {FAQS.map((faq, index) => {
          const isOpen = openIndex === index;
          const buttonId = `faq-question-${index}`;
          const panelId = `faq-answer-${index}`;
          return (
            <div key={faq.question}>
              <h3>
                <button
                  type="button"
                  id={buttonId}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="flex w-full items-center justify-between gap-4 p-5 text-left font-semibold text-brand-navy hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
                >
                  <span>{faq.question}</span>
                  <span
                    aria-hidden="true"
                    className={`shrink-0 text-xl leading-none transition-transform duration-300 ${
                      isOpen ? "rotate-45" : ""
                    }`}
                  >
                    +
                  </span>
                </button>
              </h3>
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                inert={!isOpen}
                className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                  isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                }`}
              >
                <div className="overflow-hidden">
                  <p className="px-5 pb-5 text-gray-600">{faq.answer}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </FadeSection>
  );
}
