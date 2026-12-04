import Link from "next/link";

export default function Navbar() {
  return (
    <nav className="flex items-center justify-between bg-white px-6 py-4 shadow">
      <Link href="/" className="text-xl font-bold text-blue-900 hover:text-blue-600 focus-visible:underline focus-visible:outline-none">
        Parkside Dental
      </Link>
      <ul className="flex gap-6">
        <li><Link href="/" className="hover:text-blue-600 focus-visible:underline focus-visible:outline-none">Home</Link></li>
        <li><Link href="/services" className="hover:text-blue-600 focus-visible:underline focus-visible:outline-none">Services</Link></li>
        <li><Link href="/contact" className="hover:text-blue-600 focus-visible:underline focus-visible:outline-none">Contact</Link></li>
      </ul>
    </nav>
  );
}
