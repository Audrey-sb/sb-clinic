"use client";

import { useState } from "react";
import { motion } from "motion/react";
import ServiceCard from "../../components/ServiceCard";

const services = [
  { name: "General Dentistry", description: "Checkups, cleaning and prevention.", price: 90 },
  { name: "Cosmetic Dentistry", description: "Whitening and smile makeovers.", price: 350 },
  { name: "Restorative Dentistry", description: "Fillings, crowns and repairs.", price: 180 },
];

const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.5
   } }, 
};

export default function ServicesPage() {
  const [showPrices, setShowPrices] = useState(false);

  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="text-3xl font-bold">Our Services</h1>

      <button
        onClick={() => setShowPrices(!showPrices)}
        className="mt-4 rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
      >
        {showPrices ? "Hide prices" : "Show prices"}
      </button>

      <motion.div
        className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        variants={listVariants}
        initial="hidden"
        animate="show"
      >
        {services.map((service) => (
          <ServiceCard
            key={service.name}
            name={service.name}
            description={service.description}
            price={service.price}
            showPrice={showPrices}
          />
        ))}
      </motion.div>
    </div>
  );
}