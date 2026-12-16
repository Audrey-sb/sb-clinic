"use client";

import Link from "next/link";
import { motion } from "motion/react";
import FadeSection from "../components/FadeSection";
import BookModal from "../components/BookModal";
import HowItWorks from "../components/HowItWorks";
import MeetReceptionist from "../components/MeetReceptionist";
import AskClinic from "../components/AskClinic";
import FaqAccordion from "../components/FaqAccordion";
import TeamSection from "../components/TeamSection";
export default function Home() {
  return (
    <>
      <section className="mx-auto max-w-5xl p-6 py-16 text-center">
        <p className="text-sm font-bold text-blue-600">WELCOME TO PARKSIDE DENTAL</p>
        <h1 className="mt-3 text-3xl md:text-4xl lg:text-5xl font-bold text-blue-900 fade-up">
          Your Smile Deserves the Best Care
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-gray-600">
          Comfortable, friendly and professional dental care for you and your whole family.
        </p>
        <motion.div
          className="mt-6 inline-block"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <Link
            href="/services"
            className="inline-block rounded bg-blue-600 px-6 py-3 text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
          >
            View Our Services
          </Link>
        </motion.div>
        <motion.div
          className="ml-4 mt-6 inline-block"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <Link
            href="/contact"
            className="inline-block rounded bg-blue-600 px-6 py-3 text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
          >
            Book now online
          </Link>
        </motion.div>
        <BookModal />
      </section>

      <HowItWorks />

      <MeetReceptionist />

      <AskClinic />

      <FadeSection className="mx-auto max-w-5xl p-6 py-32 text-center">
        <h2 className="text-2xl font-bold text-blue-900">Why Choose Us</h2>
        <p className="mx-auto mt-3 max-w-xl text-gray-600">
          Friendly dentists, modern equipment and appointments that fit your schedule.
        </p>
      </FadeSection>

      <TeamSection />

      <FadeSection className="mx-auto max-w-5xl p-6 py-32 text-center">
        <h2 className="text-2xl font-bold text-blue-900">Opening Hours</h2>
        <p className="mt-3 text-gray-600">Monday to Friday: 9:00 AM to 6:00 PM</p>
        <p className="text-gray-600">Saturday: 10:00 AM to 4:00 PM</p>
        <p className="text-gray-600">Sunday: Closed</p>
      </FadeSection>

      <FaqAccordion />
    </>
  );
}