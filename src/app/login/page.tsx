import Flash from "@/components/Flash";
import Logo from "@/components/Logo";
import LoginForm from "@/components/LoginForm";
import LoginScene from "@/components/LoginScene";
export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="gate">
      <LoginScene />
      <div className="gate-form"><div className="w-full max-w-[380px] mx-auto">
        <Logo size={46} />
        <h1 className="mt-5 font-bold tracking-[-0.03em] text-[33px] leading-[1.15] text-navy">Accreditation Dashboard</h1>
        <p className="text-mute mt-3 mb-7">See which Bahria University programmes are accredited, and for how long.</p>
        <Flash sp={sp} />
        <LoginForm />
      </div></div>
    </main>
  );
}
