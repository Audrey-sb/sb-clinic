import FadeSection from "./FadeSection";

// All names and bios are fictional. To use real photos later, replace the
// placeholder block in the card with next/image.
const TEAM = [
  {
    name: "Dr. Amelia Hart",
    role: "Principal Dentist",
    bio: "Amelia leads our General Dentistry service and loves helping families feel relaxed at every checkup. She keeps appointments unhurried and explanations simple.",
  },
  {
    name: "Dr. Rohan Patel",
    role: "Cosmetic Dentist",
    bio: "Rohan looks after our Cosmetic Dentistry patients, from whitening to smile makeovers. He takes time to listen to what you'd like your smile to look like.",
  },
  {
    name: "Dr. Mei Tanaka",
    role: "Restorative Dentist",
    bio: "Mei handles our Restorative Dentistry, including fillings, crowns and repairs. She takes a gentle, calm approach to every visit.",
  },
];

export default function TeamSection() {
  return (
    <FadeSection className="mx-auto max-w-5xl p-6 py-32">
      <h2 className="text-center text-2xl font-bold text-brand-navy">Meet the Team</h2>
      <p className="mx-auto mt-3 max-w-xl text-center text-gray-600">
        Friendly, caring dentists looking after your whole family&apos;s smiles.
      </p>
      <ul className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
        {TEAM.map((member) => (
          <li
            key={member.name}
            className="rounded-xl bg-white p-6 shadow transition-transform duration-200 hover:-translate-y-1 hover:shadow-lg"
          >
            <div
              aria-hidden="true"
              className="mx-auto flex aspect-square w-4/5 items-center justify-center rounded-lg bg-linear-to-br from-blue-100 to-blue-200"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-1/2 w-1/2 text-blue-300"
              >
                <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.42 0-8 2.24-8 5v1a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1c0-2.76-3.58-5-8-5Z" />
              </svg>
            </div>
            <h3 className="mt-4 text-xl font-bold text-brand-navy">{member.name}</h3>
            <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-blue-600">
              {member.role}
            </p>
            <p className="mt-3 text-gray-600">{member.bio}</p>
          </li>
        ))}
      </ul>
    </FadeSection>
  );
}
