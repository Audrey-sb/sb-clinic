"use client";

import { useState } from "react";
import ServiceCard from "../../components/ServiceCard";

const services = [
  { name: "General Dentistry", description: "Checkups, cleaning and prevention.", price: 90 },
  { name: "Cosmetic Dentistry", description: "Whitening and smile makeovers.", price: 350 },
  { name: "Restorative Dentistry", description: "Fillings, crowns and repairs.", price: 180 },
];

export default function ServicesPage() {
  const [showPrices, setShowPrices] = useState(false);

  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="text-3xl font-bold">Our Services</h1>

      <button
        onClick={() => setShowPrices(!showPrices)}
        className="mt-4 rounded bg-blue-600 px-4 py-2 text-white"
      >
        {showPrices ? "Hide prices" : "Show prices"}
      </button>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        {services.map((service) => (
          <ServiceCard
            key={service.name}
            name={service.name}
            description={service.description}
            price={service.price}
            showPrice={showPrices}
          />
        ))}
      </div>
    </div>
  );
}