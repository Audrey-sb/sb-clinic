"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

export default function BookModal() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="ml-4 mt-6 rounded border border-blue-600 px-6 py-3 text-blue-600 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
      >
        Book appointment
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="book-title"
              className="w-full max-w-sm rounded-xl bg-white p-6 text-left shadow-lg"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.3 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 id="book-title" className="text-xl font-bold text-blue-900">
                Book an appointment
              </h2>
              <p className="mt-2 text-gray-600">
                Call us on +1 555 123 4567 or email hello@parksidedental.com and we will find a
                time that suits you.
              </p>
              <button
                onClick={() => setOpen(false)}
                className="mt-4 rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
              >
                Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}