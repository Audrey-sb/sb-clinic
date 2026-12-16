import AdminLoginForm from "../../../components/admin/AdminLoginForm";

export default function AdminLoginPage() {
  return (
    <div className="mx-auto max-w-sm py-10">
      <h1 className="text-2xl font-bold text-brand-navy">Staff login</h1>
      <p className="mt-2 text-gray-600">Parkside Dental booking admin.</p>
      <AdminLoginForm />
    </div>
  );
}
