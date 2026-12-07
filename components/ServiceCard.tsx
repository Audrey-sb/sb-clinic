"use client";

import { motion } from "motion/react";

type ServiceCardProps = {
  name: string;
  description: string;
  price: number;
  showPrice: boolean;
};

const cardVariants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

export default function ServiceCard({ name, description, price, showPrice }: ServiceCardProps) {
  return (
    <motion.div variants={cardVariants} className="h-full">
      <div className="h-full rounded-xl bg-white p-6 shadow transition-transform duration-200 hover:-translate-y-1 hover:shadow-lg">
        <h3 className="text-xl font-bold text-blue-900">{name}</h3>
        <p className="mt-2 text-gray-600">{description}</p>
        {showPrice && <p className="mt-3 font-semibold">${price}</p>}
      </div>
    </motion.div>
  );
}