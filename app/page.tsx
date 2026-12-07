import Link from "next/link";

export default function Home() {
  return (
    <section className="mx-auto max-w-5xl p-6 py-16 text-center">

      <p className="text-sm font-bold text-blue-600">WELCOME TO PARKSIDE DENTAL</p>
      <h1 className="mt-3 text-3xl md:text-4xl lg:text-5xl font-bold text-blue-900 fade-up">
        Your Smile Deserves the Best Care
      </h1>
      <p className="mx-auto mt-4 max-w-xl text-gray-600">
        Comfortable, friendly and professional dental care for you and your whole family.
      </p>
      <Link
        href="/services"
        className="mt-6 inline-block rounded bg-blue-600 px-6 py-3 text-white  transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md 
        hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
      >
        View Our Services
      </Link>
    </section>
  );
}